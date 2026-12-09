-- 0024_household_operator_campaign_read
-- The platform team following up household interest must see which campaign
-- and mosque each interest belongs to, including campaigns that are no longer
-- public (paused, closed). Read-only scope, no change to any write path.
-- Source: product owner decision (Farhan, 2026-12-05: household master data in
--         the Super Admin); ADR 0003; RBAC §3 permission keys.

insert into app.role_permissions (role_id, permission_id)
select r.id, p.id from app.roles r, app.permissions p
where r.key = 'household_operator'
  and p.key in ('campaign.read_scoped', 'mosque.read_scoped')
on conflict do nothing;
