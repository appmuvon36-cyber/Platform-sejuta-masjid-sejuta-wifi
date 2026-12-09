-- Household target policy (ADR 0005): new campaigns need 20 valid interests.
-- Runs after 10_-40_ in the same disposable database and reuses their fixtures.

\set ON_ERROR_STOP 1
\set QUIET 1
\o /dev/null

select tests.ok((select column_default from information_schema.columns
                  where table_schema = 'campaign' and table_name = 'campaigns'
                    and column_name = 'target_interest_count') = '20',
                'campaign target defaults to 20 valid interests');

select tests.login(tests.id('u_mosque_a'));
set role api_runtime;
with x as (
  insert into campaign.campaigns (mosque_id, slug, title, summary, created_by)
  values (tests.id('mosque_a'), 'wifi-masjid-a-target-20', 'WiFi Masjid A Target 20',
          'Kampanye minat warga dengan target bawaan', tests.id('u_mosque_a'))
  returning id)
select tests.put('campaign_default_target', id) from x;
reset role;
select tests.ok((select target_interest_count from campaign.campaigns
                  where id = tests.id('campaign_default_target')) = 20,
                'a campaign created without a target gets 20');

\o
\echo 'ALL HOUSEHOLD TARGET DATABASE TESTS PASSED'
