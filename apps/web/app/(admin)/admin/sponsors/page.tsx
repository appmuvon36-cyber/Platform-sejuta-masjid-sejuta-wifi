'use client';

import { AdminShell } from '@/components/admin/AdminShell';
import { AdvertisingAdmin } from '@/components/admin/AdvertisingAdmin';
import { SponsorshipAdmin } from '@/components/admin/SponsorshipAdmin';
import { Tabs } from '@/components/portal/Controls';
import { useAuth } from '@/lib/auth/AuthContext';
import React, { useState } from 'react';

type Area = 'SPONSORSHIP' | 'IKLAN';

export default function AdminSponsorsPage() {
  const { me } = useAuth();
  const caps = new Set(me?.capabilities ?? []);
  const hasAds = caps.has('advertising.campaign.read');
  const [area, setArea] = useState<Area>('SPONSORSHIP');

  return (
    <AdminShell title="Sponsorship & Iklan" showBack backHref="/admin/dashboard">
      <div className="space-y-4">
        {hasAds && (
          <Tabs<Area>
            value={area}
            onChange={setArea}
            options={[
              { id: 'SPONSORSHIP', label: 'Sponsorship & CSR' },
              { id: 'IKLAN', label: 'Iklan' },
            ]}
          />
        )}
        {area === 'IKLAN' && hasAds ? <AdvertisingAdmin caps={caps} /> : <SponsorshipAdmin caps={caps} />}
      </div>
    </AdminShell>
  );
}
