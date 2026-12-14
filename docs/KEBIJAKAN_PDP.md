# Kebijakan Pelindungan Data Pribadi (PDP)

> Fase 1 / I8 — Tata kelola PDP

## Dasar Hukum

Kebijakan ini disusun berdasarkan **Undang-Undang Republik Indonesia Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi**. Aplikasi Lampung Maju Hub (LMH) dikelola oleh Dinas Penanaman Modal dan Pelayanan Terpadu Satu Pintu (DPMPTSP) Provinsi Lampung.

## Data yang Dikumpulkan

LMH mengumpulkan data pribadi berikut:

| Sumber | Data | Tujuan |
|--------|------|--------|
| Google OAuth (login chat) | Nama, email, foto profil | Identitas pengunjung sesi chat |
| Pendaftaran walk-in oleh Front Office (`/admin/fo/daftar`, RPC `fo_mulai_kunjungan`; menggantikan form check-in mandiri `/checkin` dan `POST /api/checkin` yang sudah dihapus) | Nama, asal instansi, HP, kategori, email, keperluan, layanan saran; catatan penanganan (topik + catatan staf) | Pelayanan loket, antrian, rekap penanganan |
| Reservasi online | Nama, instansi, tanggal kunjungan, QR token | Penjadwalan kunjungan |
| Profil pengunjung | Asal instansi, kategori (UMKM/Umum/Instansi/Investor) | Statistik layanan |
| Investment Gallery: dokumen dan proyek IPRO | Dokumen PDF dan proyek IPRO PTSP (judul, kategori, kontak lembaga) | Informasi publik |
| Investment Gallery: minat investasi (formulir "Hubungi petugas", tanpa login; tujuan `investasi_minat`) | Nama, email, nomor HP (bila diisi), instansi, dan isi pesan; UID sesi anonim pengirim | Menanggapi minat investasi oleh petugas Investment Gallery |
| Matchmaking UMKM | Nama UMKM, kontak (nama/hp/email), kebutuhan | Marketplace publik |

## Tujuan Pengolahan

Data pribadi yang dikumpulkan digunakan secara terbatas untuk:

1. **Pelayanan publik DPMPTSP** — antrian kunjungan, eskalasi chat ke petugas, reservasi.
2. **Statistik layanan** — agregasi jumlah kunjungan per layanan, waktu tunggu rata-rata.
3. **Marketplace UMKM** — publikasi kebutuhan UMKM (dengan consent kontak).
4. **Investment Gallery** — publikasi dokumen dan proyek IPRO PTSP (informasi publik), serta menanggapi minat investasi yang dikirim pengunjung lewat formulir "Hubungi petugas" (tujuan `investasi_minat`, lihat bagian di bawah).

Data **tidak** digunakan untuk pemasaran komersial, profiling otomatis, atau dibagikan ke pihak ketiga di luar keperluan layanan publik DPMPTSP.

## Retensi & Anonimisasi

- **Periode retensi:** 730 hari (2 tahun) sejak aktivitas terakhir pengunjung.
- **Retensi `chat_ai_log`:** 90 hari. Fungsi `prune_chat_ai_log()` dijadwalkan
  harian via pg_cron (migration `202607200001`).
- **Mekanisme:** Fungsi `anonymize_inactive_pengunjung()` dipanggil otomatis setiap hari pukul 02:00 via `pg_cron` (jika extension terpasang).
- **Aksi anonimisasi:**
  - `nama` → `'[anonim]'`
  - `email` → `NULL`
  - `foto_url` → `NULL`
- **Cakupan baru (migrasi `202610140008`, DITERAPKAN ke produksi 2026-10-14 malam):** anonimisasi 730 hari juga mengosongkan PII `kunjungan` (nama → `[anonim]`; HP, email, instansi, nama yang ditemui, keperluan → NULL), `penanganan.catatan` → `[anonim]`, dan arsip `visit` (tabel `visit` menjadi arsip baca saja setelah migrasi `202610140007`). Belum mencakup `pelayanan_oss`/`pelayanan_perizinan` dan isi chat (pertanyaan terbuka).
- **Buku Tamu (`buku_tamu`):** disimpan tanpa batas sebagai arsip kantor, tidak dianonimisasi otomatis (keputusan pemilik 2026-12-14). Akses tetap dibatasi staf (Admin dan Front Office mencatat dan mengunduh, Petugas Layanan hanya melihat); setiap ekspor tercatat di `audit_log`.
- **Pencarian pengunjung lama FO (Fase 6, migrasi `202611010001`):** hanya akun FO/Admin aktif; saran memuat HP tersamar; identitas penuh hanya diambil untuk satu pengunjung terpilih, dicatat di `audit_log` (tanpa PII) dan dibatasi 60/10 menit; data teranonimkan dan kunjungan > 730 hari tidak pernah dikembalikan.
- **Pengecualian:** dokumen dan proyek IPRO Investment Gallery serta listing UMKM bersifat publik (bukan data pribadi per individu) sehingga tidak dianonimisasi otomatis.
- **Pesan minat investasi (`investasi_lead`)** mengikuti retensi tersendiri (365 hari setelah selesai atau ditolak, bagian "Minat investasi" di bawah), bukan retensi 730 hari pengunjung.
- **Manual trigger:** jika pg_cron belum di-enable, admin dapat menjalankan:
  ```sql
  SELECT anonymize_inactive_pengunjung();
  ```

## Consent (Persetujuan)

Alur berikut memakai persetujuan eksplisit. Formulir katalog UMKM tahap A memakai pemberitahuan
tanpa kotak centang tambahan, sebagaimana dijelaskan pada bagian katalog UMKM di bawah.
Pemakaian pemberitahuan tanpa kotak centang pada formulir UMKM perlu ditinjau DPO sebelum formulir dibuka.

| Titik consent | Tabel | `tujuan` |
|---------------|-------|----------|
| ~~Form check-in `/checkin`~~ (dihapus: `/checkin` kini halaman informasi tanpa isian; `/api/checkin` dan test kepemilikan consent-nya sudah dihapus) | `consent_log` | `checkin_data` (hanya baris historis; tidak ada penulis baru). Dasar pencatatan walk-in oleh Front Office dan cara mencatat persetujuannya BELUM ditetapkan (pertanyaan terbuka, `docs/analysis/DB-CHANGES.md` entri 202610140007 butir 1) |
| Mulai sesi chat `/chat` | `consent_log` | `chat_followup` |
| Simpan profil pengunjung (kotak centang pernyataan kebenaran data; K12) | `consent_log` | `pernyataan_kebenaran` — versi teks di `src/lib/pernyataan-kebenaran.ts` (`versi_kebijakan`); `subjek_ref` = `auth.uid()`; gagal mencatat = profil tidak disimpan. Setelah profil lengkap, Nama Lengkap terkunci di database; perubahan hanya oleh Front Office/admin lewat `ubah_nama_pengunjung` dengan `audit_log` |
| Kontak UMKM (checkbox consent saat admin submit listing) | `consent_log` | `umkm_contact_public` — **Diimplementasikan 2026-07-20** (checkbox consent saat admin submit listing + baris `consent_log` tujuan `umkm_contact_public`) |
| Formulir minat investasi ("Hubungi petugas" pada IPRO dan dokumen; tanpa login) | `consent_log` | `investasi_minat`, `versi_kebijakan` `1.1`; `subjek_ref` = `auth.uid()` sesi anonim; dicatat oleh RPC `investasi_kirim_minat` dalam transaksi yang sama dengan baris `investasi_lead`; kotak centang wajib. **Kode selesai, migrasi `202611190002` diterapkan ke produksi 2026-11-20** |

- Consent dicatat di tabel `consent_log` dengan kolom `disetujui` (boolean), `versi_kebijakan` (`1.0`; khusus tujuan `investasi_minat` `1.1`), dan `created_at`.
- Pada form yang masih memakai kotak centang (chat, profil pengunjung) checkbox consent bersifat **required** — tombol submit dinonaktifkan sampai checkbox dicentang.
- Pengunjung dapat membaca kebijakan ini via link "Baca kebijakan" di samping checkbox.

## Hak Subjek Data

Sesuai UU 27/2022, subjek data berhak:

1. **Akses** — meminta salinan data pribadi yang disimpan. Hubungi DPO (kontak di bawah).
2. **Koreksi** — memperbaiki data yang tidak akurat. Pengunjung dapat mengedit profil sendiri di halaman profil (Fase 3), atau menghubungi DPO.
3. **Penghapusan** — meminta penghapusan data pribadi. Hubungi DPO; penghapusan akan dilakukan dengan tetap mempertahankan audit log (entri audit tidak berisi data pribadi mentah, hanya referensi entitas + before/after JSONB yang dapat di-redact).
4. **Pencabutan consent** — pengunjung dapat mencabut persetujuan dengan menghubungi DPO; pengolahan selanjutnya dihentikan (kecuali kewajiban hukum/retensi).

## Pencatatan Audit

Setiap aksi sensitif oleh admin/petugas dicatat di tabel `audit_log`:

| Aksi | Entitas | Trigger |
|------|---------|
| `update_status` | `visit` | Update kolom `status` |
| `update_status` | `listing_umkm` | Update kolom `status` (termasuk approve → `published`) |
| `insert_petugas` | `petugas` | Insert baris baru |
| `delete_petugas` | `petugas` | Delete baris |
| `update_role` | `petugas` | Update kolom `role` (anti eskalasi; trigger `trg_audit_petugas_role`) |
| `upload_dok` | `investment_documents` | Insert dokumen baru |
| `delete_dok` | `investment_documents` | Delete dokumen |
| `update_status` | `investasi_lead` | Update kolom `status` |

- Fungsi trigger `audit_change()` bersifat `SECURITY DEFINER` (bypass RLS) agar dapat menulis ke `audit_log` dari konteks admin/petugas.
- Hanya `admin` yang dapat SELECT dari `audit_log` (policy `audit_log_admin_select`).
- Tidak ada INSERT/UPDATE/DELETE langsung dari client — hanya via trigger.
- Kolom `detail` (JSONB) menyimpan snapshot before/after untuk audit lengkap.

**Catatan:** Tabel `kunjungan`/`reservasi` telah di-retire; trigger audit
kini menempel pada `visit` (lihat baseline `202607140004_security_and_automation.sql`).

### Akses data pengunjung antar Front Office (keputusan CEO 2026-10-14, migrasi `202610140013`)

- **Siapa**: semua akun Front Office (`petugas.role = 'front_office'`, `aktif = true`, sesi staf sah) membaca data kunjungan, antrean, dan seluruh tahap penanganan (termasuk topik/catatan tahap FO lain dan tahap petugas layanan) serta isi Pendataan Pelayanan. **Baca saja**; perubahan tetap hanya oleh pemilik tahap lewat RPC.
- **Alasan (dasar keperluan)**: semua FO adalah satu unit layanan yang bergantian melayani pengunjung yang sama (serah terima, pengunjung yang dikembalikan petugas layanan, rekap harian unit). Membatasi per FO menghambat pelayanan tanpa menambah perlindungan berarti karena data yang sama sudah dikelola unit tersebut.
- **Akuntabilitas**: setiap baris pengunjung/penanganan/rekap menampilkan nama FO yang melayani; setiap ekspor Excel rekap tercatat di `audit_log` (aktor, peran, filter, jumlah baris).
- **Tidak termasuk**: profil akun pengunjung (`pengunjung`), pengaduan jalur integritas, log AI. Petugas layanan tetap terbatas pada layanannya.
- **Audit akses per-baca**: TIDAK dicatat (pertimbangan; bukan fitur). Bila DPO/CEO menilainya perlu, opsi ringan: catat pembukaan rekap/riwayat lintas-FO di `audit_log`.

### Pembaruan akses antar Front Office (keputusan pemilik 2026-11-03, migrasi `202611030015`, belum diterapkan)

Bagian di atas (keputusan 2026-10-14) dibalik sebagian oleh keputusan berikut. Berlaku setelah `202611030015` diterapkan:

- **Terbuka untuk semua Front Office**: daftar antrean dan kunjungan (nomor, layanan, status, jam, nama) lewat fungsi berkolom aman. Nomor HP, email, dan isian pendataan milik FO lain tidak tampil.
- **Tertutup per orang** (Admin dan Koordinator melihat semua): topik/catatan tahap, isian Pendataan Pelayanan dan Pendataan Khusus, Data Non OSS, Helpdesk OSS, Data Pelayanan, Rekap Harian, Kinerja Petugas, dan lembar "Data responden" ekspor survei. Alasan: mencegah klaim pekerjaan yang tidak dikerjakan sendiri untuk e-kinerja.
- **Angka total tanpa isi**: tabel tertutup menampilkan "dilayani saya / total (persen)" dari fungsi agregat yang hanya mengembalikan angka, serta kolom "FO yang melayani".
- **Pengecualian pencarian pengunjung lama**: `fo_cari_pengunjung`/`fo_ambil_pengunjung` tetap dapat dipakai FO untuk mendaftarkan ulang pengunjung (hanya identitas, beraudit, dibatasi laju); tidak membuka data kerja.
- **Petugas layanan** tidak membaca rekap, kinerja, atau data kerja FO maupun petugas lain. Perilaku lama tetap berlaku (keputusan pemilik 2026-11-04): untuk kunjungan yang dieskalasi ke layanannya, Petugas membaca identitas pengunjung dan catatan tahap FO yang menyertainya, karena diperlukan untuk melayani.

## DPO (Data Protection Officer)

**[Placeholder — diisi oleh DPMPTSP]** Penunjukan DPO masih menunggu keputusan pemilik (dicatat 2026-11-21); halaman publik `/kebijakan-privasi` sengaja tidak mencantumkan DPO perorangan.

- Nama DPO: ____________________
- Email: ____________________
- Telepon: ____________________
- Jam pelayanan: ____________________

## Versi Kebijakan

Pembaruan naskah UMKM tahap A, 9 November 2026, disiapkan untuk dibaca pemilik sebelum rilis.
Peninjauan oleh DPO disarankan sebelum formulir dibuka. Formulir tidak dibuka sebelum naskah
ini terbit. Sakelar statistik tetap mati sampai naskah ini terbit.

Versi persetujuan reservasi dan chat tetap `1.0`, selaras dengan `CONSENT_VERSION`.
Versi `1.1` berlaku hanya untuk tujuan `investasi_minat` (konstanta `VERSI_KEBIJAKAN_INVESTASI` di `src/lib/investasi/konstanta.ts`); tujuan lain tidak ikut naik.
Naskah ini tidak mengubah alur persetujuan layanan tersebut. Kenaikan versi persetujuan
harus dibahas dengan PM dan diselaraskan dengan layanan yang mencatatnya.

| Versi | Tanggal | Perubahan |
|-------|---------|-----------|
| 1.0 | Fase 1 / I8 | Kebijakan awal — audit log, consent checkin/chat, retensi 730 hari, DPO dashboard |
| 1.0, pembaruan naskah | 2026-11-09 | Katalog UMKM tahap A, formulir, laporan, WhatsApp pribadi, dan retensi awal |
| 1.0, pembaruan naskah | 2026-11-09 | Tahap B: data perusahaan, izin nomor, nomor hanya di akun pemohon, retensi 730 hari |
| 1.1 (hanya tujuan `investasi_minat`), pembaruan naskah | 2026-11-19 | Formulir minat investasi Investment Gallery: data, penerima, tanpa penerusan, retensi 365 hari. Naskah disetujui pemilik DPMPTSP pada 2026-11-21; migrasi `202611190002` sudah diterapkan (2026-11-20) |
| 1.1, pembaruan naskah | 2026-12-14 | Buku Tamu: Petugas Layanan ikut melihat (lihat saja, termasuk HP tamu); data Buku Tamu disimpan tanpa batas, tidak dianonimisasi otomatis (keputusan pemilik) |

## Minat investasi (Investment Gallery)

Formulir "Hubungi petugas" pada halaman proyek IPRO (`/investasi/ipro/[slug]`) dan pada dokumen di `/gallery` dapat dikirim tanpa login. Pengirim memakai sesi anonim Supabase; tidak ada akun yang dibuat.

| Hal | Ketentuan |
|---|---|
| Tujuan (`consent_log.tujuan`) | `investasi_minat` |
| Data | Nama, email, nomor HP (hanya bila diisi; kanal IPRO), instansi, isi pesan, dan UID sesi anonim pengirim |
| Penerima | Petugas Investment Gallery DPMPTSP Provinsi Lampung (admin dan petugas bermodul `investasi`). Front Office tidak termasuk. |
| Penerusan | Data pesan tidak diteruskan ke pihak lain, termasuk instansi pemilik proyek. Email notifikasi ke petugas hanya memuat jenis, judul proyek atau dokumen (data publik), dan tautan; nama, email, HP, dan isi pesan tidak ikut. |
| Retensi | 365 hari sejak aktivitas terakhir pada pesan yang berstatus `selesai` atau `ditolak`, lalu dihapus oleh job `pg_cron` `investasi_retensi_harian` (fungsi `investasi_bersihkan_retensi()`, batch 500). Pesan yang masih berjalan tidak dihapus. |
| Bukti persetujuan | Baris `consent_log` (UID, tujuan, `disetujui`, versi) tidak ikut dihapus bersama pesan. |
| Naskah persetujuan | "Saya setuju data saya (nama, email, nomor HP (bila diisi), instansi, dan pesan) dipakai oleh petugas Investment Gallery DPMPTSP Provinsi Lampung untuk menanggapi minat investasi saya." Kanal dokumen menyebut "nama, email, instansi, dan pesan". Sumber naskah: `src/components/investasi/teks-pdp.ts`. |
| Kontak publik | Halaman IPRO hanya menampilkan kontak lembaga; nomor pribadi petugas tidak pernah tampil. |
| Pembatasan spam | Honeypot, batas kiriman per UID dan global, kunci idempoten; catatan laju memuat UID dan waktu, tanpa isi pesan. |

Status: migrasi `202611190001` sampai `0005` sudah diterapkan ke produksi (2026-11-20; lihat [MIGRATIONS](MIGRATIONS.md)), dan kodenya sudah di-merge ke `main` (PR #27, 2026-11-20). Halaman publik `/kebijakan-privasi` bagian 5 memuat ringkasan formulir ini (diperbarui 2026-11-21). Naskah di atas disetujui pemilik DPMPTSP pada 2026-11-21 (naskah formulir di `src/components/investasi/teks-pdp.ts` dan teks halaman publik bagian 5). Tinjauan DPO resmi menunggu penunjukan DPO; nama DPO di bagian DPO belum diisi.

## Katalog UMKM tahap A

### Profil yang ditampilkan

Profil katalog berasal dari data yang diperiksa petugas, satudata, dan tamu loket.
Petugas memeriksa agar nomor telepon, email, alamat rinci, atau nama pemilik usaha tidak tampil di halaman publik.
LMH tidak membagikan nomor UMKM kepada pengunjung atau Front Office. Nomor hanya dapat dibuka ke akun perusahaan dengan izin pemilik usaha, seperti dijelaskan pada bagian permintaan nomor di bawah.
Ketentuan ini khusus katalog baru; marketplace lama tetap merupakan layanan terpisah.

### Formulir kontak dan laporan

Formulir **Hubungi lewat petugas** mengumpulkan nama, perusahaan, nomor kontak, dan pesan.
Profil atau kata kunci yang sedang dilihat ikut terlampir tanpa isian tambahan.
Tujuannya agar petugas dapat membalas pengirim. Formulir **Laporkan** menerima alasan,
catatan opsional, serta konteks profil atau foto untuk menindaklanjuti masalah katalog.
Isi formulir hanya dibaca pemeriksa UMKM yang berwenang; FO dan admin tanpa penanda
pemeriksa hanya melihat angka. Isi formulir tidak dimasukkan ke jejak kerja atau log.
Kedua formulir menggunakan pemberitahuan singkat dan tautan `/kebijakan-privasi`,
tanpa kotak centang persetujuan tambahan.
Pengiriman formulir memakai sesi anonim untuk menahan kiriman berlebihan.

**Retensi awal:** 180 hari setelah ditangani, atau setelah aktivitas terakhir bila belum ditangani. Pembersihan otomatis dijadwalkan pada tiket 09 dan tidak boleh
diklaim telah berjalan sebelum pekerjaan itu selesai. Foto draf disimpan sampai
30 hari setelah pengajuan dibatalkan atau 90 hari tanpa aktivitas.

### WhatsApp pribadi petugas

Petugas membalas melalui WhatsApp pribadi di ponselnya sendiri. Percakapan dan nomor kontak
yang tersimpan di sana berada di luar LMH. LMH tidak dapat menghapus percakapan tersebut.
Petugas yang berhenti bertugas diminta menghapus percakapan kerja, tetapi LMH tidak dapat
membuktikan penghapusan itu. Jejak LMH hanya mencatat tindakan di dalam LMH, bukan isi,
pengiriman, atau penghapusan percakapan di WhatsApp.

Nomor UMKM yang disimpan untuk meminta izin hanya dapat dibaca petugas yang sedang
menangani tugas tersebut. Pembacaannya dicatat dalam jejak kerja tanpa nomor mentah.
Pembacaan ini tidak memberi izin membagikan nomor UMKM pada tahap A.

### Permintaan nomor perusahaan (tahap B)

Tahap B, permintaan nomor oleh perusahaan. Perusahaan yang meminta nomor UMKM wajib masuk dengan akun pribadi
dan mengisi nama perusahaan dan jabatan. Nama, email, dan HP diambil dari profil akun. Nomor UMKM hanya dibuka
bila pemiliknya sudah memberi izin dan petugas menyetujui permintaan. Nomor hanya tampil di akun pemohon itu,
tidak dikirim lewat WhatsApp, email, atau notifikasi. Pemilik UMKM dapat mencabut izin kapan saja dengan
menghubungi petugas UMKM, lewat formulir di LMH, atau dari halaman Usaha saya. Sesudah dicabut, nomor tidak lagi tampil di akun perusahaan, tetapi perusahaan yang sudah mencatatnya mungkin masih
menyimpannya. Petugas memakai WhatsApp pribadinya untuk menanyakan izin kepada UMKM dan memberi tahu pemohon.
Riwayat chat di ponsel petugas berada di luar sistem LMH. Nama perusahaan dan jabatan disimpan selama akun Anda
ada. Catatan permintaan dan Kebutuhan disimpan sampai 730 hari sesudah ditutup, sesudah izin dicabut, atau sesudah
akun dihapus. Sesudah itu teks Kebutuhan, kontak yang dicatat petugas, serta nama dan jabatan perusahaan yang tidak
terhubung ke akun dihapus.

Tahap C, pemilik usaha. Pemilik usaha yang mendaftarkan atau mengklaim profil memakai akun pribadi. Pendaftar
profil baru dapat memperbaiki profil dan fotonya selama pemeriksaan. Pengklaim profil yang sudah ada mendapat hak
mengubah sesudah petugas memastikan penanggung jawab usaha. Untuk memastikan penanggung jawab usaha, petugas
pemeriksa melihat nama, HP, dan email akun serta alasan klaim, dan dapat menghubungi Anda. Pemilik melihat nama
perusahaan penerima nomor dan tanggalnya, tanpa data pribadi pemohon. Perubahan profil diperiksa petugas sebelum tampil.

### Statistik opsional

Statistik katalog meliputi tampilan profil, jumlah pencarian tanpa hasil tanpa
menyimpan kata pencarian, klik membuka formulir, dan tanda suka. Pencatatan opsional
berjalan ketika sakelarnya aktif, dengan pemberitahuan. Pencatatan ini tidak memakai cookie iklan.
Untuk pengunjung yang belum login, LMH memakai cookie statistik acak yang berlaku 24 jam agar kunjungan
yang sama tidak terhitung dua kali. Bila Anda login, penanda harian dibuat dari ID akun dengan kunci rahasia.
Penanda ini tidak menampilkan ID akun, tetapi LMH masih dapat mengaitkannya dengan akun selama 7 hari.
Penanda harian kami simpan 7 hari, angka harian 95 hari, ringkasan pencarian tanpa hasil 24 bulan,
dan jumlah total selama profil ada. Tanda suka dan tanggal pertama Anda menyukai tersimpan sampai akun dihapus.
Membatalkan suka menonaktifkan tanda itu dan mengeluarkannya dari jumlah suka.
Sakelar tetap mati sampai teks kebijakan diterbitkan. Statistik dan tanda suka mengikuti
gelombang implementasinya, bukan dinyatakan sudah aktif oleh pembaruan naskah ini.

## Referensi

- UU No. 27/2022 tentang Pelindungan Data Pribadi
- Baseline migration `202607140003_feature_schema.sql` (skema audit_log, consent_log)
  dan `202607140004_security_and_automation.sql` (triggers, anonymization);
  perbaruan governance di `202607200001_p0_security_governance.sql` (trigger
  `update_role` petugas, retensi `chat_ai_log`)
- Dashboard DPO: `/admin/data-governance`
- Kebijakan terkait: `docs/KEBIJAKAN_AKUN_MITRA.md` (accountability akun mitra)

## Retensi lampiran live chat

Foto yang dilampirkan di live chat disimpan di Cloudflare R2 (bucket privat, area `chat-lampiran`) dan dihapus otomatis **90 hari** setelah pesan dikirim (`POST /api/chat/lampiran/bersihkan`, dipanggil cron dengan `CRON_SECRET`); teks pesan tetap. Hanya pemilik sesi dan staf dalam lingkup yang dapat membaca (404 seragam bagi pihak lain). Foto absensi petugas disimpan di area `absensi-foto` (hanya admin/front office).

### Pembaruan 2026-11-16 (ADR 0004, migrasi `202611160001`, diterapkan ke produksi, terverifikasi baca-saja 2026-11-20)

Front Office kembali membaca SEMUA data antrean dan "Lihat Data" semua Layanan (baca-saja), termasuk kontak pengunjung. Pengendali: setiap "Lihat Data" lintas-pembuat dan setiap ekspor (rekap semua Layanan, Buku Tamu) wajib tercatat di `audit_log` dan gagal-tertutup bila pencatatan gagal; baca langsung tabel sensitif oleh FO tetap mengikuti aturan basis. Petugas Layanan hanya melihat dan merekap Layanannya sendiri, kecuali Buku Tamu kantor: sejak 2026-12-03 (keputusan pemilik, migrasi `202612030001`) semua staf termasuk Petugas Layanan dapat melihat seluruh Buku Tamu beserta nomor HP tamu, tanpa bisa mencatat atau mengunduh. Pengecualian disengaja: koreksi data layanan terkunci (`koreksi_pelayanan`) tetap bisa dilakukan FO dan admin.
