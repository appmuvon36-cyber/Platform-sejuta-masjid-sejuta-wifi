-- Verified mosques are public (migration 20261211130000): verification lists
-- the mosque and its published campaigns publicly, its managers can still hide
-- it, suspension hides it and re-verification lists it again. Runs after
-- 10_-70_ in the same disposable database and reuses their fixtures.

\set ON_ERROR_STOP 1
\set QUIET 1
\o /dev/null

select tests.ok((select public_visibility from mosque.mosques where id = tests.id('mosque_a')),
                'verification lists the mosque publicly without a separate switch');
select tests.ok((select public_visibility from mosque.mosques where id = tests.id('mosque_self')),
                'a self-verified mosque is listed publicly too');
select tests.ok(exists (select 1 from analytics.v_mosque_public where id = tests.id('mosque_a')),
                'a verified mosque appears in the public directory projection');
select tests.ok(not exists (select 1 from mosque.mosques
                             where verification_status <> 'verified' and public_visibility),
                'no unverified mosque is public');

-- Its managers may hide it from the directory afterwards.
select tests.login(tests.id('u_mosque_a'));
set role api_runtime;
update mosque.mosques set public_visibility = false where id = tests.id('mosque_a');
reset role;
select tests.ok(not exists (select 1 from analytics.v_mosque_public where id = tests.id('mosque_a')),
                'mosque managers can still hide a verified mosque');

-- Suspension hides it; verifying it again lists it again.
select tests.login(tests.id('campaign_op'));
set role api_runtime;
update mosque.mosques set public_visibility = true where id = tests.id('mosque_a');
update mosque.mosques set verification_status = 'suspended' where id = tests.id('mosque_a');
reset role;
select tests.ok((select not public_visibility from mosque.mosques where id = tests.id('mosque_a')),
                'suspension hides the mosque');
select tests.login(tests.id('campaign_op'));
set role api_runtime;
update mosque.mosques set verification_status = 'verified' where id = tests.id('mosque_a');
reset role;
select tests.ok((select public_visibility from mosque.mosques where id = tests.id('mosque_a')),
                're-verification lists the mosque publicly again');

\o
select 'verified mosques public: ok' as result;
