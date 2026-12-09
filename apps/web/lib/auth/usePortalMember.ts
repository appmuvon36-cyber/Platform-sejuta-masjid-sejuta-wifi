'use client';

import { useApp } from '@/lib/store/AppContext';

/**
 * Whether the signed-in user may use an organization portal. Pages gate their
 * API calls on it so a user the PortalGuard is about to turn away never fires
 * requests the API would refuse.
 */
export function useIspMember(): boolean {
  return useApp().ispSession.loggedIn;
}

export function useSponsorMember(): boolean {
  return useApp().sponsorSession.loggedIn;
}
