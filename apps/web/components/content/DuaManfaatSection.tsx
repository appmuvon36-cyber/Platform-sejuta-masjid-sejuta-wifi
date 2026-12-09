import { ArrowRight, BookOpen, CheckCircle2, GraduationCap, HeartHandshake, Quote, Users } from 'lucide-react';
import Link from 'next/link';

// Program message for the home page, in the owner's words (Farhan, 2026-12-09).
const STORY = [
  'Pernahkah kita membayangkan, bahwa internet yang kita gunakan setiap hari di rumah dapat menjadi bagian dari gerakan kebaikan untuk umat?',
  'Setiap bulan, kita mengeluarkan biaya untuk memenuhi kebutuhan internet keluarga. Internet membantu kita bekerja, mencari rezeki, belajar, berkomunikasi, dan memperoleh berbagai ilmu pengetahuan.',
  'Kini, melalui gerakan SEJUTA MASJID, SEJUTA WIFI, kebutuhan tersebut dapat membawa manfaat yang lebih luas.',
];

const BENEFITS = [
  { icon: GraduationCap, text: 'Anak-anak dapat mengakses bahan pembelajaran.' },
  { icon: BookOpen, text: 'Para santri dapat memperoleh tambahan referensi ilmu.' },
  { icon: Users, text: 'Jamaah dapat memanfaatkan akses digital untuk kegiatan positif.' },
  { icon: HeartHandshake, text: 'Pengurus masjid dapat mengembangkan kegiatan dakwah dan pendidikan yang lebih luas.' },
];

const STEPS = [
  'Gunakan internet untuk kebutuhan keluarga.',
  'Pilih paket dari mitra yang berpartisipasi dalam program.',
  'Dukung masjid di sekitar kita mendapatkan FREE WIFI selama 1 tahun.',
  'Ajak keluarga, sahabat, komunitas, dan tetangga untuk ikut bergabung.',
];

const PARAGRAPH = 'text-sm sm:text-base text-[#172033] dark:text-slate-200 leading-relaxed';

/** "Satu Kebutuhan, Dua Manfaat Kebaikan": why a paid home connection helps the mosque. */
export function DuaManfaatSection() {
  return (
    <section
      aria-labelledby="dua-manfaat-title"
      className="rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] overflow-hidden shadow-xs"
    >
      <div className="bg-gradient-to-br from-[#102F60] via-[#133E82] to-[#0F766E] text-white px-5 py-6 sm:px-8 sm:py-8 text-center space-y-3">
        <span className="inline-flex items-center gap-2 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-bold text-[#56B8E8]">
          <HeartHandshake className="w-4 h-4" />
          GOTONG ROYONG DIGITAL
        </span>
        <h2 id="dua-manfaat-title" className="text-2xl sm:text-4xl font-extrabold leading-tight tracking-tight">
          SATU KEBUTUHAN, DUA MANFAAT KEBAIKAN
        </h2>
        <p className="inline-block rounded-full bg-[#15803D] px-4 py-1.5 text-sm sm:text-base font-bold">
          Internet untuk Keluarga, Kebaikan untuk Masjid
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-5 sm:p-8">
        <figure className="lg:col-span-5 lg:order-2">
          <div className="rounded-2xl overflow-hidden border border-[#E2E8F0] dark:border-[#1E3A5F] shadow-md lg:sticky lg:top-24">
            <img
              src="/images/flyer-satu-kebutuhan-dua-manfaat.webp"
              alt="Flyer Sejuta Masjid Sejuta WiFi: Satu Kebutuhan, Dua Manfaat Kebaikan. Internet untuk keluarga, kebaikan untuk masjid."
              width={1092}
              height={1440}
              loading="lazy"
              className="w-full h-auto"
            />
          </div>
        </figure>

        <div className="lg:col-span-7 lg:order-1 space-y-5">
          <div className="space-y-3">
            {STORY.map((text) => (
              <p key={text} className={PARAGRAPH}>
                {text}
              </p>
            ))}
            <p className={PARAGRAPH}>
              Dengan memilih paket internet berbayar dari mitra yang berpartisipasi dalam program ini, kita tidak hanya
              mendapatkan koneksi internet untuk keluarga, tetapi juga turut berkontribusi dalam menghadirkan{' '}
              <strong className="text-[#15803D] dark:text-emerald-400">FREE WIFI selama 1 tahun</strong> bagi masjid
              peserta program, setelah proses aktivasi dan verifikasi.
            </p>
          </div>

          <div className="space-y-3">
            <h3 className="text-base sm:text-lg font-extrabold text-[#102F60] dark:text-white">
              Bayangkan manfaat yang bisa tercipta.
            </h3>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {BENEFITS.map(({ icon: Icon, text }) => (
                <li
                  key={text}
                  className="flex items-start gap-3 rounded-2xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5"
                >
                  <span className="w-10 h-10 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#15803D] dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </span>
                  <span className="text-xs sm:text-sm font-semibold text-[#172033] dark:text-slate-200 leading-relaxed">
                    {text}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-3">
            <p className={PARAGRAPH}>
              Dari satu rumah yang terhubung internet, kita ikut membuka peluang manfaat bagi banyak orang di lingkungan
              sekitar.
            </p>
            <p className={PARAGRAPH}>
              Inilah semangat gotong royong yang ingin kita bangun: bukan sekadar menghadirkan koneksi internet, tetapi
              mengubah kebutuhan sehari-hari menjadi kesempatan untuk berbagi manfaat.
            </p>
          </div>

          <blockquote className="relative rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-4 sm:p-5 space-y-2">
            <p className="text-xs font-bold text-amber-800 dark:text-amber-300">Allah SWT berfirman:</p>
            <p className="flex items-start gap-2 text-base sm:text-lg font-extrabold italic text-[#102F60] dark:text-white leading-snug">
              <Quote className="w-5 h-5 text-[#F59E0B] shrink-0 mt-0.5" />
              &ldquo;Dan tolong-menolonglah kamu dalam (mengerjakan) kebajikan dan takwa.&rdquo;
            </p>
            <cite className="inline-block not-italic rounded-full bg-[#F59E0B] px-3 py-1 text-xs font-bold text-[#102F60]">
              QS. Al-Ma&apos;idah: 2
            </cite>
          </blockquote>

          <div className="space-y-3">
            <p className={PARAGRAPH}>
              Semoga setiap ikhtiar, dukungan, dan kontribusi yang kita berikan menjadi bagian dari amal kebaikan. Semoga
              ilmu yang dipelajari, dakwah yang disampaikan, dan manfaat yang dirasakan melalui fasilitas ini menjadi
              kebaikan yang terus berlanjut.
            </p>
            <p className={PARAGRAPH}>
              Kita mungkin tidak selalu bisa membangun fasilitas besar untuk umat. Namun, kita bisa memulai dari pilihan
              sederhana yang membawa manfaat lebih luas.
            </p>
          </div>

          <div className="rounded-2xl bg-[#EBF5FB] dark:bg-[#0F1F3A] border border-sky-200 dark:border-[#1E3A5F] p-4 sm:p-5 space-y-3">
            <h3 className="text-base sm:text-lg font-extrabold text-[#102F60] dark:text-white">Mari ambil bagian!</h3>
            <ul className="space-y-2">
              {STEPS.map((step) => (
                <li key={step} className="flex items-start gap-2.5 text-sm text-[#172033] dark:text-slate-200">
                  <CheckCircle2 className="w-4 h-4 text-[#15803D] dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>{step}</span>
                </li>
              ))}
            </ul>
          </div>

          <p className={PARAGRAPH}>
            Jangan biarkan kebutuhan sehari-hari berhenti sebagai manfaat untuk diri sendiri. Mari perluas manfaatnya
            untuk umat.
          </p>

          <div className="rounded-2xl bg-gradient-to-r from-[#102F60] to-[#15803D] text-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-lg sm:text-xl font-extrabold tracking-tight">SEJUTA MASJID, SEJUTA WIFI</p>
              <p className="text-xs sm:text-sm font-semibold text-emerald-200">Dari Umat, Untuk Umat.</p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <Link
                href="/daftar-minat"
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#F59E0B] hover:bg-amber-500 text-[#102F60] text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 transition"
              >
                Pilih Paket &amp; Daftar
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/kampanye"
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white/15 hover:bg-white/20 border border-white/25 text-white text-xs sm:text-sm font-bold inline-flex items-center transition"
              >
                Lihat Kampanye
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
