'use client';

import { AdminShell } from '@/components/admin/AdminShell';
import { HouseholdInterests } from '@/components/admin/HouseholdInterests';
import { useAuth } from '@/lib/auth/AuthContext';
import React from 'react';

export default function AdminHouseholdInterestsPage() {
  const { me } = useAuth();
  const caps = new Set(me?.capabilities ?? []);

  return (
    <AdminShell title="Master Data Minat Warga" showBack backHref="/admin/dashboard">
      {caps.has('household_interest.contact') ? (
        <HouseholdInterests canVerify={caps.has('household_interest.verify')} />
      ) : (
        <p className="text-xs text-[#5B6474] dark:text-slate-300">
          Akun Anda tidak memiliki izin mengelola data minat warga. Hubungi Security Admin untuk peran Operator Data Warga.
        </p>
      )}
    </AdminShell>
  );
}
