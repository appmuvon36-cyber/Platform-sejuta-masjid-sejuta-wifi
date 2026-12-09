'use client';

import './globals.css';

/** Last resort when the root layout itself fails: no providers are available here. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="id">
      <body className="min-h-screen antialiased bg-[#F5F7FA] text-[#172033] flex items-center justify-center p-4">
        <div role="alert" className="w-full max-w-md rounded-3xl bg-white border border-[#E2E8F0] p-6 text-center space-y-4 shadow-sm">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#1769C2]">Sejuta Masjid, Sejuta WiFi</p>
          <h1 className="text-2xl font-extrabold text-[#102F60]">Aplikasi Gagal Dimuat</h1>
          <p className="text-xs sm:text-sm text-[#5B6474] leading-relaxed">Terjadi kesalahan tak terduga. Silakan coba lagi.</p>
          <button
            type="button"
            onClick={reset}
            className="w-full min-h-[44px] rounded-xl bg-[#102F60] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center px-4"
          >
            Coba Lagi
          </button>
        </div>
      </body>
    </html>
  );
}
