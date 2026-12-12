'use client';

import { AdminShell } from '@/components/admin/AdminShell';
import { MosqueContacts } from '@/components/admin/MosqueContacts';
import { useAuth } from '@/lib/auth/AuthContext';
import React from 'react';

export default function AdminMosqueContactsPage() {
  const { me } = useAuth();
  const caps = new Set(me?.capabilities ?? []);

  return (
    <AdminShell title="Kontak Pengurus Masjid" showBack backHref="/admin/dashboard">
      {caps.has('mosque.contact.read') && caps.has('mosque.read_scoped') ? (
        <MosqueContacts />
      ) : (
        <p className="text-xs text-[#5B6474] dark:text-slate-300">
          Akun Anda tidak memiliki izin melihat kontak pengurus masjid. Hubungi Security Admin untuk peran Operator Kampanye.
        </p>
      )}
    </AdminShell>
  );
}
