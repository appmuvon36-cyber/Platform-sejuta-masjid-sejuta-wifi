# Runbook: runtime login roles and first administrator

Run once per environment after the P0 database migrations are applied. Migrations create the group roles
api_runtime and worker_runtime plus the NOLOGIN wrappers smsw_api and smsw_worker. The application login
must be a member of only its matching runtime role, use NOINHERIT and NOBYPASSRLS, and switch role inside
each transaction.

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

Keep smsw_worker NOLOGIN until an actual worker application and Railway worker service exist. When that
service is implemented, generate a separate password and apply the corresponding ALTER ROLE statement
for smsw_worker, then grant worker_runtime. Do not reuse the API credential.

Verify:

~~~sql
select r.rolname, g.rolname as member_of, r.rolcanlogin, r.rolinherit, r.rolbypassrls
  from pg_auth_members m
  join pg_roles r on r.oid = m.member
  join pg_roles g on g.oid = m.roleid
 where r.rolname in ('smsw_api', 'smsw_worker');
~~~

For the API login, expect smsw_api → api_runtime, rolcanlogin=true, rolinherit=false and rolbypassrls=false.
The worker wrapper remains NOLOGIN until a worker service is ready.

## 3. Configure Railway API secret

Open Supabase Dashboard → Connect → Transaction pooler and copy the exact host. Do not infer the pooler
index from the region; Supabase can assign more than one pooler cluster.

Set this variable on the Railway production service @sejuta/api:

~~~text
SMSW_DATABASE_URL=postgresql://smsw_api.sanjpvhosguvctdktjdr:<PASSWORD_API>@<EXACT_POOLER_HOST>:6543/postgres?sslmode=require
~~~

Use the same generated password from step 1. Save the value directly in Railway Variables as a secret;
never send the completed URL in chat or commit it.

If document/media uploads are required, also configure SMSW_SUPABASE_SECRET_KEY as a server-only Railway
secret. This is optional for API startup; without it upload and signed-download capabilities must remain
503/unavailable (fail closed). Never expose this key in NEXT_PUBLIC variables.

After setting secrets, redeploy @sejuta/api and verify /api/v1/health/live, readiness and a real transaction
using the smsw_api login role. Then verify the Web API_ORIGIN points to the live private API endpoint.

## 4. First administrator bootstrap

No Auth user or app profile currently exists. The product owner must choose the initial administrator email.

1. Create the account in Supabase Dashboard → Authentication → Users (email + strong password). The
   on_auth_user_created_profile trigger creates app.profiles.
2. Run the following as the Supabase project owner, replacing the email:

~~~sql
insert into app.role_assignments (profile_id, role_id, scope_type, grant_channel, reason)
select u.id, r.id, 'platform', 'bootstrap', 'Bootstrap administrator pertama environment ini'
  from auth.users u
  join app.roles r on r.key = 'security_admin'
 where u.email = 'GANTI_EMAIL_ADMIN'
   and not exists (
     select 1 from app.role_assignments a
      where a.profile_id = u.id and a.role_id = r.id and a.revoked_at is null);
~~~

3. Sign in at /admin/login and enroll TOTP MFA. security_admin requires MFA. Do not create a shared admin
   account. Subsequent role changes must use the approval workflow, not the bootstrap channel.

## Rotation and revocation

~~~sql
alter role smsw_api password 'PASSWORD_BARU';
alter role smsw_api nologin;
~~~

After rotation, update the Railway secret and restart the API. Nologin disables new API database connections.
