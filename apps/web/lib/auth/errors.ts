import { ApiError } from '@sejuta/api-client';

/** Indonesian, user-safe text for API error codes (API_CONTRACTS §13). */
export function authErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Terjadi kesalahan. Silakan coba lagi.';
  switch (error.code) {
    case 'UNAUTHENTICATED':
      return 'Email atau kata sandi salah, atau sesi telah berakhir.';
    case 'ACCOUNT_LOCKED':
      return 'Akun Anda sedang ditangguhkan. Hubungi admin platform.';
    case 'ACCOUNT_NOT_PROVISIONED':
      return 'Akun ini belum terdaftar di platform. Hubungi admin organisasi Anda.';
    case 'RATE_LIMITED':
      return 'Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.';
    case 'VALIDATION_ERROR':
      return error.details.some((d) => d.field === 'code')
        ? 'Kode verifikasi salah atau kedaluwarsa.'
        : 'Periksa kembali data yang Anda isi.';
    case 'NETWORK_ERROR':
      return 'Tidak dapat terhubung ke server. Periksa koneksi Anda.';
    case 'UPSTREAM_ERROR':
    case 'SERVICE_UNAVAILABLE':
      return 'Layanan autentikasi sedang tidak tersedia. Coba lagi sebentar lagi.';
    case 'ORIGIN_NOT_ALLOWED':
    case 'CSRF_FAILED':
      return 'Permintaan ditolak demi keamanan. Muat ulang halaman lalu coba lagi.';
    default:
      return 'Terjadi kesalahan. Silakan coba lagi.';
  }
}

/** Messages for the password recovery, reset and change forms. */
export function passwordErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.code === 'VALIDATION_ERROR') {
    const reasons = new Set(error.details.map((d) => d.reason));
    const fields = new Set(error.details.map((d) => d.field));
    if (reasons.has('WEAK_PASSWORD')) return 'Kata sandi terlalu lemah. Gunakan minimal 10 karakter yang sulit ditebak.';
    if (reasons.has('SAME_PASSWORD')) return 'Kata sandi baru harus berbeda dari kata sandi lama.';
    if (reasons.has('PASSWORD_MISMATCH')) return 'Konfirmasi kata sandi tidak sama.';
    if (fields.has('current_password')) return 'Kata sandi saat ini salah.';
  }
  if (error instanceof ApiError && error.code === 'UNAUTHENTICATED') {
    return 'Tautan atur ulang tidak berlaku atau sudah kedaluwarsa. Minta tautan baru.';
  }
  return authErrorMessage(error);
}
