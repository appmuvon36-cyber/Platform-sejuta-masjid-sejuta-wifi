'use client';

import { useResource } from '@/lib/api/useResource';
import { useIspMember } from '@/lib/auth/usePortalMember';
import { listMyIspApplications } from '@sejuta/api-client';

/**
 * The signed-in ISP's partner record (the application row is the partner
 * record): the approved one when there is one, else the latest.
 */
export function useMyPartner() {
  const member = useIspMember();
  const applications = useResource((signal) => listMyIspApplications(signal), [], member);
  const rows = applications.data ?? [];
  const partner = rows.find((r) => r.application_status === 'approved') ?? rows[0] ?? null;
  return { ...applications, partner };
}
