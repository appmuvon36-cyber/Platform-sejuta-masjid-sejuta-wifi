-- 0014_reporting_views (P0 part)
-- Public-safe, non-PII projections and progress reconciliation.
-- Source: DATABASE_SCHEMA_v1.1 §8.1, §20, §27.
--
-- These views run with the owner's rights on purpose: they expose only
-- approved public fields and aggregate counts, never household rows.

create view analytics.v_campaign_progress_public as
select
  c.id                     as campaign_id,
  c.slug                   as campaign_slug,
  c.title,
  c.summary,
  c.status,
  c.target_interest_count,
  (select count(*)::integer from household.interest_forms f
    where f.campaign_id = c.id and household.is_eligible_status(f.status)) as valid_interest_count,
  c.published_at,
  c.collection_deadline,
  c.target_reached_at,
  m.id                     as mosque_id,
  m.slug                   as mosque_slug,
  m.name                   as mosque_name,
  r.code                   as region_code,
  r.name                   as region_name,
  a.province_code,
  a.city_code
from campaign.campaigns c
join mosque.mosques m on m.id = c.mosque_id and m.public_visibility and m.verification_status = 'verified'
left join app.regions r on r.id = m.region_id and r.status = 'published'
left join app.addresses a on a.id = m.address_id
where c.status in ('published', 'collecting', 'paused', 'target_reached', 'isp_validation',
                   'customer_confirmation', 'installation', 'activation_pending', 'active',
                   'renewal_review', 'renewed');

create view analytics.v_mosque_public as
select
  m.id, m.slug, m.name, m.description, m.mosque_type, m.verified_at,
  r.code as region_code, r.name as region_name,
  a.province_code, a.city_code, a.district_code, a.village_code, a.address_line,
  a.latitude, a.longitude
from mosque.mosques m
left join app.regions r on r.id = m.region_id and r.status = 'published'
left join app.addresses a on a.id = m.address_id and a.subject_type = 'organization'
where m.public_visibility and m.verification_status = 'verified';

-- Worker job: detects and repairs drift between the cached counter and the
-- eligible interest forms (DATABASE_SCHEMA §8.1). Returns repaired rows.
create or replace function campaign.reconcile_progress()
returns table (campaign_id uuid, cached integer, actual integer)
language plpgsql
security definer
set search_path = ''
as $$
begin
  return query
  with actual as (
    select c.id, c.public_progress_count as cached,
           (select count(*)::integer from household.interest_forms f
             where f.campaign_id = c.id and household.is_eligible_status(f.status)) as actual
    from campaign.campaigns c
  ), fixed as (
    update campaign.campaigns c set public_progress_count = a.actual
    from actual a
    where a.id = c.id and a.cached <> a.actual
    returning c.id, a.cached, a.actual
  )
  select f.id, f.cached, f.actual from fixed f;
end
$$;

revoke all on analytics.v_campaign_progress_public, analytics.v_mosque_public from public;
grant select on analytics.v_campaign_progress_public, analytics.v_mosque_public to api_runtime, analytics_reader;
revoke all on function campaign.reconcile_progress() from public;
grant execute on function campaign.reconcile_progress() to worker_runtime;
