# Runbook: runtime login roles and first administrator

Run once per environment after the P0 database migrations are applied. Migrations create the group roles
api_runtime and worker_runtime plus the NOLOGIN wrappers smsw_api and smsw_worker. The API login must be
a member of api_runtime only, use NOINHERIT and NOBYPASSRLS, and switch role inside each transaction.

Never store passwords in the repository, chat, tickets, SQL history, or logs. Store them only in the
hosting secret manager.

## 1. Generate API password

Generate a 64-character hexadecimal password locally:

~~~bash
openssl rand -hex 32
~~~

Do not paste the value into source control or ChatGPT.

## 2. Enable the API login role

The wrapper role already exists after migration 20261205110008. Do not use CREATE ROLE IF NOT EXISTS:
that would leave an existing NOLOGIN wrapper unchanged.

Run in Supabase Dashboard → SQL Editor, replacing the password placeholder with the locally generated value:

~~~sql
alter role smsw_api
  login noinherit nobypassrls nocreatedb nocreaterole
  connection limit 40
  password 'GANTI_PASSWORD_API';

grant api_runtime to smsw_api;

alter role smsw_api set statement_timeout = '15s';
alter role smsw_api set idle_in_transaction_session_timeout = '30s';
~~~

The dedicated outbox/document worker is implemented in apps/worker. Before enabling it, generate a
separate password and enable only the smsw_worker wrapper. Do not reuse the API credential:

~~~sql
alter role smsw_worker
  login noinherit nobypassrls nocreatedb nocreaterole
  connection limit 10
  password 'GANTI_PASSWORD_WORKER';

grant worker_runtime to smsw_worker;

alter role smsw_worker set statement_timeout = '60s';
alter role smsw_worker set idle_in_transaction_session_timeout = '30s';
~~~

The worker expects session_user=smsw_worker and current_user=worker_runtime. Keep this login disabled
until the worker's dedicated Railway service, ClamAV endpoint, private Storage secret, and the
isp-document-quarantine migration have all been provisioned and reviewed. Never reuse the API credential.

Verify the role and membership:

~~~sql
select r.rolname, g.rolname as member_of, r.rolcanlogin, r.rolinherit,
       r.rolbypassrls, r.rolconnlimit, r.rolconfig
  from pg_auth_members m
  join pg_roles r on r.oid = m.member
  join pg_roles g on g.oid = m.roleid
 where (r.rolname, g.rolname) in (('smsw_api', 'api_runtime'), ('smsw_worker', 'worker_runtime'));
~~~

Expected: API and worker each have exactly their own runtime membership; both use NOINHERIT/NOBYPASSRLS.
Keep the worker login NOLOGIN until its required dependencies are provisioned.

## 3. Configure Railway API secret

Open Supabase Dashboard → Connect → Transaction pooler and copy the exact host. Do not infer the pooler
index from the region; Supabase can assign more than one pooler cluster.

Set this variable on the Railway production service @sejuta/api:

~~~text
SMSW_DATABASE_URL=postgresql://smsw_api.sanjpvhosguvctdktjdr:<PASSWORD_API>@<EXACT_POOLER_HOST>:6543/postgres?sslmode=require
~~~

Use the same generated password from step 1. Save the value directly in Railway Variables as a secret;
never send the completed URL in chat or commit it. Do not use postgres, service_role, or api_runtime as
the URL username. Production readiness now verifies session_user=smsw_api and current_user=api_runtime.

If document/media uploads are required, also configure SMSW_SUPABASE_SECRET_KEY as a server-only Railway
secret. This is optional for API startup; without it upload and signed-download capabilities must remain
503/unavailable (fail closed). Never expose this key in NEXT_PUBLIC variables.

After setting the secret, redeploy @sejuta/api and verify /api/v1/health/live and /api/v1/health/ready.
The readiness probe verifies the runtime login, active role, and NOBYPASSRLS. Also inspect pg_stat_activity:
the application_name smsw-api session must show usename smsw_api. Verify a real API transaction and confirm
its transaction-local current_user is api_runtime and session_user is smsw_api. The Web API_ORIGIN must
point to the live private API endpoint.

## 4. First administrator bootstrap — dual control

No Auth user or app profile currently exists. The RBAC matrix deliberately has no all-powerful super_admin
role. The product UI label “Super Admin” must resolve to explicit domain permissions, MFA and independent
approval; platform_admin alone is not an implicit bypass.

The first bootstrap requires two distinct people:
- SECURITY_ADMIN_EMAIL: security configuration, sessions and incident response.
- IDENTITY_ADMIN_EMAIL: user, membership and role-assignment request management.

Create both users in Supabase Dashboard → Authentication → Users using strong, unique credentials. The
on_auth_user_created_profile trigger creates each app.profiles record. Do not use one shared account.

Run as the Supabase project owner, replacing both email placeholders. This is a one-time, owner-approved
bootstrap; record the approval and reason in the change ticket:

~~~sql
with bootstrap_assignments(email, role_key) as (
  values
    ('GANTI_EMAIL_SECURITY_ADMIN', 'security_admin'),
    ('GANTI_EMAIL_IDENTITY_ADMIN', 'identity_admin')
)
insert into app.role_assignments
  (profile_id, role_id, scope_type, grant_channel, reason)
select u.id, r.id, 'platform', 'bootstrap',
       'Owner-approved initial dual-control bootstrap'
  from bootstrap_assignments b
  join auth.users u on lower(u.email) = lower(b.email)
  join app.roles r on r.key = b.role_key
 where not exists (
   select 1
     from app.role_assignments a
    where a.profile_id = u.id
      and a.role_id = r.id
      and a.scope_type = 'platform'
      and a.scope_id is null
      and a.revoked_at is null
 );
~~~

Both accounts must enroll TOTP MFA before privileged access. A user must never approve their own role
request. Additional platform_admin and domain operator scopes must be granted through the normal
identity/security dual-approval workflow with explicit scope, reason, expiry and audit. Do not assign
platform_admin globally as a substitute for every domain role.

## Rotation and revocation

~~~sql
alter role smsw_api password 'PASSWORD_BARU';
alter role smsw_api nologin;
~~~

After rotation, update the Railway secret and restart the API. Nologin disables new API database connections.


## 5. Rate-limit maintenance privilege tightening

The API now calls `app.purge_expired_rate_limit_counters()` rather than deleting
from `app.rate_limit_counters` directly. Live metadata review found that the
`api_runtime` role still has a direct DELETE table grant, so migration
`20261205160000_revoke_rate_limit_direct_delete.sql` has been committed to
remove that unnecessary privilege and assert that it is absent.

**This migration has not been applied to Supabase production.** Apply it only
after explicit owner approval through the normal migration procedure. It does
not delete application data; it removes a database privilege. After approval
and application, inspect the role grant metadata (read-only) to confirm that
`api_runtime` no longer has direct DELETE on this table and retains EXECUTE on
the narrowly scoped maintenance function.


## 6. Dedicated ISP document worker

The worker source is `apps/worker`. Configure a separate Railway service from the same repository:
- Root directory: `/apps/worker`
- Dockerfile: `Dockerfile`
- Restart policy: on failure
- No public domain or inbound port
- One replica initially; the outbox lease supports multiple replicas later

Set these secrets on the worker service only:

~~~text
SMSW_WORKER_DATABASE_URL=postgresql://smsw_worker.<PROJECT_REF>:<PASSWORD_WORKER>@<EXACT_POOLER_HOST>:6543/postgres?sslmode=require
SMSW_SUPABASE_URL=https://<PROJECT_REF>.supabase.co
SMSW_SUPABASE_SECRET_KEY=<SERVER_ONLY_STORAGE_SECRET>
SMSW_CLAMAV_HOST=<PRIVATE_CLAMAV_HOST>
SMSW_CLAMAV_PORT=3310
SMSW_WORKER_LOGIN_ROLE=smsw_worker
~~~

The exact transaction-pooler hostname must be copied from Supabase Dashboard → Connect.
Provision a private ClamAV daemon with network access restricted to the worker service. Do not expose
ClamAV's TCP port publicly. The worker does not start without a dedicated DB login, Storage credential,
and scanner host. An unavailable scanner leaves documents quarantined and causes durable outbox retry.

Before activating this service, apply the reviewed migration
`20261205170000_isp_private_storage.sql` through the approved production migration procedure.
Do not apply it from the worker container.
