# ADR 0007 — Peta open source (MapLibre + OpenStreetMap) menggantikan Google Maps

- Status: Accepted
- Tanggal: 2026-12-09
- Sumber: keputusan pemilik produk (Farhan, 2026-12-09); mengubah butir 2 ADR 0002 (sumber peta pin rumah)

## Konteks

Pin rumah (formulir minat dan input terbantu Team Official), pin masjid (pendaftaran dan profil masjid) dan
peta sebaran masjid memakai Google Maps JavaScript API. Kunci API berbayar itu belum pernah diisi di produksi,
sehingga peta jatuh ke kanvas koordinat cadangan yang tidak menampilkan peta sungguhan. Pemilik produk meminta
peta dan pencarian lokasi tanpa Google Maps API, memakai komponen open source.

## Keputusan

1. Peta: MapLibre GL JS (`maplibre-gl`, lisensi BSD-3) dengan gaya vektor OpenFreeMap "Liberty"
   (`https://tiles.openfreemap.org/styles/liberty`, data OpenStreetMap, tanpa kunci API dan tanpa batas
   pemakaian, atribusi OpenStreetMap/OpenMapTiles tampil dari gaya peta). Komponen dasar
   `apps/web/components/maps/OpenMap.tsx`; worker MapLibre disajikan dari origin sendiri.
2. Pin: `LocationPicker` (ketuk peta, geser pin, GPS perangkat, atau cari nama jalan untuk memindahkan peta).
   Hasil pencarian hanya memindahkan peta; titik tetap dipilih warga sendiri agar akurat. Kanvas cadangan palsu
   dihapus; bila peta gagal dimuat, pengguna diberi tahu.
3. Pencarian lokasi: Next.js route `GET /api/geocode?q=` meneruskan ke Nominatim (OpenStreetMap). Sesuai
   [kebijakan Nominatim](https://operations.osmfoundation.org/policies/nominatim/): hanya atas tindakan
   pengguna (tombol Cari/Enter, tanpa autocomplete), maksimal 1 permintaan per detik untuk seluruh situs,
   User-Agent aplikasi sendiri, cache 24 jam, dan bisa dialihkan ke layanan lain yang kompatibel lewat env
   `GEOCODER_SEARCH_URL` tanpa ubah kode. IP pengunjung tidak diteruskan ke geocoder. Formulir meminta warga
   tidak mengetik nomor rumah atau nama pribadi di kolom pencarian.
4. Tautan keluar ke openstreetmap.org (cek titik, petunjuk arah) menggantikan tautan Google Maps.
5. `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, `@vis.gl/react-google-maps`, state kuota Google Maps dan host Google Maps
   di CSP dihapus. CSP menambah `connect-src https://tiles.openfreemap.org`.

## Konsekuensi

- Tidak ada biaya atau kunci peta yang harus dikelola; peta langsung berfungsi di produksi.
- Nominatim publik berkapasitas terbatas. Bila trafik pencarian tumbuh, isi `GEOCODER_SEARCH_URL` dengan
  instance Nominatim sendiri atau penyedia berbayar yang kompatibel.
- Pemberitahuan privasi 2.1 (migrasi `20261209130000_privacy_notice_2_1.sql`) menggantikan 2.0: penyedia peta
  OpenStreetMap/OpenFreeMap, pencarian lewat server Platform ke Nominatim, paket berbayar wajib dipilih, dan
  kesediaan dihubungi untuk pemasangan berbayar di luar Platform (selaras dengan pernyataan saat kirim formulir).
  2.0 dipensiunkan; persetujuan lama tetap tercatat pada versi 2.0. Teks masih menunggu tinjauan hukum.
