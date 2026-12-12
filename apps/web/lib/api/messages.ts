import { ApiError } from '@sejuta/api-client';

/** Indonesian, user-safe text for an API failure (API_CONTRACTS §13). */
export function apiErrorMessage(error: unknown, fallback = 'Terjadi kesalahan. Silakan coba lagi.'): string {
  if (!(error instanceof ApiError)) return fallback;
  switch (error.code) {
    case 'NETWORK_ERROR':
      return 'Tidak dapat terhubung ke server. Periksa koneksi Anda.';
    case 'RATE_LIMITED':
      return 'Terlalu banyak permintaan. Tunggu beberapa menit lalu coba lagi.';
    case 'UNAUTHENTICATED':
      return 'Sesi Anda telah berakhir. Silakan masuk kembali.';
    case 'FORBIDDEN':
      return 'Anda tidak memiliki izin untuk tindakan ini.';
    case 'NOT_FOUND':
      return 'Data tidak ditemukan atau tidak tersedia untuk publik.';
    case 'ORIGIN_NOT_ALLOWED':
    case 'CSRF_FAILED':
      return 'Permintaan ditolak demi keamanan. Muat ulang halaman lalu coba lagi.';
    case 'VERSION_CONFLICT':
      return 'Data telah diubah oleh pengguna lain. Muat ulang halaman lalu ulangi perubahan Anda.';
    case 'DUPLICATE_INTEREST':
      return 'Nomor telepon ini sudah terdaftar pada kampanye tersebut. Satu rumah tangga hanya dihitung satu kali per kampanye.';
    case 'CAMPAIGN_NOT_ACCEPTING_INTEREST':
      return 'Kampanye ini sedang tidak menerima pendaftaran minat.';
    case 'LOCATION_PIN_REQUIRED':
      return 'Titik lokasi rumah di peta wajib ditentukan.';
    case 'REGION_CODE_INVALID':
    case 'REGION_CODE_REQUIRED':
      return 'Kode wilayah tidak dikenali. Pilih ulang provinsi sampai kelurahan.';
    case 'CONSENT_REQUIRED':
    case 'TERMS_NOT_ACKNOWLEDGED':
      return 'Persetujuan wajib belum diberikan.';
    case 'NOTICE_VERSION_INVALID':
      return 'Pemberitahuan privasi telah diperbarui. Muat ulang halaman lalu baca versi terbaru.';
    case 'PRIVACY_CONFIGURATION_MISSING':
      return 'Pemberitahuan privasi belum diterbitkan, jadi data ini belum dapat dikirim. Coba lagi nanti.';
    case 'MOSQUE_NOT_VERIFIED':
      return 'Masjid harus terverifikasi sebelum kampanye disetujui.';
    case 'MOSQUE_NOT_ELIGIBLE':
      return 'Masjid sedang ditolak atau ditangguhkan. Perbaiki data masjid sesuai catatan Team Official Sejuta Masjid Sejuta Wifi terlebih dahulu.';
    case 'MOSQUE_ALREADY_REGISTERED':
      return 'Masjid dengan nama yang sama sudah terdaftar di lokasi ini. Bila Anda pengurusnya, hubungi Team Official Sejuta Masjid Sejuta Wifi agar ditambahkan sebagai pengurus.';
    case 'PHONE_REQUIRED':
      return 'Isi nomor telepon pengurus terlebih dahulu agar Team Official Sejuta Masjid Sejuta Wifi dapat menghubungi Anda.';
    case 'INVALID_STATE_TRANSITION':
      return 'Tindakan ini tidak dapat dilakukan pada status saat ini.';
    case 'REGISTRATION_CLOSED':
      return 'Pendaftaran akun sedang ditutup.';
    case 'STEP_UP_REQUIRED':
    case 'MFA_REQUIRED':
      return 'Tindakan ini memerlukan verifikasi ulang dengan aplikasi autentikator.';
    case 'DUAL_APPROVAL_REQUIRED':
      return 'Tindakan ini harus melalui koreksi ledger yang disetujui.';
    case 'ALLOCATION_EXCEEDS_FUNDS':
      return 'Alokasi melebihi sisa dana perjanjian sponsor.';
    case 'LEDGER_UNBALANCED':
      return 'Total debit dan kredit harus seimbang.';
    case 'ADVERTISER_NOT_VERIFIED':
      return 'Pengiklan harus terverifikasi sebelum kampanye iklan diajukan.';
    case 'SPONSORSHIP_NOT_ACTIVE':
      return 'Perjanjian sponsor belum aktif.';
    case 'IDEMPOTENCY_KEY_REUSED':
      return 'Permintaan yang sama sudah dikirim dengan data berbeda. Muat ulang halaman lalu coba lagi.';
    case 'IMMUTABLE_FIELDS':
      return 'Data ini sudah dikunci dan tidak dapat diubah lagi.';
    case 'CONFLICT':
      return error.message || 'Data bertentangan dengan kondisi saat ini. Muat ulang halaman lalu coba lagi.';
    case 'VALIDATION_ERROR':
      if (error.details.some((d) => d.reason === 'HOST_NOT_ALLOWED')) {
        return 'Tautan tujuan iklan tidak termasuk domain yang diizinkan.';
      }
      return error.details.length
        ? `Periksa kembali isian: ${[...new Set(error.details.map((d) => d.field))].join(', ')}.`
        : 'Periksa kembali data yang Anda isi.';
    case 'SERVICE_UNAVAILABLE':
    case 'UPSTREAM_ERROR':
      return 'Layanan sedang tidak tersedia. Coba lagi sebentar lagi.';
    default:
      return error.message || fallback;
  }
}
