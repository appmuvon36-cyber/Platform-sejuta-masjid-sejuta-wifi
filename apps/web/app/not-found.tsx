import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#F5F7FA] dark:bg-[#0A1628] text-[#172033] dark:text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-6 text-center space-y-4 shadow-sm">
        <p className="text-xs font-extrabold uppercase tracking-wider text-[#1769C2]">
          Sejuta Masjid, Sejuta WiFi
        </p>
        <h1 className="text-2xl font-extrabold text-[#102F60] dark:text-white">
          Halaman Tidak Ditemukan
        </h1>
        <p className="text-xs sm:text-sm text-[#5B6474] dark:text-slate-300 leading-relaxed">
          Tautan yang Anda buka mungkin sudah dipindahkan atau belum tersedia. Silakan kembali ke beranda atau direktori masjid.
        </p>
        <div className="flex flex-col sm:flex-row gap-2 pt-2">
          <Link
            href="/"
            className="flex-1 min-h-[44px] rounded-xl bg-[#102F60] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center px-4"
          >
            Kembali ke Beranda
          </Link>
          <Link
            href="/direktori"
            className="flex-1 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs sm:text-sm font-bold text-[#102F60] dark:text-white inline-flex items-center justify-center px-4"
          >
            Direktori Masjid
          </Link>
        </div>
      </div>
    </div>
  );
}
