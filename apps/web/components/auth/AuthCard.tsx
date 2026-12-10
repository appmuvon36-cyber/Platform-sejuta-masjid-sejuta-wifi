import Link from 'next/link';

/** Centered card in the portal sign-in styling, for account recovery pages. */
export function AuthCard({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#F5F7FA] dark:bg-[#0A1628] flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] shadow-xl p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-icon.png" alt="Sejuta Masjid Sejuta WiFi" className="w-16 h-16 mx-auto object-contain" />
          <div>
            <h1 className="text-xl font-extrabold text-[#102F60] dark:text-white">{title}</h1>
            <p className="text-xs text-[#5B6474] dark:text-slate-300 mt-1">{subtitle}</p>
          </div>
        </div>
        {children}
        <Link
          href="/"
          className="w-full min-h-[44px] rounded-xl text-xs font-bold text-[#1769C2] flex items-center justify-center hover:underline"
        >
          Kembali ke Portal Publik
        </Link>
      </div>
    </div>
  );
}

export const authInputClass =
  'w-full min-h-[46px] pl-10 pr-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-sm';

export const authPrimaryButton =
  'w-full min-h-[48px] rounded-xl bg-[#102F60] hover:bg-[#133E82] disabled:opacity-60 text-white font-bold text-sm inline-flex items-center justify-center gap-2';

export function AuthAlert({ tone, children }: { tone: 'error' | 'success'; children: React.ReactNode }) {
  const cls =
    tone === 'error'
      ? 'text-[#B91C1C] bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900'
      : 'text-[#15803D] bg-[#ECFDF5] dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900';
  return (
    <p role={tone === 'error' ? 'alert' : 'status'} className={`text-xs font-semibold border rounded-xl p-3 ${cls}`}>
      {children}
    </p>
  );
}
