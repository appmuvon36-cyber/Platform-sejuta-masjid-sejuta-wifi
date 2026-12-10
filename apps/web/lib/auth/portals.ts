import type { MeView } from '@sejuta/api-client';

/**
 * Which server-granted roles open which portal UI. This only decides what to
 * render: every API call is still authorized by FastAPI (RBAC §1).
 * Role keys follow RBAC_PERMISSION_MATRIX_v1.1 §2.
 */
export type PortalKey = 'admin' | 'campaign' | 'finance' | 'geo' | 'support' | 'mosque' | 'isp' | 'sponsor';

interface PortalRule {
  label: string;
  /** Name of the portal's home screen, used by the portal switcher and return bar. */
  dashboardLabel: string;
  loginPath: string;
  homePath: string;
  platformRoles: readonly string[];
  organizationType?: 'mosque' | 'isp' | 'sponsor';
  organizationRoles?: readonly string[];
  /** Open to every active account; `platformRoles` then only unlock operator tools. */
  anyAccount?: boolean;
}

export const PORTALS: Record<PortalKey, PortalRule> = {
  admin: {
    label: 'Control Plane',
    dashboardLabel: 'Dashboard Control Plane',
    loginPath: '/admin/login',
    homePath: '/admin/dashboard',
    platformRoles: [
      'platform_admin',
      'security_admin',
      'identity_admin',
      'auditor',
      'partner_operator',
      'allocation_operator',
      'service_operator',
      'privacy_officer',
      'advertising_operator',
      'sponsorship_operator',
    ],
  },
  campaign: {
    label: 'Manajemen Kampanye',
    dashboardLabel: 'Dashboard Kampanye',
    loginPath: '/campaign/login',
    homePath: '/campaign/dashboard',
    platformRoles: ['campaign_operator', 'regional_operator'],
  },
  finance: {
    label: 'Keuangan',
    dashboardLabel: 'Dashboard Keuangan',
    loginPath: '/finance/login',
    homePath: '/finance/dashboard',
    platformRoles: ['finance_operator', 'finance_approver', 'auditor'],
  },
  geo: {
    label: 'Geo & Jaringan',
    dashboardLabel: 'Dashboard Geo & Jaringan',
    loginPath: '/geo/login',
    homePath: '/geo/dashboard',
    platformRoles: ['regional_operator', 'allocation_operator'],
  },
  support: {
    label: 'Dukungan',
    dashboardLabel: 'Pusat Bantuan & Tiket',
    loginPath: '/support/login',
    homePath: '/support/dashboard',
    platformRoles: ['support_operator'],
    anyAccount: true,
  },
  mosque: {
    label: 'Pengelolaan Masjid',
    dashboardLabel: 'Dashboard Masjid',
    loginPath: '/mosque/login',
    homePath: '/mosque/dashboard',
    platformRoles: [],
    organizationType: 'mosque',
    organizationRoles: ['mosque_admin', 'mosque_operator'],
  },
  isp: {
    label: 'Mitra ISP',
    dashboardLabel: 'Dashboard Mitra ISP',
    loginPath: '/partner/login',
    homePath: '/partner/dashboard',
    platformRoles: [],
    organizationType: 'isp',
    organizationRoles: ['isp_admin', 'isp_operator'],
  },
  sponsor: {
    label: 'Sponsor & CSR',
    dashboardLabel: 'Dashboard Sponsor',
    loginPath: '/sponsor/login',
    homePath: '/sponsor/dashboard',
    platformRoles: [],
    organizationType: 'sponsor',
    organizationRoles: ['sponsor_admin'],
  },
};

export const ROLE_LABELS: Record<string, string> = {
  household_user: 'Warga',
  mosque_admin: 'Admin Masjid',
  mosque_operator: 'Operator Masjid',
  isp_applicant: 'Pendaftar ISP',
  isp_admin: 'Admin ISP',
  isp_operator: 'Operator ISP',
  regional_operator: 'Operator Wilayah',
  campaign_operator: 'Operator Kampanye',
  partner_operator: 'Operator Kemitraan',
  allocation_operator: 'Operator Alokasi',
  service_operator: 'Operator Layanan',
  privacy_officer: 'Petugas Privasi',
  support_operator: 'Operator Dukungan',
  advertising_operator: 'Operator Iklan',
  sponsorship_operator: 'Operator Sponsorship',
  sponsor_admin: 'Admin Sponsor',
  finance_operator: 'Operator Keuangan',
  finance_approver: 'Penyetuju Keuangan',
  security_admin: 'Admin Keamanan',
  identity_admin: 'Admin Identitas',
  auditor: 'Auditor',
  platform_admin: 'Admin Platform',
};

export function roleLabel(role: string): string {
  return ROLE_LABELS[role] ?? role;
}

export interface PortalAccess {
  allowed: boolean;
  /** The organization the portal operates on (mosque/ISP/sponsor portals). */
  organizationId: string | null;
  organizationName: string | null;
  role: string | null;
}

export function portalAccess(me: MeView | null, key: PortalKey): PortalAccess {
  const denied: PortalAccess = { allowed: false, organizationId: null, organizationName: null, role: null };
  if (!me || me.actor.status !== 'active') return denied;
  const rule = PORTALS[key];
  if (rule.organizationType) {
    const membership = me.memberships.find(
      (m) =>
        m.organization_type === rule.organizationType &&
        m.status === 'active' &&
        (rule.organizationRoles ?? []).includes(m.role)
    );
    return membership
      ? {
          allowed: true,
          organizationId: membership.organization_id,
          organizationName: membership.organization_name,
          role: membership.role,
        }
      : denied;
  }
  const assignment = me.role_assignments.find((a) => rule.platformRoles.includes(a.role));
  if (assignment) return { allowed: true, organizationId: null, organizationName: null, role: assignment.role };
  return rule.anyAccount ? { allowed: true, organizationId: null, organizationName: null, role: null } : denied;
}

/** True when the account holds a privileged role whose second factor is not yet verified. */
export function mfaPending(me: MeView | null): boolean {
  return Boolean(me && me.mfa.required && !me.mfa.satisfied);
}
