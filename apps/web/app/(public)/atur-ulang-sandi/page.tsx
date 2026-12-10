'use client';

import { AuthCard } from '@/components/auth/AuthCard';
import { Loader2 } from 'lucide-react';
import dynamic from 'next/dynamic';

/** The token lives in the URL fragment, so the form renders in the browser only. */
const ResetPasswordForm = dynamic(() => import('@/components/auth/ResetPasswordForm'), {
  ssr: false,
  loading: () => (
    <AuthCard title="Atur Ulang Kata Sandi" subtitle="Memeriksa tautan atur ulang kata sandi.">
      <div className="flex justify-center py-6" role="status">
        <Loader2 className="w-6 h-6 animate-spin text-[#1769C2]" aria-hidden="true" />
        <span className="sr-only">Memeriksa tautan…</span>
      </div>
    </AuthCard>
  ),
});

export default function AturUlangSandiPage() {
  return <ResetPasswordForm />;
}
