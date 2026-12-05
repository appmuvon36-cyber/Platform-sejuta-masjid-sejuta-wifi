import type { MeView } from '@sejuta/api-client';
import { portalAccess, roleLabel, type PortalKey } from './portals';

/**
 * Portal session views derived from the authenticated actor returned by
 * GET /api/v1/auth/me. Nothing here is invented: names, emails, roles and
 * organization IDs all come from Supabase Auth and the platform database.
 */
function base(me: MeView | null, portal: PortalKey) {
  const access = portalAccess(me, portal);
  return {
    loggedIn: access.allowed,
    name: me?.actor.display_name ?? me?.actor.email ?? '',
    email: me?.actor.email ?? '',
    role: access.role ? roleLabel(access.role) : '',
    organizationId: access.organizationId ?? '',
    organizationName: access.organizationName ?? '',
  };
}

function regionScope(me: MeView | null): string {
  const assignment = me?.role_assignments.find(
    (a) => a.role === 'campaign_operator' || a.role === 'regional_operator'
  );
  if (!assignment) return '';
  return assignment.scope_type === 'platform' ? 'Seluruh wilayah' : 'Wilayah penugasan';
}

export function derivePortalSessions(me: MeView | null) {
  const mosque = base(me, 'mosque');
  const campaign = base(me, 'campaign');
  const isp = base(me, 'isp');
  const sponsor = base(me, 'sponsor');
  const geo = base(me, 'geo');
  const finance = base(me, 'finance');
  const support = base(me, 'support');
  const admin = base(me, 'admin');
  return {
    mosqueSession: {
      loggedIn: mosque.loggedIn,
      mosqueId: mosque.organizationId,
      managerName: mosque.name,
      managerRole: mosque.role,
    },
    campaignSession: {
      loggedIn: campaign.loggedIn,
      adminName: campaign.name,
      roleLabel: campaign.role,
      regionScope: regionScope(me),
    },
    ispSession: {
      loggedIn: isp.loggedIn,
      ispId: isp.organizationId,
      operatorName: isp.name,
      operatorRole: isp.role,
    },
    sponsorSession: { loggedIn: sponsor.loggedIn, userName: sponsor.name, roleLabel: sponsor.role },
    geoSession: {
      loggedIn: geo.loggedIn,
      analystName: geo.name,
      email: geo.email,
      roleLabel: geo.role,
    },
    financeSession: {
      loggedIn: finance.loggedIn,
      officerName: finance.name,
      email: finance.email,
      roleLabel: finance.role,
    },
    supportSession: { loggedIn: support.loggedIn, userName: support.name, unitLabel: support.role || 'Pengguna Platform' },
    adminSession: {
      loggedIn: admin.loggedIn,
      adminName: admin.name,
      email: admin.email,
      mfaVerified: Boolean(me?.mfa.satisfied),
    },
  };
}
