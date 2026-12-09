-- Household target 25 -> 20 valid interests per mosque campaign.
-- Source: owner decision (Farhan, 2026-12-09) overriding the PRD §1/§8 default
-- of 25; recorded in docs/adr/0005-household-target-20.md.
--
-- 1. New campaigns default to 20.
-- 2. Campaigns still before their target (draft through collecting/paused)
--    that carry the old default 25 move to 20. The target is normally frozen
--    after review submission (campaign.enforce_campaign_state), so that one
--    trigger is switched off for this single statement only.
-- 3. A published or collecting campaign that already has 20 or more valid
--    interests reaches its target through the normal state machine, which
--    records the campaign event and emits campaign.target_reached.
-- Campaigns already past the target keep their history unchanged. Rerunnable.

alter table campaign.campaigns alter column target_interest_count set default 20;

alter table campaign.campaigns disable trigger enforce_campaign_state;
update campaign.campaigns
   set target_interest_count = 20
 where target_interest_count = 25
   and status in ('draft', 'under_review', 'changes_required', 'approved', 'published', 'collecting', 'paused');
alter table campaign.campaigns enable trigger enforce_campaign_state;

do $$
begin
  perform set_config('app.reason_code', 'TARGET_POLICY_20', true);
  update campaign.campaigns
     set status = 'target_reached'
   where status in ('published', 'collecting')
     and public_progress_count >= target_interest_count;
  perform set_config('app.reason_code', '', true);
end
$$;

comment on column campaign.campaigns.target_interest_count is
  'Valid household interests needed for the mosque Free WiFi; default 20 (owner decision 2026-12-09, ADR 0005).';
