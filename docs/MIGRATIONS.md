# Database Migrations

> **Status penerapan:** tanda "BELUM DITERAPKAN" di tabel dan teks lama di bawah adalah riwayat saat ditulis. Status sebenarnya di produksi (diperiksa baca-saja 2026-11-13) ada di bagian "Status penerapan terverifikasi (2026-11-13)" di akhir berkas.

## 202612030001: Buku Tamu dibaca semua staf (DITERAPKAN 2026-12-14)

`202612030001_buku_tamu_baca_semua_staf.sql` memperluas policy `buku_tamu_staff_select` ke `petugas` (tetap `sesi_valid()`), keputusan pemilik 2026-12-03: Buku Tamu tampil seperti buku dan bisa dilihat semua staf. Menulis tetap Admin + Front Office; tanpa kolom baru dan tanpa mengubah data. Prasyarat `202611160003_buku_tamu_ekspor`. **DITERAPKAN ke produksi 2026-12-14** (host `aws-1-ap-southeast-1.pooler.supabase.com`, `scripts/terapkan-migrasi-berurutan.mjs`, satu transaksi, didahului dry-run bersih; staging belum ada, pemilik menyatakan melewati aturan staging D-37 untuk penerapan ini), sebelum PR #35 di-merge. Sebelum: `buku_tamu_staff_select` = `sesi_valid() AND peran_saya() IN ('admin','front_office')`; sesudah (diperiksa baca-saja lewat `pg_policies`): `... IN ('admin','front_office','petugas')`. Rollback = buat ulang policy dengan daftar peran sebelumnya. Rancangan: [docs/superpowers/specs/2026-12-03-buku-tamu-seperti-buku-design.md](superpowers/specs/2026-12-03-buku-tamu-seperti-buku-design.md).

## Investment Gallery (IPRO PTSP): urutan terapan dan prasyarat

**Migrasi `202611190001` sampai `0005` DITERAPKAN ke produksi pada 2026-11-20** (host `aws-1-ap-southeast-1.pooler.supabase.com`, satu transaksi per berkas, didahului dry-run bersih; staging belum ada, pemilik menyatakan melewati aturan staging D-37 untuk penerapan ini). Prasyarat `202611160001` sampai `0004` sudah ada di produksi (diperiksa baca-saja sebelum penerapan: `staf_modul()`, `layanan.modul`, `pendataan_khusus_draf`, `buku_tamu_catat_keluar`, `fo_antrean_daftar`). Verifikasi pasca-penerapan baca-saja: semua objek penanda ada, `investasi_lead` 0 baris, job `investasi_retensi_harian` terdaftar. Belum teruji nyata: kontensi PostgreSQL, CopyObject/ETag R2, render PDF besar. Ringkasan fitur: [docs/fase/investasi-ipro.md](fase/investasi-ipro.md).

Urutan terapan (satu berkas per transaksi, hanya sesudah host dan daftar berkas ditampilkan dan pemilik setuju; skrip penerapan menyentuh DB produksi):

| Urutan | Berkas | Bergantung pada | Isi singkat | Status |
|---|---|---|---|---|
| 0 | `202611160001_lingkup_layanan_staf.sql` | baseline | `layanan.modul`, `staf_modul()` | **SUDAH ADA DI PRODUKSI** (terverifikasi baca-saja 2026-11-20) |
| 1 | `202611190001_ipro_inti.sql` | `202611160001` | `ipro_proyek`, `ipro_gambar`, `boleh_kelola_investasi()`, RLS | **DITERAPKAN 2026-11-20** |
| 2 | `202611190002_investasi_kotak_masuk.sql` | `0001` | `investasi_lead` diperluas, RPC kirim dan ubah status, retensi + cron | **DITERAPKAN 2026-11-20** |
| 3 | `202611190003_investasi_dokumen_proses.sql` | `0001`, `0002` | status `diproses`/`gagal`, `investment_pdf_claims` | **DITERAPKAN 2026-11-20** |
| 4 | `202611190004_nav_lencana_investasi.sql` | `0001`, `0002` | lencana `pesanInvestasi` | **DITERAPKAN 2026-11-20** |
| 5 | `202611190005_ipro_gambar_atomik.sql` | `0001`, `0002` | RPC gambar dan status atomik | **DITERAPKAN 2026-11-20** |

Terapkan `0005` bersama klien RPC dalam satu jendela rilis, karena penulisan gambar langsung dicabut. Rantai lengkap tercatat di `supabase/migrations/MANIFEST.json`. Bukti perilaku hanya lokal (PGlite `scripts/lokal-rantai/skenario-baru-ipro.mjs` dan `skenario-nav-lencana.mjs`, test kontrak `supabase/migrations/2026111900*.test.ts`); belum ada bukti terhadap PostgreSQL nyata dengan beberapa koneksi.

### Investment Gallery seragam (belum diterapkan)

`202611240001_investment_gallery_publik.sql` menambah RPC pertukaran urutan dokumen staf dan agregat angka hero publik.
RPC pertukaran menunggu paling lama 2 detik untuk setiap upaya memperoleh kunci. API memetakan galat kunci `55P03` ke `KONFLIK_VERSI`.
Prasyarat `202611190001` dan `202611190003`. Terapkan di staging sebelum produksi dan sebelum merilis pemanggil RPC.
Rollback DDL tersedia di [rollback Investment Gallery](rollback-investment-gallery-publik-202611240001.sql).

### Rincian 0001, 0002, 0005: IPRO inti, Kotak Masuk, gambar atomik (BELUM DITERAPKAN)

Prasyarat: `202611160001_lingkup_layanan_staf`; terapkan `202611190001` sebelum `202611190002`, masing-masing dalam satu transaksi. Bukti perilaku hanya lokal melalui `scripts/lokal-rantai/skenario-baru-ipro.mjs`; `0001` sampai `0005` sudah diterapkan ke produksi pada 2026-11-20 (lihat paragraf di atas); staging belum ada.

| Versi | Berkas | Isi | Status |
|---|---|---|---|
| 202611190001 | `202611190001_ipro_inti.sql` | IPRO PTSP/FOILA, gambar, audit/versi/slug tetap, RLS admin dan petugas modul investasi; sektor CHECK sembilan nilai; `nilai_investasi` dan `npv_nilai` memakai `mata_uang` IDR/USD, `nilai_teks` untuk label FOILA. | **DITERAPKAN 2026-11-20** |
| 202611190002 | `202611190002_investasi_kotak_masuk.sql` | Perluasan lead dokumen/IPRO, RPC idempoten dan consent atomik, tiga batas laju, notifikasi tanpa PII dan retensi terminal 365 hari; trigger updated_at dinonaktifkan hanya selama backfill dan langsung diaktifkan kembali. | **DITERAPKAN 2026-11-20** |
| 202611190005 | `202611190005_ipro_gambar_atomik.sql` | RPC tambah/ubah/hapus gambar dan status dengan lock baris proyek yang sama; batas PTSP 12/FOILA 1, gambar pertama otomatis utama, rollback reset/target atomik, validasi terbit dan versi di DB. | **DITERAPKAN 2026-11-20** |

Prasyarat `202611190005_ipro_gambar_atomik.sql`: `202611190001` dan `202611190002`; tidak bergantung pada `0003`/`0004`.
Terapkan paket atomik bersama klien RPC dalam satu jendela rilis karena penulisan gambar langsung dicabut.

RPC `ipro_tambah_gambar(uuid,jsonb)` dan `ipro_ubah_gambar(uuid,uuid,jsonb)` mengembalikan
kolom gambar publik; `ipro_hapus_gambar(uuid,uuid)` mengembalikan `{id,kunci,kunci_mini}`
untuk penghapusan objek R2 sesudah commit (kegagalan hapus dicatat dan respons tetap sukses); `ipro_ubah_status(uuid,text,integer)` mengembalikan
kolom admin proyek tanpa UUID audit. Semuanya hanya untuk admin/petugas modul investasi melalui
`boleh_kelola_investasi()`, `SECURITY DEFINER`, `SET search_path`, dan EXECUTE terbatas.
Biaya operasi dibatasi satu proyek, hitung paling banyak 12 gambar melalui indeks `proyek_id`;
mutasi urutan/utama memakai RPC ubah gambar. Trigger memvalidasi proyek terbit juga untuk
INSERT/UPDATE proyek langsung; klien tidak bisa melewati lock lewat penulisan gambar tabel.
Daftar gambar pengelola mengambil maksimum 13 baris agar satu anomali di atas batas terlihat.
Saat unggah mendapat galat SQL yang memastikan rollback, objek hasil dibersihkan; jika jaringan
putus dan status commit tidak pasti, kunci dicatat untuk rekonsiliasi tanpa menghapus objek
yang mungkin sudah dirujuk DB.

Pemeta HTTP tunggal ada di `src/lib/investasi/http.ts`: kode domain yang dikenal didahulukan;
23505/23503 menjadi `KONFLIK_STATUS` (409), karena pelanggaran unik/FK tidak selalu berasal dari
kunci idempotensi; `KONFLIK_OPERASI` hanya untuk galat domain eksplisit. 40001/55P03 menjadi
`KONFLIK_VERSI` (409), PGRST301/302 dan 28000 menjadi 401, 42501 atau akses false menjadi 403,
23514/22023/22P02/22003 menjadi 400, `SYARAT_TERBIT` eksplisit menjadi 409, sedangkan galat
RPC akses XX000 dan jaringan menjadi 500 dengan akses tetap tertutup. Pesan konflik mengikuti
kode domain; pesan database tidak pernah diteruskan, dan DETAIL syarat terbit dibatasi nama
field publik. Versi consent untuk tujuan `investasi_minat` adalah 1.1 pada kedua kanal, dari
satu konstanta; tujuan consent lainnya tidak diubah.

Bukti PGlite mencakup unggahan serentak slot terakhir, dua unggahan pertama FOILA `utama:false`,
publish/hapus dalam kedua urutan, dan kegagalan trigger UPDATE target sesudah reset utama.
PGlite menserialkan query pada satu koneksi: pengujian ini membuktikan transaksi dan kedua
urutan, sedangkan kontensi lock antarsesi PostgreSQL nyata masih harus diverifikasi di staging.
Tidak ada migrasi paket ini yang sudah diterapkan ke staging atau produksi.

Rollback operasional yang mempertahankan data: `docs/rollback-ipro-gambar-atomik-202611190005.sql`
(menutup RPC tanpa membuka lagi mutasi rentan), lalu `docs/rollback-investasi-kotak-masuk-202611190002.sql`,
kemudian `docs/rollback-ipro-inti-202611190001.sql`; paket lanjutan harus dinonaktifkan lebih dahulu.

Hak baca `ipro_proyek` dan `ipro_gambar` untuk `anon`/`authenticated` diberikan per kolom,
tanpa UUID staf `dibuat_oleh`/`diubah_oleh`; `select=*` sengaja ditolak. Lapisan data, termasuk
`RETURNING` penulisan staf, wajib memilih kolom publik secara eksplisit; trigger audit dan FK
tetap berjalan, dan riwayat pengubah tersedia melalui `audit_log`. Rollback inti mencabut hak
tingkat tabel sekaligus hak baca per kolom.

RPC kirim memvalidasi sesi dan input, menghitung sidik dari isian yang dinormalisasi, kemudian
mengunci dan mencari operasi lama sebelum memeriksa konteks publik. Retry identik tetap
mengembalikan id lama ketika IPRO sudah diarsipkan atau dokumen dinonaktifkan, tanpa menambah
lead, consent, notifikasi atau kuota laju; hanya operasi baru memerlukan konteks yang masih aktif.
Alamat email kiriman baru dibatasi ke alamat biasa: lokal memakai huruf/angka dan `._+-`,
domain memakai huruf/angka, titik dan tanda hubung, serta TLD huruf minimal dua karakter.
Karakter parameter URI (termasuk `%`, `?`, `&`, `#`), spasi, pemisah penerima dan kutip ditolak;
validasi hanya di fungsi RPC, tanpa CHECK baru pada kolom email yang dapat menolak data lama.

### Rincian 0003 dan 0004: dokumen per batch dan lencana (BELUM DITERAPKAN)

Migrasi baru `202611190003_investasi_dokumen_proses.sql` menambah status diproses/gagal,
kemajuan halaman, galat maksimal 500 karakter, dan policy pengelola modul; policy admin
serta pembacaan publik status aktif dipertahankan. Tabel `investment_pdf_claims` menyimpan
kunci yang sudah dikonsumsi sebagai tombstone permanen: PK mencegah pendaftaran bersamaan
dan pemakaian ulang sesudah penghapusan dokumen. RLS mengikat UID dari sesi dengan folder raw,
dan authenticated hanya mendapat SELECT/INSERT kolom kunci, tanpa UPDATE/DELETE.
`202611190004_nav_lencana_investasi.sql`
mempertahankan seluruh badan lencana terbaru (`202611110002`; tidak ditimpa migrasi lingkup)
dan menambah pesanInvestasi bagi pengelola investasi dengan SECURITY INVOKER.
Keduanya bergantung pada `202611190001`/`0002`; urutan rantai lengkap 0001–0005 ada di manifest,
tetapi semuanya belum diterapkan ke staging maupun produksi.

Render PDF memakai delapan halaman per panggilan (`maxDuration = 60`), kemajuan ditulis per
halaman, PNG mempunyai prefix unik per batch, dan klaim compare-and-set pada diproses_pada
mencegah dua tab bekerja bersamaan. Lease ditinggalkan bila fungsi terputus; retry diizinkan
setelah 65 detik (melewati batas fungsi 60 detik), atau segera setelah galat yang tertangani.
Batch melepaskan lease setelah selesai; kegagalan menyimpan kemajuan tidak menghapus halaman
terdahulu. Batas waktu lunak 45 detik menghentikan batch sebelum memulai halaman berikutnya;
halaman tunggal yang terlalu lambat masih bergantung pada batas platform dan bisa dicoba ulang.

Presign PDF menerima `{ area: 'investment-docs', mime, ukuran }` tanpa path; server membuat
`raw/<uid-sesi>/<uuid>.pdf`. Path eksplisit ditolak 400, kunci pengguna lain ditolak 403 pada
konfirmasi/pendaftaran, konsumsi ulang ditolak 409. Pendaftaran mengonsumsi kunci secara atomik,
menyalin lewat CopyObject dengan `CopySourceIfMatch` ke `src/<docId>.pdf`, lalu memvalidasi
SALINAN itu (%PDF-, tidak terenkripsi, maksimum 50 MiB/50 halaman). Seluruh batch memakai
salinan final; PUT klien yang dipakai ulang pada raw tidak mengubah sumber render. PDF.js memakai
canvasFactory milik dokumen agar canvas dan Path2D memakai backend native yang sama.

Kegagalan parser/INSERT membersihkan raw dan salinan final; sukses membersihkan raw. Gagal-hapus
dicatat sebagai `investment_docs.cleanup_gagal` bersama docId tanpa mengganti galat utama.
Fungsi server `bersihkanRawLama(cursor?)` di `src/app/api/investment-docs/_logika/unggahan.ts`
menyapu raw sah yang lebih tua dari 24 jam, maksimal satu listing 1000 objek per panggilan,
dan mengembalikan cursor berikutnya. Fungsi ini untuk rekonsiliasi manual yang diotorisasi,
belum dijadwalkan atau dijalankan pada layanan eksternal; tombstone tidak ikut dibuang.
Salinan final yang gagal dibersihkan dapat ditelusuri melalui docId pada log untuk rekonsiliasi.
Hash manifest 0003 diregenerasi melalui skrip setelah mengeluarkan hanya entri 0003 yang belum
di-commit; pengecualian ini diizinkan pemilik karena 0003 belum diterapkan ke DB mana pun.

PNG yang PUT-nya gagal atau checkpoint-nya gagal langsung dibersihkan; prefix per batch
mencegah cleanup worker kedaluwarsa menghapus hasil worker baru. DELETE menolak lease aktif
(kurang dari 65 detik) dengan 409. Lease basi dari fungsi yang mati karena timeout tidak mengunci
dokumen: DELETE memakai CAS pada nilai lease basi itu (atau `diproses_pada IS NULL` bila tanpa
lease), sehingga render yang mengklaim ulang sesudah SELECT tetap menang dan DELETE gagal tertutup.
Path dari baris DB tidak dipercaya mentah: render hanya membaca `src/<docId>.pdf`, dan DELETE hanya
menghapus `src/<docId>.pdf`, `_raw/<docId>.pdf`, `pages/<docId>/...` (path lama di luar awalan itu
tetap), tidak pernah `raw/` atau objek dokumen lain.
Setelah DB terhapus, pembersihan mencakup kunci final, daftar halaman tersimpan, dan listing
SELURUH `pages/<docId>/` secara berhalaman, termasuk PNG yang belum sempat masuk checkpoint.
Galat storage sesudah DELETE tetap dicatat agar prefix dapat disapu ulang. Page-image memeriksa
status DB sebelum cache, sehingga nonaktif/hapus segera ditolak meskipun PNG masih tercache.

Rollback: pulihkan fungsi lewat `rollback-nav-lencana-investasi-202611190004.sql`, lalu
`rollback-investasi-dokumen-proses-202611190003.sql` hanya setelah pemilik menangani dokumen
status diproses/gagal (constraint sengaja menolak kehilangan status). Jalankan rollback dalam
transaksi; keduanya belum dijalankan terhadap database eksternal. Bukti PGlite hanya memakai
data sintetis; PDF besar nyata dan kontensi beberapa koneksi PostgreSQL perlu validasi staging.

## Baseline Fresh-Only

Direktori `supabase/migrations/` berisi lima migrasi final-state untuk proyek yang belum pernah dideploy:

1. `202607140001_extensions_and_preflight.sql`: ekstensi dan pemeriksaan prasyarat.
2. `202607140002_core_schema.sql`: layanan, akun individual, pengunjung, konten, absensi, dan visit spine.
3. `202607140003_feature_schema.sql`: chat, FAQ/AI, UMKM, investasi, rate limit, audit/consent, SKM, dan notifikasi.
4. `202607140004_security_and_automation.sql`: helper, RLS, storage, dan trigger.
5. `202607140005_views_and_jobs.sql`: public projections, estimasi antrean, dan jadwal `pg_cron`.

Baseline ini menggantikan histori pengembangan `001` sampai `038`. Baseline hanya boleh diterapkan ke database kosong. Git history adalah arsip histori SQL; jangan menyalin migrasi lama kembali ke direktori aktif.

## Apply Dengan CLI

Dengan Supabase CLI `2.107.0`, terapkan seluruh baseline dan production seed ke proyek fresh yang sudah ditautkan dengan satu perintah:

```bash
supabase db push --include-all --include-seed
```

Untuk reset database lokal dan menerapkan migrasi beserta `supabase/seed.sql`:

```bash
supabase db reset
```

Flag `--include-all` dan `--include-seed` diverifikasi melalui `supabase db push --help`. Jangan menempel SQL secara manual di Dashboard atau SQL Editor. CLI menjaga urutan, pencatatan versi, dan hasil yang dapat direproduksi.

> Bagian ini hanya untuk proyek KOSONG. Untuk database produksi yang sekarang berjalan JANGAN menjalankan `supabase db push`: ledger produksi belum lengkap, lihat bagian "Ledger migrasi produksi" di bawah.

## Seed Policy

`supabase/seed.sql` hanya berisi sembilan layanan final dan konfigurasi/konten awal yang aman untuk produksi. File ini tidak membuat akun Auth, kredensial, nomor WhatsApp palsu, maupun data demo.

`supabase/seed-demo.sql` bersifat eksplisit untuk development/staging. Jangan jalankan file tersebut di produksi dan jangan pindahkan isinya ke migrasi atau production seed.

## Setelah Deploy Pertama

Setelah baseline pertama kali diterapkan ke environment mana pun, kelima file baseline bersifat immutable. Semua perubahan schema berikutnya wajib dibuat sebagai forward migration baru dengan timestamp lebih besar. Jangan mengedit, mengganti nama, menghapus, atau squash baseline yang sudah diterapkan.

## Gate 1B (pre-deploy baseline hardening)

Sebelum deploy pertama, baseline diedit in-place (bukan forward migration ke-6) untuk:

- `consent_log_insert_own` ownership binding (`subjek_ref = auth.uid()` atau pengunjung milik user).
- `audit_change()` hanya menyimpan metadata allowlist (id/status/role/timestamps/actor), bukan full row JSON.
- `notifikasi`: kolom `claim_token`, `claimed_at`, `available_at`, `idempotency_key`, status `processing`, partial unique index, plus RPC `claim_notifikasi` / `complete_notifikasi` (EXECUTE hanya `service_role`).

## Forward Migrations

Setelah baseline, perubahan schema dicat sebagai forward migration:

6. `202607200001_p0_security_governance.sql`: hardening P0 — policy `visit_insert_walk_in` mengikat `pengunjung_id` ke pemilik akun, trigger guard kolom staf `chat_sesi`, policy insert `listing_umkm` dibatasi `draft`/`pending_review` untuk petugas, audit eskalasi role petugas, anti-backdate `absensi_petugas` via trigger (plus status `ditolak`), dead-letter notifikasi `retry_count >= 5`, retensi `chat_ai_log` 90 hari via pg_cron 03:30, RPC publik `get_queue_position(p_qr_token uuid)`, dan trigger notifikasi baru (balasan chat petugas, status inquiry UMKM, konfirmasi reservasi).
7. `202607210001_walkin_kontak_dan_layanan_perizinan.sql`: kolom `visit.kontak_hp` (opsional, diisi petugas saat registrasi walk-in) dan baris layanan baru `Layanan Perizinan DPMPTSP Provinsi Lampung` (tipe `konsultatif`, idempotent via `ON CONFLICT (nama) DO NOTHING`).
8. `202607240001_pengunjung_no_hp.sql`: kolom `pengunjung.no_hp` (opsional) untuk verifikasi kontak di profile gate.

## Menerapkan forward migration ke database yang SUDAH berjalan: mode ATOMIK

`scripts/apply-migration.mjs` punya dua mode:

| Mode | Perintah | Perilaku |
|---|---|---|
| **Atomik (wajib untuk perubahan RBAC/keamanan)** | `node scripts/apply-migration.mjs <file.sql> --atomic` | Satu koneksi `DIRECT_URL`, satu transaksi `BEGIN ... COMMIT`. Galat apa pun -> `ROLLBACK` + exit non-zero. `lock_timeout` 5s, `statement_timeout` 120s. Meminta konfirmasi `TERAPKAN`; tanpa terminal wajib `--yes` eksplisit. |
| Dry-run | `... --atomic --dry-run` | Menjalankan seluruh file lalu `ROLLBACK` (tidak mengubah apa pun, tanpa prompt). |
| Lama (per-statement) | `node scripts/apply-migration.mjs <file.sql>` | Memecah file dan menjalankan satu per satu lewat RPC `exec_sql`. **Tidak atomik**: galat di tengah meninggalkan setengah-terapan. Hindari untuk migrasi yang mengubah policy/fungsi. |

Aturan berkas migrasi untuk mode atomik: tidak boleh memuat `BEGIN`/`COMMIT`/`END`/`ROLLBACK`/`SAVEPOINT`/`RELEASE` tingkat atas
(skrip menolak; deteksi di `scripts/lib/sql-txn.mjs`, diuji di `supabase/migrations/rbac_tahap0_keamanan.test.ts`). Urutkan pernyataan
sehingga perubahan yang bisa memutus alur pengguna (mis. policy `visit`/`kunjungan`) berada PALING AKHIR.

Runbook lengkap RBAC Tahap 0: `docs/RUNBOOK_RBAC_TAHAP0.md`. Tes perilaku (transaksi + ROLLBACK): `npm run test:rls:tahap0`.
Skrip ini menyentuh DB produksi (terapan nyata butuh izin CEO).

## Layanan dinamis Fase 1 (202610270001, 202610270002) — SUDAH DITERAPKAN (terverifikasi 2026-11-13)

| Versi | Berkas | Isi | Status |
|---|---|---|---|
| 202610270001 | `202610270001_instansi_layanan_konten.sql` | Tabel `instansi` dan `layanan_tautan`; kolom baru `layanan.instansi_id`, `slug`, `deskripsi`, `urutan`, `konten_sumber_url`, `konten_diperbarui_at`, `diarsipkan_at`; `v_layanan_publik` diperluas; trigger tebakan `form_pendataan` dari nama layanan dihapus. Satu-satunya UPDATE: mengisi `layanan.slug`. | **DITULIS, BELUM DITERAPKAN** |
| 202610270002 | `202610270002_jadwal_tunggal_layanan.sql` | Satu sumber jadwal (`jadwal_standby` + `hari_libur`): `is_layanan_buka_jadwal` menolak layanan terarsip dan `hari_libur`; fungsi baru `layanan_sudah_tutup_untuk`; trigger jadwal default (Senin–Jumat 08:00–15:30) untuk layanan baru; penjaga jam tutup `jadwal_standby` ≤ 16:00; `fo_eskalasi`/`admin_alihkan` memakai jam tutup per layanan; `reservasi_buat` (akhir pekan hanya `bertemu_seseorang`, plus `hari_libur`); `v_antrian_loket` hanya layanan `punya_antrean`. | **DITULIS, BELUM DITERAPKAN** |

Tidak ada `DELETE`/`TRUNCATE`/`DROP TABLE`/`DROP COLUMN`; tabel lama `layanan_jadwal`, `layanan_libur`, `jadwal_harian_beku`, `layanan_hari` dibiarkan (aplikasi tidak lagi memakai `layanan_jadwal`/`layanan_libur`). Belum ada berkas SQL rollback (migrasi aditif; fungsi lama dapat dipulihkan dari berkas migrasi sebelumnya bila perlu).

**Urutan terap (hanya pemilik/CEO, atomik):** `202610270001` lebih dulu, lalu `202610270002`.

```
node scripts/apply-migration.mjs supabase/migrations/202610270001_instansi_layanan_konten.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610270001_instansi_layanan_konten.sql --atomic
node scripts/apply-migration.mjs supabase/migrations/202610270002_jadwal_tunggal_layanan.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610270002_jadwal_tunggal_layanan.sql --atomic
```

**Urutan deploy:** terapkan kedua migrasi SEBELUM (atau bersamaan dengan) men-deploy branch `feat/fase-1-fondasi-layanan`. Sebelum diterapkan, bagian berikut tidak berfungsi atau berbeda dari yang dimaksud (bot chat sendiri aman: select layanan fallback ke kolom lama):

- **Sebelum 0001:** halaman admin Kelola Layanan galat (GET memilih kolom baru); API Instansi (`/api/admin/instansi`) tidak bisa dipakai (tabel `instansi` belum ada); toggle hidup/mati bot (di halaman Kelola Layanan) tidak bisa dipakai karena halaman itu sendiri tidak termuat; profil layanan bot (deskripsi, instansi, website terkait) kosong karena select profil jatuh ke fallback.
- **Sebelum 0002:** perilaku halaman Jadwal (`/admin/settings/jadwal`) hanya tersimpan di tabel; yang ditegakkan DB belum berubah: hari libur nasional belum menutup antrean/reservasi (`is_layanan_buka_jadwal` belum membaca `hari_libur`), jam tutup per layanan belum dipakai gerbang eskalasi/alih (masih batas global), dan layanan baru belum mendapat jadwal default Senin-Jumat 08:00-15:30.

**Daftar periksa sebelum terap (hanya baca, oleh pemilik; tidak mengubah data):**

1. Jumlah `layanan` dengan `aktif = false`: `SELECT count(*) FROM public.layanan WHERE aktif = false;`. Setelah deploy, halaman Kelola Layanan menampilkan SEMUA baris `aktif = false` di bagian "Diarsipkan" (termasuk data lama tanpa tanggal arsip), dan gerbang jadwal menolak layanan itu. Pastikan daftarnya memang layanan yang ingin ditutup.
2. Baris `jadwal_pengecualian` bertanggal ke depan: `SELECT layanan_id, tanggal, jenis, jam_mulai, jam_selesai, alasan FROM public.jadwal_pengecualian WHERE tanggal >= (now() AT TIME ZONE 'Asia/Jakarta')::date ORDER BY tanggal;`. Baris ini tetap menutup/mengubah hari di gerbang DB, tetapi tidak ada layar admin yang menampilkannya; catat dan putuskan perlu dipertahankan atau tidak (jangan dihapus dari skrip migrasi).

**Catatan setelah terap:**

- **Briefing Front Office (batas tiket eskalasi/alih):** setelah `202610270002`, `fo_eskalasi`/`admin_alihkan` memakai `jam_selesai` jadwal tiap layanan, bukan lagi batas global 16:00. Baris jadwal hasil backfill/default berjam tutup paling lambat 15:30, jadi batas efektif eskalasi dan alih tiket turun dari 16:00 menjadi sekitar 15:30 (menurut jadwal masing-masing layanan). Pendaftaran walk-in oleh FO (`fo_mulai_kunjungan`) tetap berjalan sampai 16:00. Akibatnya, antara jam tutup layanan dan 16:00 FO masih bisa mendaftarkan tamu tetapi tidak bisa meneruskannya ke layanan: beri tahu staf FO sebelum cutover.

- `scripts/test-fo-eskalasi.mjs` (fixture A/B/C) dan `scripts/test-perbaikan-review.mjs` (fixture A/O/P/C) rusak setelah `202610270002`. Trigger jadwal default mengisi `jadwal_standby` hari 1-5 (08:00-15:30, aktif) SETELAH INSERT pada `layanan` (`ON CONFLICT DO NOTHING`). Skrip lalu menjalankan `INSERT INTO jadwal_standby (layanan_id, hari, aktif)` biasa untuk hari 1-7 pada fixture berjadwal, yang bentrok dengan `UNIQUE (layanan_id, hari)` (`202607290010_jadwal_standby.sql`): hari 1-5 ditolak duplicate key (23505; hasil `pgq` pada loop fixture tidak diperiksa, jadi kegagalannya diam-diam dan baris tetap berjam default, bukan nilai yang dimaksud fixture). Fixture C, yang dimaksudkan TANPA jadwal, kini justru punya jadwal Senin-Jumat sehingga ekspektasi `LAYANAN_TIDAK_BUKA` gagal pada hari kerja. Perbaikan fixture (sebelum verifikasi pasca-terap): ganti INSERT jadwal dengan upsert (`ON CONFLICT (layanan_id, hari) DO UPDATE SET aktif = true, ...`) dan, untuk fixture C, nonaktifkan atau hapus baris jadwal default secara eksplisit setelah INSERT layanan. Skrip menyentuh produksi; tidak diubah/dijalankan di branch ini.
- Migrasi `202610260001` ada di branch lain (`claude/busy-poitras-cb912c`). Bila kedua branch di-merge, `supabase/migrations/MANIFEST.json` perlu digabung (entri dari kedua branch dipertahankan).
- Setelah diterapkan, ledger produksi tertinggal lagi (`apply-migration` tidak menulis ledger): ulangi verifikasi ledger.

## Homepage etalase Fase 2 (202610280001) — SUDAH DITERAPKAN (terverifikasi 2026-11-13)

| Versi | Berkas | Isi | Status |
|---|---|---|---|
| 202610280001 | `202610280001_homepage_etalase.sql` | Kolom baru `layanan.tampil_di_homepage` (default true); `v_layanan_publik` memuatnya (kolom di akhir); tabel `homepage_blok` (aktif/urutan/teks per jenis blok, baca publik, tulis Admin `TO authenticated`, audit) berikut 7 baris awal insert-if-missing (teks hero/layanan/ajakan/footer disalin dari `landing_content`, baris lama tidak diubah); fungsi publik `layanan_status_hari_ini()` (status buka/tutup SAAT INI, hari + jam WIB, lewat `is_layanan_buka_jadwal` + jadwal mingguan; sesudah jam tutup hasilnya tutup); `audit_perubahan()` diganti dengan salinan utuh yang hanya menambah `jenis` pada COALESCE `entitas_id` (agar audit `homepage_blok` tidak berisi `entitas_id` NULL; tabel lain tidak terpengaruh). | **DITULIS, BELUM DITERAPKAN** |

Tidak ada `DELETE`/`TRUNCATE`/`DROP`/`UPDATE`. Spesifikasi: bagian 5 rancangan layanan dinamis; rencana `docs/superpowers/plans/2026-10-28-fase-2-homepage-etalase.md`.

**Urutan terap (hanya pemilik/CEO, atomik):** `202610270001`, `202610270002`, lalu `202610280001` (migrasi ini membaca kolom/tabel Fase 1: `slug`, `instansi`, `layanan_tautan`).

```
node scripts/apply-migration.mjs supabase/migrations/202610280001_homepage_etalase.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610280001_homepage_etalase.sql --atomic
```

**Perilaku bila belum diterapkan (homepage tidak boleh 500):** pemuat `src/lib/homepage/data.ts` turun ke bawaan. Tanpa 0001 Fase 2: blok memakai bawaan kode (semua menyala, papan kinerja mati), kartu dimuat tanpa saklar homepage (semua layanan publik tampil), status buka/tutup dan jadwal popup **dihilangkan** (bukan ditebak), halaman admin `/admin/settings/landing` memberi pesan migrasi dan tombol simpan nonaktif (hanya untuk galat tabel hilang 42P01/PGRST205; galat baca lain tampil sebagai galat + Coba lagi), GET/POST/PATCH `/api/admin/layanan` mengulang tanpa kolom `tampil_di_homepage` (PATCH yang HANYA mengubah saklar itu dijawab 409 MIGRASI_BELUM_DITERAPKAN). Halaman `/` menunggu tiap pemuat paling lama 6 detik lalu memakai bawaan. Tanpa migrasi Fase 1: kartu dimuat dari kolom lama dan slug diturunkan dari nama (jalur darurat).

**Catatan setelah terap:** judul bagian layanan memakai `{jumlah}` (hitungan dari data); judul lama "10 Layanan..." di `landing_content` tidak disalin. Blok mati tidak tampil sama sekali; tautan Kebijakan Privasi tetap tampil di luar blok footer.

**LANGKAH ADMIN WAJIB setelah terap: isi Deskripsi tiap layanan.** Deskripsi lama kartu (baris `landing_content` bertipe `service`) SENGAJA tidak disalin otomatis (pencocokan nama ke layanan bersifat kabur dan melanggar prinsip B1). Setelah migrasi dan deploy, buka `/admin/layanan`, ubah tiap layanan, dan isi kolom Deskripsi (juga Instansi dan website terkait); tanpa itu kartu dan popup tampil tanpa deskripsi. Bantuan baca-saja (pemilik, tidak mengubah data) untuk menyalin teks lama:

```sql
-- 1) Teks lama kartu layanan (landing_content, tipe service), per urutan
SELECT item_order,
       max(item_value) FILTER (WHERE item_key = 'title')       AS judul_lama,
       max(item_value) FILTER (WHERE item_key = 'description') AS deskripsi_lama
FROM public.landing_content
WHERE section = 'service'
GROUP BY item_order
ORDER BY item_order;

-- 2) Layanan yang perlu diisi (deskripsi kosong ditandai)
SELECT nama, slug, (deskripsi IS NULL OR btrim(deskripsi) = '') AS deskripsi_kosong
FROM public.layanan
WHERE aktif = true
ORDER BY urutan, nama;
```

Jalankan keduanya lalu cocokkan judul lama dengan nama layanan secara manual.

## Fase 3 layanan dinamis: Koordinator, akses data per orang, rekap terpadu (202610290001, 202610290002) — SUDAH DITERAPKAN (terverifikasi 2026-11-13)

| Versi | Berkas | Isi | Status |
|---|---|---|---|
| 202610290001 | `202610290001_koordinator_akses_data.sql` | Kolom `petugas.koordinator` (default false) + pemicu `trg_petugas_cabut_koordinator` (penanda dicabut atomik saat role/layanan_id berubah); RPC `fo_status_qr` (kategori status QR tanpa PII untuk FO/Admin); helper `staf_lingkup`, `boleh_data_pelayanan`, `kunjungan_operasional`; **membalik 202610140013**: `boleh_penanganan`/`boleh_kunjungan` diganti isinya (lingkup data per orang/Koordinator + jendela operasional = hanya pekerjaan terbuka); policy baca `pelayanan_oss`/`pelayanan_perizinan` -> `boleh_baca_pendataan`; policy tulis draf -> `boleh_sunting_pendataan` (pemilik + pemegang lama yang diambil alih Koordinator); `rekap_harian_staff_read` dan arsip `visit_select_own` -> admin + Koordinator unit; tabel `ambil_alih_pendataan` (SELECT admin/pemegang lama/baru); RPC `koordinator_ambil_alih_tiket`, `koordinator_ambil_alih_fo`, `ambil_alih_tandai_dilihat` (audit_log + `queue_notifikasi`). | **DITULIS, BELUM DITERAPKAN** |
| 202610290002 | `202610290002_rekap_terpadu.sql` | Fungsi baca SECURITY DEFINER: dasar internal `rekap_pelayanan_inti` (satu definisi "dilayani"; lingkup ketat; tanpa GRANT ke klien), `lingkup_data_saya`, `rekap_data_pelayanan` (jsonb, halaman maks 1000 + keyset), `rekap_harian_terpadu`/`rekap_kinerja_petugas` (agregat SQL satu jsonb). Tanpa tabel/policy/data baru. | **DITULIS, BELUM DITERAPKAN** |

**Urutan terap (hanya pemilik, atomik, dry-run dulu):** `202610270001`, `202610270002`, `202610280001`, lalu `202610290001`, lalu `202610290002` (0001 menolak berjalan bila `instansi`/`homepage_blok` belum ada; 0002 menolak bila `staf_lingkup` belum ada).

```bash
node scripts/apply-migration.mjs supabase/migrations/202610290001_koordinator_akses_data.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610290001_koordinator_akses_data.sql --atomic
node scripts/apply-migration.mjs supabase/migrations/202610290002_rekap_terpadu.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610290002_rekap_terpadu.sql --atomic
```

**Deploy dan migrasi WAJIB dalam SATU jendela** (urutan: terapkan 0001 + 0002, lalu deploy klien; atau sebaliknya dengan jeda sesingkat mungkin). Di antara keduanya halaman Rekap kosong (409).

**Perilaku bila belum diterapkan (aplikasi tidak crash):** halaman Rekap menampilkan pemberitahuan "Rekap terpadu belum tersedia" (API `/api/admin/rekap/terpadu[/export]` menjawab 409 `MIGRASI_BELUM_DITERAPKAN`); Kelola Petugas tidak menampilkan tombol Koordinator (PATCH penanda = 409); Antrian/Penanganan FO membaca penanda = false (tanpa tombol ambil alih Koordinator); sunting draf Pendataan = pemilik saja (RPC `boleh_sunting_pendataan` belum ada); kartu pemberitahuan ambil alih tidak tampil. RLS lama (keterbukaan 202610140013) tetap berlaku sampai 0001 diterapkan.

**Daftar periksa pemilik:**
1. Sebelum terap: pastikan Fase 1/Fase 2 (`202610270001`, `202610270002`, `202610280001`) sudah diterapkan.
2. Setelah 0001: tandai Koordinator di `/admin/petugas` (tombol "Jadikan Koordinator" per akun FO/Petugas Layanan; penanda otomatis dicabut bila role/layanan akun diubah). Tanpa penanda, **semua** FO/petugas hanya melihat data yang ia tangani sendiri; selain itu hanya pekerjaan yang masih terbuka (antrean berjalan, reservasi hari ini). Beri tahu staf bahwa riwayat rekan kini tertutup (ADR 0003).
3. Uji baca-saja dengan akun FO biasa, FO Koordinator, Petugas biasa, Petugas Koordinator: buka `/admin/rekap` rentang 7 hari; angka harus sesuai lingkup. Kunjungan/dasbor/Antrian FO biasa: kunjungan rekan yang sudah ditutup (termasuk hari ini) tidak terbaca; arsip `visit` hanya admin/Koordinator (keputusan K1/K15 rencana Fase 3).
4. Uji ambil alih pada antrean nyata (tiket `dilayani` milik rekan di layanan yang sama), lalu periksa `audit_log` (`aksi = 'koordinator_ambil_alih'`) dan `ambil_alih_pendataan`.
5. Uji perilaku RLS (`npm run test:rls`) **belum** mencakup Fase 3: kebijakan baru hanya diuji statis (`supabase/migrations/koordinator_akses_data.test.ts`, `rekap_terpadu.test.ts`).

**Rollback (urutan terbalik, atomik, dry-run dulu):** `docs/rollback-rekap-terpadu-202610290002.sql` (menghapus fungsi rekap baru), lalu `docs/rollback-koordinator-akses-data-202610290001.sql` (memulihkan `boleh_penanganan` 0013 + penandanya, `boleh_kunjungan` 0009, policy Pendataan/rekap_harian/visit lama, mencabut hak RPC ambil alih; kolom `petugas.koordinator` dan tabel `ambil_alih_pendataan` dibiarkan, B1). Rollback 0012/0013 kini menolak selama penanda 0029 masih ada.

## Fase 4 layanan dinamis: Pendataan Khusus, selesai tiket/chat dengan pendataan (202610300001, 202610300002) — SUDAH DITERAPKAN (terverifikasi 2026-11-13)

| Versi | Berkas | Isi | Status |
|---|---|---|---|
| 202610300001 | `202610300001_pendataan_khusus.sql` | (batas 40 isian + urutan dijaga trigger di bawah kunci penasihat per Layanan; RPC `pendataan_khusus_urutkan` (urutan atomik) dan `pendataan_khusus_peta` (peta jawaban untuk rekap, SECURITY INVOKER = RLS berlaku); topik "Lainnya" hanya Layanan aktif.) Tabel `pendataan_khusus_field` (definisi isian per Layanan; 7 jenis; trigger DB: jenis terkunci dan tidak dapat dihapus bila pernah diisi, `layanan_id` tetap, ditolak untuk Layanan ber-formulir tetap, maks 40 isian, opsi 2-20 butir) dan `pendataan_khusus_jawaban` (per tahap penanganan; kunci `field_id` + salinan label/jenis; FK RESTRICT; klien hanya SELECT); helper `boleh_baca_khusus` (= `boleh_data_pelayanan` Fase 3); fungsi internal `pendataan_khusus_validasi`/`pendataan_khusus_simpan`; topik awal "Lainnya" untuk Layanan tanpa topik (backfill `INSERT` + trigger Layanan baru). | **DITULIS, BELUM DITERAPKAN** |
| 202610300002 | `202610300002_selesai_dengan_pendataan.sql` | RPC `layanan_selesai_khusus` (memanggil `layanan_selesai` apa adanya + simpan Khusus) dan `chat_selesai_khusus` (memanggil `chat_selesai` + lengkapi identitas kunjungan chat + simpan Khusus tahap Layanan); fungsi internal `pendataan_identitas_validasi`. Tidak mengganti `layanan_selesai`/`chat_selesai`. | **DITULIS, BELUM DITERAPKAN** |

**`202610300001` dan `202610300002` DITERAPKAN BERSAMA dalam satu jendela deploy** (jangan berhenti di 0001: dengan 0001 saja isian Khusus sudah tampil tetapi RPC selesai belum ada; klien hanya turun ke alur lama bila tidak ada isian wajib/jawaban, selain itu menampilkan pesan "belum aktif sepenuhnya di server").

**Urutan terap (hanya pemilik, atomik, dry-run dulu):** setelah `202610270001`, `202610270002`, `202610280001`, `202610290001`, `202610290002`: lalu `202610300001`, lalu `202610300002` (0001 menolak berjalan bila `boleh_data_pelayanan` belum ada; 0002 menolak bila `pendataan_khusus_simpan` belum ada).

```bash
node scripts/apply-migration.mjs supabase/migrations/202610300001_pendataan_khusus.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610300001_pendataan_khusus.sql --atomic
node scripts/apply-migration.mjs supabase/migrations/202610300002_selesai_dengan_pendataan.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610300002_selesai_dengan_pendataan.sql --atomic
```

**Perilaku bila belum diterapkan (aplikasi tidak crash):** dialog selesai tiket Layanan non-OSS memakai `layanan_selesai` lama; dialog selesai chat hanya topik + catatan (blok identitas dan Pendataan Khusus tersembunyi karena tabel tidak ada); `/admin/layanan/[id]/pendataan` dan route `api/admin/layanan/[id]/pendataan-khusus` menjawab 409 `MIGRASI_BELUM_DITERAPKAN`; Rekap Data Pelayanan tanpa kolom Khusus; `POST /api/chat/sesi` `selesaikan` dengan `khusus`/`identitas` menjawab 409. Pilihan topik di langkah selesai OSS/Non OSS memakai tabel `topik_penanganan` yang sudah ada (tidak butuh migrasi).

**Daftar periksa pemilik:**
1. Sebelum terap: pastikan migrasi Fase 1-3 sudah diterapkan. Setelah 0001, buka `/admin/topik`: setiap Layanan tanpa topik kini punya topik "Lainnya" (ganti nama/nonaktifkan bila perlu; Layanan tanpa topik aktif tidak bisa menyelesaikan tiket/chat).
2. Di `/admin/layanan` klik "Pendataan Khusus" pada Layanan non-OSS (mis. BPJS, Bank Lampung) dan susun isian. Isian yang sudah pernah diisi hanya bisa disembunyikan, jenisnya terkunci. Layanan OSS/Non OSS memakai formulir tetap (tombol tidak tampil).
3. Uji: selesaikan satu tiket hasil eskalasi di Layanan ber-Khusus (isian tampil, wajib ditegakkan), satu live chat oleh petugas Layanan (identitas terprapengisi dari profil, Khusus tampil) dan satu live chat oleh FO (identitas saja). Periksa `/admin/rekap` > Data Pelayanan dengan satu Layanan dipilih: kolom `[Khusus] ...` dan Excel; kanal Live Chat.
4. Uji OSS/Non OSS: langkah 3 wizard meminta "Topik penanganan" (wajib bila Layanan punya topik aktif).
5. RLS jawaban Khusus belum diuji perilaku (`npm run test:rls` belum mencakup): hanya kontrak statis (`supabase/migrations/pendataan_khusus.test.ts`, `selesai_dengan_pendataan.test.ts`).
6. `audit_log` kini memuat nilai lama/baru identitas yang dikoreksi petugas saat chat selesai (`chat_pendataan_identitas`). `audit_log` hanya terbaca Admin dan **tidak** dianonimkan job retensi (lihat `docs/KEBIJAKAN_PDP.md`): tindak lanjut bila DPO menilai perlu.
7. Rollback tidak disediakan: migrasi aditif; bila perlu menonaktifkan fitur, sembunyikan semua isian Khusus di Admin (alur selesai kembali seperti sebelumnya).

## Fase 5 layanan dinamis: live chat per Layanan, bot di luar jam, email ke petugas (202610310001, 202610310002, 202610310003) — SUDAH DITERAPKAN (terverifikasi 2026-11-13)

| Versi | Berkas | Isi | Status |
|---|---|---|---|
| 202610310001 | `202610310001_chat_lingkup_percakapan.sql` | `boleh_chat_sesi` (lingkup baca chat staf, memakai `staf_lingkup()` Fase 3); policy baca `chat_sesi_owner_select`, `chat_pesan_owner_select` diganti (pemilik ATAU `boleh_chat_sesi`) dan UPDATE `chat_sesi_petugas_update` menjadi pemilik-saja ( **menutup celah Fase 3: semua FO/petugas Layanan tak lagi membaca semua chat**); RPC `chat_percakapan_saya()` (daftar percakapan = satu baris per pengunjung+Layanan, diturunkan dari `chat_sesi`, tanpa tabel/kolom baru); indeks `(pengunjung_id, layanan_id, created_at)`. | **DITULIS, BELUM DITERAPKAN** |
| 202610310002 | `202610310002_chat_luar_jam.sql` | `chat_layanan_status` (satu fungsi "petugas chat tersedia?" = `is_layanan_buka_jadwal` dan bukan `hari_tanpa_layanan`); `chat_minta_petugas` (eskalasi, pesan tunggu, antrean email berdedup per sesi per penerima); `chat_selesai` (salinan + anti-drift; kalimat survei Q24 dihapus); `tutup_chat_tertinggal` (salinan + anti-drift; sesi `eskalasi` tidak ditutup sebelum ada hari operasional penuh, batas 14 hari); helper `chat_ada_hari_kerja_sejak`. | **DITULIS, BELUM DITERAPKAN** |
| 202610310003 | `202610310003_chat_perbaikan_review.sql` | Perbaikan review akhir: `chat_boleh_riwayat` (izin riwayat lintas sesi: admin, FO Koordinator, petugas Layanan jangkar yang Koordinator/penangan kini); `chat_sesi_jaga_rpc` (salinan 0009 + `pengunjung_id` tak dapat dipindah); gerbang "hari tanpa pelayanan" **per Layanan** (salinan 0012: `chat_sesi_eskalasi_kunjungan`, `chat_pesan_eskalasi_kunjungan`, `chat_ambil`, `chat_teruskan`); `kunjungan_operasional` (salinan Fase 3 + chat online dengan penanganan terbuka selalu operasional). | **DITULIS, BELUM DITERAPKAN** |

**Urutan terap (hanya pemilik, atomik, dry-run dulu, ketiganya dalam satu jendela):** setelah `202610270001`, `202610270002`, `202610280001`, `202610290001`, `202610290002`, `202610300001`, `202610300002`: lalu `202610310001`, `202610310002`, `202610310003` (sebelum `202611010001`; 0001 menolak berjalan bila `staf_lingkup` belum ada; 0002 menolak bila `boleh_chat_sesi`/`is_layanan_buka_jadwal`/kolom email verifikasi petugas belum ada).

```bash
node scripts/apply-migration.mjs supabase/migrations/202610310001_chat_lingkup_percakapan.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610310001_chat_lingkup_percakapan.sql --atomic
node scripts/apply-migration.mjs supabase/migrations/202610310002_chat_luar_jam.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610310002_chat_luar_jam.sql --atomic
node scripts/apply-migration.mjs supabase/migrations/202610310003_chat_perbaikan_review.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610310003_chat_perbaikan_review.sql --atomic
```

**Perilaku bila belum diterapkan (aplikasi tidak crash):** daftar percakapan disusun dari `select chat_sesi` (tanpa pratinjau pesan); status petugas memakai kalender global lama (Sabtu/Minggu/`hari_libur` + tutup 16:00 WIB) dan bot tetap memakai `muatKalender`; "Hubungkan ke Petugas" menjawab 409 `MIGRASI_BELUM_DITERAPKAN` lalu klien memakai jalur lama (pertanyaan ke AI); route chat staf memakai aturan TS lama (FO semua, petugas Layanannya) karena `boleh_chat_sesi` belum ada; pesan penutup lama tetap memuat kalimat survei tetapi disaring di tampilan. Riwayat lintas sesi (semua sesi pengunjung+Layanan sama) bekerja tanpa migrasi (route memakai service-role setelah otorisasi).

**Daftar periksa pemilik:**
1. **Email petugas:** email "permintaan chat" hanya terkirim ke petugas aktif Layanan itu yang `email_notifikasi`-nya **terverifikasi** (menu Profil). Bila tidak ada, dikirim ke FO aktif ber-email terverifikasi; bila tetap tidak ada, tidak ada email (pengunjung tetap melihat teks tunggu). Pastikan tiap Layanan punya minimal satu petugas ber-email terverifikasi dan `CRON_SECRET`/`RESEND_API_KEY` terpasang (pengiriman lewat `api/notif/send`).
2. Uji luar jam: uji setelah jam tutup/akhir pekan (atau ubah jadwal Layanan uji di `/admin/settings/jadwal`): spanduk "Petugas ... sedang tidak tersedia", bot menjawab, tombol "Hubungkan ke Petugas" menampilkan "Mohon menunggu respon dari petugas; petugas akan menjawab pada jam kerja." dan satu email tiba (klik ulang tidak menggandakan). Layanan tanpa bot: pesan pertama otomatis jadi permintaan petugas.
3. Uji lingkup: akun FO biasa **tidak** dapat membuka chat yang sudah selesai milik FO lain (`/admin/chat` > "Tampilkan selesai"); FO/Petugas Koordinator dapat. Chat terbuka (menunggu/aktif) tetap terlihat FO dan petugas Layanannya.
4. Jadwal per Layanan = satu sumber kebenaran untuk chat (spec §4.4): Layanan yang buka Sabtu = buka; gerbang "hari tanpa pelayanan" 2026-10-14 (Sabtu/Minggu/libur global) tidak lagi dipakai chat (fungsi `hari_tanpa_layanan` dibiarkan). Periksa jadwal tiap Layanan di `/admin/settings/jadwal`.
5. Chat `eskalasi` yang menunggu akhir pekan tidak ditutup otomatis sebelum ada hari operasional penuh; sesi `aktif` tetap ditutup setelah 24 jam tanpa aktivitas.
6. RLS chat belum diuji perilaku (`npm run test:rls` belum mencakup): hanya kontrak statis (`supabase/migrations/chat_lingkup_percakapan.test.ts`, `chat_luar_jam.test.ts`).
6b. Email permintaan petugas butuh login Google (JWT anonim ditolak di server), sesi dengan minimal satu pesan pengunjung, dan didedup per percakapan + hari buka berikutnya.
7. Koordinator mengambil alih chat (K7 Fase 3) ditunda; Admin tetap dapat mengambil alih.
8. Rollback tidak disediakan sebagai berkas (aditif): kembalikan policy lama dengan DDL di komentar kepala 0001 dan `chat_selesai`/`tutup_chat_tertinggal` dari `202610140009`/`202610140012`.

## Migrasi forward (status penerapan produksi)

> **Status per 2026-10-14 malam:** semua migrasi di tabel ini sudah DITERAPKAN ke produksi (0002-0009, 0011, 0012, 0013 pada ±17:52-17:57 WIB, tanpa 0010 karena tidak ada berkasnya). Terapan atomik (`apply-migration --atomic`, dry-run lalu COMMIT) dan diverifikasi read-only. Ledger `supabase_migrations.schema_migrations` sudah diisi (12 baris, `scripts/fill-migration-ledger.mjs --apply --yes`; verifikasi `docs/analysis/LEDGER-VERIFIKASI-2026-10-14.md`). Perintah "Cara menerapkan" di bawah dipertahankan sebagai catatan prosedur, bukan langkah yang masih tertunda. Yang BELUM TERBUKTI: tampilan di browser, konkurensi sejati, kueri rekap FO pada PostgREST sungguhan, `session_id` JWT stabil setelah refresh; flag `sesi_tunggal_aktif` masih `false`.

| Versi | Isi | Status | Rollback |
|---|---|---|---|
| `202610130001_faq_umum.sql` | FAQ umum (tanpa layanan): `faq_knowledge_base.layanan_id` boleh NULL (NULL = FAQ umum); policy baru `faq_fo_umum` (Front Office hanya baris umum); `match_faq_teks` dan `match_faq` ikut mencari baris umum (FAQ layanan diutamakan atas FAQ umum pada skor/jarak setara). Spec: `docs/superpowers/specs/2026-10-12-mutasi-tercek-design.md` §3.3. | **DITERAPKAN ke produksi** (tercatat ledger; terverifikasi `terpasang` pada `docs/analysis/LEDGER-VERIFIKASI-2026-10-14.md`). | `docs/rollback-faq-umum-202610130001.sql` (menolak `SET NOT NULL` bila masih ada FAQ umum) |
| `202610130002_faq_petugas_hanya_petugas.sql` | Menutup celah RLS FAQ: `faq_petugas_all` dibuat ulang (nama, `FOR ALL`, `TO authenticated` sama) dengan `USING`/`WITH CHECK` `layanan_id = get_my_layanan_id() AND get_my_role() = 'petugas'`. Sebelumnya policy tidak memeriksa peran, sehingga Front Office yang baris `petugas`-nya punya `layanan_id` masih bisa menulis FAQ layanannya dan (bersama `faq_fo_umum`) memindahkan baris antara FAQ umum dan FAQ layanan. Hanya menyentuh policy itu. **Diterapkan SETELAH `202610130001`.** | **DITERAPKAN ke produksi 2026-10-13** (lihat `docs/analysis/DB-CHANGES.md`; dicatat manual ke ledger). | `docs/rollback-faq-petugas-hanya-petugas-202610130002.sql` (memulihkan definisi `202607280003`) |
| `202610140001_sesi_staf.sql` | Sesi tunggal staf (satu akun, tidak boleh login ganda): tabel `sesi_staf` (RLS tanpa policy, klien tanpa akses langsung), pengaturan `sesi_idle_menit` (120) dan `sesi_tunggal_aktif` (**false** sampai cutover), fungsi `sesi_status()`/`sesi_valid()`, RPC `daftarkan_sesi()`/`ping_sesi(boolean)`/`akhiri_sesi()`. Tidak mengubah fungsi/policy/tabel lain; `sesi_valid()` baru dipakai RPC mutasi pada migrasi A3. | **DITERAPKAN ke produksi 2026-10-13** (atas izin CEO; flag `sesi_tunggal_aktif` = false). | `docs/rollback-sesi-staf-202610140001.sql` |
| `202610140002_tiket_kepemilikan.sql` | Kepemilikan tiket layanan (A3, audit T1; aturan CEO "hanya yang memulai boleh menyelesaikan"): RPC `layanan_mulai(uuid)` (guard atomik, `dilayani_oleh` = pemanggil; Admin semua layanan, petugas layanannya, FO ditolak), `layanan_selesai(uuid, text, jsonb)` (hanya pemilik; upsert pendataan dari `finalize_pelayanan` apa adanya), `admin_ambil_alih(uuid, text)` (jalur darurat, alasan wajib, `audit_log`); `finalize_pelayanan` jadi pembungkus; trigger penjaga `trg_guard_visit_transisi_layanan` (UPDATE langsung `visit` ke/dari `dilayani`/`selesai` ditolak `TRANSISI_LEWAT_RPC`); `DROP POLICY tiket_staff_update`; policy draf `pelayanan_*` hanya pemilik (`pemilik_tiket()`); backfill `dilayani_oleh` tiket `dilayani` dari `audit_log`. Semua RPC memanggil `sesi_valid()`. **Diterapkan SETELAH `202610140001` dan klien A2, bersamaan dengan deploy klien A3, di luar jam layanan dan saat tidak ada tiket `dilayani`.** | **DITERAPKAN ke produksi 2026-10-14 (±17:52–17:57 WIB; atomik: dry-run lalu COMMIT).** Verifikasi read-only: fungsi layanan/FO ada. Uji perilaku (ROLLBACK) `test-tiket-kepemilikan` = 84 lolos. | `docs/rollback-tiket-kepemilikan-202610140002.sql` (memulihkan `finalize_pelayanan` 202610010001, `tiket_staff_update` 202607290013, policy draf 202610090001) |
| `202610140003_fo_model_data.sql` | Tahap B model data: `layanan.prefiks_antrean` 2 huruf unik (NOT NULL, CHECK `^[A-Z]{2}$`, backfill OS/NO/BM/BL/BP/IG/JI/MU/SH/SM, auto-generate via trigger); `terbit_tiket` -> tanggal WIB hari ini + format `OS-014`; `kunjungan` (asal `online`, `chat_sesi_id`, `selesai_at` jam server, data pengunjung walk-in, data reservasi, `client_request_id`, `dibuat_oleh`; `kunjungan_staff_update` dicabut); tabel `topik_penanganan` (+ seed FO dan 10 layanan) dan `penanganan` (RLS SELECT saja); `tiket_antrean` (`penanganan_asal_id`, `dialihkan_ke`, status `dikembalikan`/`dialihkan`). **Diterapkan pada jendela cutover Tahap B, SETELAH 202610140002, sebelum 0004/0005.** | **DITERAPKAN ke produksi 2026-10-14 (±17:52–17:57 WIB; atomik: dry-run lalu COMMIT).** Verifikasi read-only: prefiks layanan 2 huruf terpasang. Uji perilaku (ROLLBACK) gabungan 0003-0005 = 150 lolos. | `docs/rollback-fo-model-data-202610140003.sql` (paling akhir; menghapus tabel/kolom baru; ditolak bila ada data penanganan kecuali `lmh.rollback_paksa`) |
| `202610140004_fo_rpc.sql` | Tahap B RPC: `fo_mulai_kunjungan`, `fo_checkin_reservasi`, `fo_tolak_reservasi`, `fo_selesai`, `fo_eskalasi` (tiket baru + notifikasi petugas), `fo_ambil_dari_kotak_masuk` (atomik), `layanan_kembalikan`, `admin_alihkan` (audit_log), `reservasi_buat`, `reservasi_batalkan`; semua `sesi_valid()`, waktu server. Kontrak UI: `docs/analysis/FO-ESKALASI-KONTRAK-RPC.md`. | **DITERAPKAN ke produksi 2026-10-14 (±17:52–17:57 WIB; atomik: dry-run lalu COMMIT).** Verifikasi read-only: fungsi FO ada. Uji perilaku (ROLLBACK) gabungan 0003-0005 = 150 lolos. | `docs/rollback-fo-rpc-202610140004.sql` (setelah rollback 0005) |
| `202610140005_fo_selaras_antrean.sql` | Tahap B penyelarasan: `layanan_mulai`/`layanan_selesai` (signature baru `(uuid, text, jsonb, uuid, text)`; topik + catatan wajib untuk tiket hasil eskalasi)/`admin_ambil_alih` menggerakkan tahap `penanganan`; `get_queue_position`, `tandai_tidak_terlayani_akhir_hari`, `tandai_reservasi_no_show`, `rollup_rekap_harian` memahami tiket/reservasi tanpa `visit` dan status baru. Sinkron `visit` A3 dipertahankan (WP-24). | **DITERAPKAN ke produksi 2026-10-14 (±17:52–17:57 WIB; atomik: dry-run lalu COMMIT).** Uji perilaku (ROLLBACK) gabungan 0003-0005 = 150 lolos. | `docs/rollback-fo-selaras-antrean-202610140005.sql` (pertama; memulihkan 7 fungsi persis) |
| `202610140006_pernyataan_kebenaran.sql` | Kunci Nama Lengkap pengunjung (C2/K12, keputusan CEO G.3 Opsi A): `pengunjung_profil_lengkap(...)` (definisi "profil lengkap" tanpa NIK), trigger `trg_jaga_nama_pengunjung` (nama tidak bisa diubah pemilik setelah profil lengkap; profil lengkap tidak bisa dikosongkan; dikecualikan service_role/pg_cron dan flag `lmh.ubah_nama`), RPC `ubah_nama_pengunjung(uuid, text, text)` (admin/FO aktif, `sesi_valid()`, alasan wajib, `audit_log`). Tanpa kolom/tabel baru; `consent_log` tidak diubah. Syarat: `202610140001`, `202610080001`, `202610090004`, `202607240001`. **Terapkan SEBELUM deploy klien C2; profil yang sudah lengkap langsung terkunci.** | **DITERAPKAN ke produksi 2026-10-14 (±17:52–17:57 WIB; atomik: dry-run lalu COMMIT).** Tanpa uji perilaku khusus: hanya tercakup sebagai prasyarat (`--pre`) uji lain dan test statis. | `docs/rollback-pernyataan-kebenaran-202610140006.sql` |
| `202610140007_wp24_akhiri_dual_write.sql` | WP-24 (Gerbang G.1 Opsi A): `visit` menjadi arsip (8 trigger efek DISABLE, `trg_visit_arsip`, policy/hak tulis dicabut, penjaga A3 dihapus); reservasi lama dilengkapi/dibuatkan `kunjungan`; RPC FO/layanan + job akhir hari/no-show tanpa `visit` (`fo_sinkron_visit` dihapus); SKM, notifikasi, response rate, audit, `mv_estimasi_layanan`/`v_antrian_loket`, `jumlah_terdaftar`, `metrik_kepatuhan` pindah ke `kunjungan`/`tiket_antrean`; `skm_respons.kunjungan_id`. Penjaga: prasyarat 0003..0006 + antrean kosong (`CUTOVER_DITOLAK`). | **DITERAPKAN ke produksi 2026-10-14 (±17:52–17:57 WIB; atomik: dry-run lalu COMMIT).** Verifikasi read-only: `visit` menjadi arsip (`trg_visit_arsip` aktif, trigger tulis lama nonaktif). Uji perilaku (ROLLBACK) `test-wp24` gabungan 0007/0008 = 101 lolos. | `docs/rollback-wp24-akhiri-dual-write-202610140007.sql` (setelah rollback 0008) |
| `202610140008_wp24_tutup_otomatis_retensi.sql` | `batal_karena` += `tidak_ditutup`; `tutup_penanganan_tertinggal()` + job `penanganan_tutup_otomatis` (23:00 WIB); anonimisasi 730 hari mencakup `kunjungan`, `penanganan.catatan`, arsip `visit`. Syarat: 0007. | **DITERAPKAN ke produksi 2026-10-14 (±17:52–17:57 WIB; atomik: dry-run lalu COMMIT).** Verifikasi read-only: job `penanganan_tutup_otomatis` terjadwal. Uji perilaku (ROLLBACK) gabungan 0007/0008 = 101 lolos. | `docs/rollback-wp24-tutup-otomatis-retensi-202610140008.sql` (pertama) |
| `202610140009_chat_online.sql` | Tahap C live chat = layanan online tercatat (K8/K10): `chat_sesi.kunjungan_id`; eskalasi membuat `kunjungan` asal `online` + tahap `penanganan` FO chat `menunggu` (trigger); RPC `chat_ambil` (atomik; petugas layanan boleh ambil langsung sebelum FO; Admin ambil alih + alasan + audit), `chat_teruskan` (handoff tanpa tiket + notifikasi petugas), `chat_selesai` (topik + catatan wajib, pesan penutup `penutup_survei`); penjaga `CHAT_HARUS_RPC` atas kolom staf `chat_sesi`; `boleh_penanganan`/`boleh_kunjungan` + cabang chat petugas; backfill sesi `eskalasi`/`aktif`. Syarat: 0003-0005. **Terapkan bersamaan dengan klien Tahap C; route lama `/api/chat/sesi` ditolak setelahnya.** | **DITERAPKAN ke produksi 2026-10-14 (±17:52–17:57 WIB; atomik: dry-run lalu COMMIT).** Verifikasi read-only: fungsi chat ada. Uji perilaku (ROLLBACK) `test-chat-online` = 106 lolos. | `docs/rollback-chat-online-202610140009.sql` (sebelum rollback 0005) |
| `202610140011_pendataan_wajib.sql` | Tahap C3 (G.5): Pendataan semua field wajib. `pendataan_validasi_payload` (`INVALID_PAYLOAD`) dipanggil `layanan_selesai` (salinan persis 0007 + validasi); CHECK `tipe_pelaku_usaha`/`skala_usaha` dilonggarkan (+ opsi "tidak berlaku"). Penjaga: 0007 harus sudah diterapkan. Data lama tidak disentuh. | **DITERAPKAN ke produksi 2026-10-14 (±17:52–17:57 WIB; atomik: dry-run lalu COMMIT).** Tanpa uji perilaku khusus: hanya tercakup sebagai prasyarat (`--pre`) dan test statis. | `docs/rollback-pendataan-wajib-202610140011.sql` |

Cara menerapkan `202610130001_faq_umum.sql` (menyentuh DB produksi via `.env.local`; hanya setelah konfirmasi CEO). Berkas ini **mengubah policy dan fungsi, jadi WAJIB `--atomic`**: tanpa `--atomic`, `scripts/apply-migration.mjs` menolaknya (lihat komentar skrip itu dan `scripts/lib/sql-txn.mjs`).

```bash
node scripts/apply-migration.mjs supabase/migrations/202610130001_faq_umum.sql --atomic --dry-run   # jalankan lalu ROLLBACK
node scripts/apply-migration.mjs supabase/migrations/202610130001_faq_umum.sql --atomic             # terapkan sungguhan
```

Migrasi ini idempoten dan tidak mengubah baris data. Sebelum fitur FAQ umum dipakai di UI, kode publik/admin yang menyaring `layanan_id` juga perlu disesuaikan (lihat `docs/analysis/DB-CHANGES.md`, entri `202610130001_faq_umum`).

Cara menerapkan `202610130002_faq_petugas_hanya_petugas.sql` (menyentuh DB produksi; hanya setelah konfirmasi CEO). Mengubah policy, jadi WAJIB `--atomic`. Terapkan **sesudah** `202610130001_faq_umum.sql`:

```bash
node scripts/apply-migration.mjs supabase/migrations/202610130002_faq_petugas_hanya_petugas.sql --atomic --dry-run   # jalankan lalu ROLLBACK
node scripts/apply-migration.mjs supabase/migrations/202610130002_faq_petugas_hanya_petugas.sql --atomic             # terapkan sungguhan
```

Cara menerapkan `202610140001_sesi_staf.sql` (menyentuh DB produksi; hanya setelah konfirmasi CEO). Membuat fungsi, jadi WAJIB `--atomic`:

```bash
node scripts/apply-migration.mjs supabase/migrations/202610140001_sesi_staf.sql --atomic --dry-run   # jalankan lalu ROLLBACK
node scripts/apply-migration.mjs supabase/migrations/202610140001_sesi_staf.sql --atomic             # terapkan sungguhan
```

> **PERINGATAN FLAG `sesi_tunggal_aktif`.** Nilainya `false` (masa transisi) setelah migrasi diterapkan. Urutan benar: terapkan migrasi ini -> deploy klien sesi tunggal (A2) -> terapkan migrasi RPC mutasi (A3) -> beri waktu staf login ulang -> baru ubah flag ke `true` (oleh Admin, terjadwal). Bila flag `true` sebelum klien A2 ter-deploy, SEMUA staf ditolak RPC mutasi karena tak ada yang mendaftar sesi. Klaim `session_id` di JWT proyek ini belum dibuktikan langsung (hanya dari dokumentasi Supabase); buktikan saat uji A2 dengan membandingkan `session_id` sebelum dan sesudah penyegaran token.

Cara menerapkan `202610140002_tiket_kepemilikan.sql` (menyentuh DB produksi; hanya setelah konfirmasi CEO). Membuat fungsi, trigger, dan policy, jadi WAJIB `--atomic`:

```bash
node scripts/apply-migration.mjs supabase/migrations/202610140002_tiket_kepemilikan.sql --atomic --dry-run   # jalankan lalu ROLLBACK
node scripts/apply-migration.mjs supabase/migrations/202610140002_tiket_kepemilikan.sql --atomic             # terapkan sungguhan
```

> **PERINGATAN A3 (kepemilikan tiket).** Urutan: `202610140001_sesi_staf` -> deploy klien A2 -> migrasi ini **bersamaan** dengan deploy halaman antrean baru (A3). Terapkan di luar jam layanan dan saat tidak ada tiket `dilayani` hari itu. Halaman antrean versi lama yang masih terbuka akan menerima `TRANSISI_LEWAT_RPC` saat menekan Mulai/Selesai dan harus dimuat ulang. Trigger penjaga juga menolak UPDATE langsung `visit` dari koneksi pemilik DB: `scripts/selftest-wp21.mjs`, `scripts/test-rbac-tahap0.mjs`, dan `scripts/test-rbac-tahap1.mjs` (bagian lifecycle/finalize dan draf pendataan pada tiket `menunggu`) perlu disesuaikan sebelum dijalankan lagi terhadap DB yang sudah memuat migrasi ini. Uji perilaku khusus A3 (transaksi di-ROLLBACK): `scripts/test-tiket-kepemilikan.mjs`.

Cara menerapkan Tahap B (menyentuh DB produksi; hanya setelah konfirmasi CEO; jendela cutover di luar jam layanan dengan antrean kosong). Ketiganya membuat fungsi/policy, jadi WAJIB `--atomic`, berurutan:

```bash
node scripts/apply-migration.mjs supabase/migrations/202610140003_fo_model_data.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610140003_fo_model_data.sql --atomic
node scripts/apply-migration.mjs supabase/migrations/202610140004_fo_rpc.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610140004_fo_rpc.sql --atomic
node scripts/apply-migration.mjs supabase/migrations/202610140005_fo_selaras_antrean.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610140005_fo_selaras_antrean.sql --atomic
```

> **PERINGATAN Tahap B.** (1) Dry-run 0004 dan 0005 hanya bermakna bila 0003 (dan 0004) sudah ada; dry-run berurutan terpisah akan gagal di penjaga prasyarat. Untuk pratinjau gabungan pakai `scripts/test-fo-eskalasi.mjs` (ketiganya di satu transaksi yang di-ROLLBACK). (2) Deploy klien Tahap B bersamaan: Kelola Layanan (prefiks 2 huruf), halaman FO (kotak masuk, penanganan, eskalasi), scan QR (`fo_checkin_reservasi`), `me/reservasi` (`reservasi_buat`), antrean petugas (`layanan_selesai` + topik/catatan, `layanan_kembalikan`), Admin (`admin_alihkan`). (3) WP-24 (mematikan dual-write `visit`) ditulis sebagai 0007/0008 (lihat di bawah); selama 0007 belum diterapkan, SKM/notifikasi/estimasi untuk kunjungan baru tanpa `visit` belum berjalan. (4) Rollback urutan terbalik: 0005 -> 0004 -> 0003.

Cara menerapkan 0007, 0008, 0009, dan 0011 (menyentuh DB produksi; hanya setelah konfirmasi CEO; di luar jam layanan dengan antrean kosong). Semuanya WAJIB `--atomic`, selalu `--dry-run` dulu. Dry-run tunggal hanya bermakna bila prasyaratnya sudah terpasang (penjaga `PRASYARAT` menolak di produksi saat ini, ROLLBACK, tidak mengubah apa pun):

```bash
node scripts/apply-migration.mjs supabase/migrations/202610140007_wp24_akhiri_dual_write.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610140007_wp24_akhiri_dual_write.sql --atomic
node scripts/apply-migration.mjs supabase/migrations/202610140008_wp24_tutup_otomatis_retensi.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610140008_wp24_tutup_otomatis_retensi.sql --atomic
node scripts/apply-migration.mjs supabase/migrations/202610140009_chat_online.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610140009_chat_online.sql --atomic
node scripts/apply-migration.mjs supabase/migrations/202610140011_pendataan_wajib.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610140011_pendataan_wajib.sql --atomic
```

Pratinjau gabungan sebelum 0003-0005 diterapkan (satu transaksi, selalu ROLLBACK; skrip menolak jam layanan Senin-Jumat 07:00-16:59 WIB): `node scripts/test-chat-online.mjs --pre 0002 --pre 0003 --pre 0004 --pre 0005 --apply 202610140009_chat_online.sql` (path lengkap per berkas) dan `scripts/test-wp24.mjs` (lihat `docs/RUNBOOK_FO_ESKALASI.md`).

### URUTAN TERAPAN (satu jendela cutover) dan larangan

Status per 2026-10-14 malam: `0001`-`0009`, `0011`, `0012`, dan `0013` SEMUA DITERAPKAN ke produksi (0002-0013 pada ±17:52-17:57 WIB, atomik: dry-run lalu COMMIT; urutan di bawah dijalankan persis; verifikasi read-only lolos). Nomor `0010` tidak dipakai (tidak ada berkasnya). Klien yang menyesuaikan di-deploy lewat merge PR #10 (merge commit `cbff52a`) segera sesudah migrasi; status deploy produksi Vercel sukses menurut status GitHub, pemeriksaan kesehatan dari luar BELUM TERBUKTI (lihat `docs/DECISION_LOG.md`). Bagian di bawah ditulis sebelum penerapan; dipertahankan sebagai catatan urutan, larangan, dan rollback.

```
0002 -> 0003 -> 0004 -> 0005 -> 0006 -> 0007 -> 0008 -> 0009 -> 0011 -> 0012 -> 0013
```

- Rollback = urutan terbalik: 0013 -> 0012 -> 0011 -> 0009 -> 0008 -> 0007 -> 0006 -> 0005 -> 0004 -> 0003 -> 0002 (0009 sebelum 0005; 0008 sebelum 0007; 0007 setelah 0008 dan sebelum 0006/0005/0004/0003/0002).
- **DILARANG menerapkan ulang 0004 atau 0005 SETELAH 0007 diterapkan.** Keduanya `CREATE OR REPLACE` fungsi yang oleh 0007 sudah diganti dengan versi tanpa `visit`; menjalankannya lagi menimpa versi 0007 dengan versi lama yang masih menulis/mengunci `visit` (kini arsip, ditolak `VISIT_ARSIP`), sehingga RPC FO/layanan dan job akhir hari/no-show rusak. Hal yang sama untuk 0003 dan 0002 (penjaga/DROP/policy yang sudah ditimpa). Berkas 0002-0006 hanya dijalankan ulang bila rollback 0007 dilakukan lebih dulu. Skrip uji (`scripts/test-fo-eskalasi.mjs`, `test-chat-online.mjs`, `test-wp24.mjs`) hanya memakai transaksi ROLLBACK, sehingga aman.
- 0011 hanya SETELAH 0007 (penjaga membaca `visit_arsip_jaga()`; bila dijalankan sebelum 0007, `layanan_selesai` ditimpa lagi oleh 0007 dan validasi hilang).
- 0007 menolak (`CUTOVER_DITOLAK`) bila ada tiket `menunggu`/`dipanggil` hari ini: terapkan setelah antrean kosong (Jumat setelah 16:00 WIB atau akhir pekan, Gerbang G.6), bersamaan dengan deploy klien. Muat ulang skema PostgREST setelah setiap migrasi.
- Setelah migrasi diterapkan lewat `scripts/apply-migration.mjs`, ledger `supabase_migrations.schema_migrations` TIDAK ikut tercatat; catat kemudian lewat `scripts/fill-migration-ledger.mjs` (izin CEO). Sudah dilakukan 2026-10-14 malam untuk 0001-0013 (12 baris, tanpa 0010).
- Urutan lengkap, rollback, dan verifikasi pasca: `docs/RUNBOOK_FO_ESKALASI.md`.

> **PERINGATAN URUTAN DEPLOY.** Menu "Kelola FAQ" untuk Front Office sudah dibuka di `src/lib/admin-nav.ts`. Urutan yang benar: `202610130001` -> `202610130002` -> **baru** deploy kode UI FO. Bila kode di-deploy SEBELUM kedua migrasi diterapkan, FO yang menyimpan FAQ umum gagal (INSERT `layanan_id NULL` melanggar `NOT NULL`, karena `202610130001` belum melonggarkannya); bila hanya `202610130002` yang belum, FO ber-layanan masih dapat menulis FAQ layanannya dan memindahkan baris. Migrasi idempoten dan tidak mengubah baris data.

## Perbaikan temuan review (0012) dan perubahan in-place 0009

### Baris tabel urutan terapan

| Versi | Berkas | Prasyarat | Rollback | Status |
|---|---|---|---|---|
| 202610140012 | `202610140012_perbaikan_review.sql` | 0011 (+0009, 0007, pg_cron, tabel `hari_libur`) — penjaga `PRASYARAT` | `docs/rollback-perbaikan-review-202610140012.sql` (setelah rollback 0013; menolak selama penanda 0013 ada) | **DITERAPKAN ke produksi 2026-10-14 (±17:52-17:57 WIB; atomik, dry-run lalu COMMIT).** Verifikasi read-only: job `chat_tutup_otomatis` terjadwal. Uji perilaku (ROLLBACK) `test-perbaikan-review` = 61 lolos (dengan `--akhir-hari`). |

Urutan cutover menjadi `0002 -> ... -> 0008 -> 0009 -> 0011 -> 0012 -> 0013`. Urutan rollback: `0013 -> 0012 -> 0011 -> 0009 -> 0008 -> 0007 -> ...` (0013: lihat bagian "Keterbukaan data antar Front Office (0013)").

### Catatan perubahan in-place 202610140012 (dibuat sebelum penerapan; kini sudah diterapkan; keputusan CEO 2026-10-14)

`202610140012_perbaikan_review.sql` DIUBAH in-place (diizinkan karena saat itu belum diterapkan di produksi; sejak 2026-10-14 malam berkasnya immutable: entri manifest dihapus lalu diregenerasi dengan `node scripts/gen-migration-manifest.mjs`):
- #1 `layanan_selesai`: pengecualian "Admin pengambil alih menutup tanpa form" dan audit `layanan_selesai_tanpa_pendataan` DIHAPUS; kewajiban form berlaku untuk semua peran. Tiket macet tanpa data hanya ditutup jalur otomatis `tutup_penanganan_tertinggal` (0008, 23:00 WIB).
- #13 baru (hari tanpa pelayanan = Sabtu/Minggu/`hari_libur`): fungsi `hari_tanpa_layanan(date)`; `chat_ambil`/`chat_teruskan` menolak `HARI_TANPA_LAYANAN`; trigger eskalasi chat (`chat_sesi_eskalasi_kunjungan`, `chat_pesan_eskalasi_kunjungan`) tidak mencatat kunjungan pada hari itu. Fungsi 0009 itu di-`CREATE OR REPLACE` penuh di 0012 (berkas 0009 TIDAK diubah); rollback 0012 memulihkannya persis dari 0009 lalu `DROP FUNCTION hari_tanpa_layanan(date)`.
- Uji perilaku: `scripts/test-perbaikan-review.mjs` seksi 2 (Admin pengambil alih wajib form, jalur otomatis) dan seksi 9 (#13; menandai hari ini sebagai `hari_libur` di dalam savepoint) — **dijalankan 2026-10-14 malam terhadap produksi (ROLLBACK): 61 lolos dengan `--akhir-hari`.** `scripts/test-chat-online.mjs` kini berhenti pada Sabtu/Minggu/hari libur bila 0012 sudah terpasang (jalankan pada hari kerja setelah 17:00 WIB).
- Klien: `/chat`, `/admin/chat`, `/api/chat/ai` menilai hari sendiri dari tabel `hari_libur` (tidak memanggil `hari_tanpa_layanan`), jadi aman di-deploy sebelum/sesudah 0012; tanpa 0012 hanya penegakan DB yang belum ada.

### Catatan perubahan in-place 202610140009 (dibuat sebelum penerapan; kini sudah diterapkan)

`202610140009_chat_online.sql` DIUBAH in-place (diizinkan karena saat itu belum diterapkan; hanya trigger dan backfill; sejak 2026-10-14 malam berkasnya immutable):
- trigger `trg_chat_sesi_eskalasi_kunjungan` kini mensyaratkan minimal satu pesan pengunjung;
- trigger baru `trg_chat_pesan_eskalasi_kunjungan` (AFTER INSERT `chat_pesan`, pengirim `pengunjung`) + fungsi `chat_pesan_eskalasi_kunjungan()`;
- backfill hanya sesi `eskalasi`/`aktif` yang punya pesan pengunjung dan aktivitas terakhir <= 24 jam.
Entri manifest 0009 dihapus lalu diregenerasi (`node scripts/gen-migration-manifest.mjs`); hash baru `ac5602d8...b932ff`. Rollback 0009 ikut diperbarui (drop trigger/fungsi baru + penjaga 0012). Uji perilaku `scripts/test-chat-online.mjs` (lolos 99/99 pada versi lama 2026-10-14 06:14 WIB) **wajib diulang**; skrip sudah disesuaikan. Diulang 2026-10-14 malam terhadap produksi (ROLLBACK): 106 lolos.

### Larangan (tambahkan ke bagian larangan)

- JANGAN menerapkan ulang 202610140004 atau 202610140005 setelah 0007: menimpa fungsi versi 0007/0011/0012 tanpa galat. Bila terlanjur, terapkan ulang 0007 -> 0008 -> 0009 -> 0011 -> 0012 (idempoten). 0004/0005 tidak diberi penjaga (biaya: hash manifest berubah); ditegakkan lewat runbook.
- Penjaga urutan rollback (DO di awal berkas): rollback 0011, 0009, 0007 menolak bila 0012 masih ada; rollback 0007 juga menolak bila 0011 masih ada; rollback 0012 menolak bila 0011/0009 sudah tidak ada.

### Perintah

```
node scripts/apply-migration.mjs supabase/migrations/202610140012_perbaikan_review.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610140012_perbaikan_review.sql --atomic
```

Dry-run terhadap produksi 2026-10-14 (siang, read-only, di-ROLLBACK), saat prasyarat belum terpasang: berhenti di penjaga `PRASYARAT: 202610140011_pendataan_wajib belum diterapkan` (benar). Dry-run 0009 (setelah diubah): berhenti di `PRASYARAT: tabel penanganan/topik_penanganan belum ada` (benar). Malam harinya seluruh rantai diterapkan berurutan (dry-run lalu COMMIT) dan lolos.

## Keterbukaan data antar Front Office (0013)

| Versi | Berkas | Prasyarat | Rollback | Status |
|---|---|---|---|---|
| 202610140013 | `202610140013_fo_keterbukaan_data.sql` | 0012 (`hari_tanpa_layanan`) + 0009 (`chat_buat_kunjungan`) + 0003 (`penanganan`, `boleh_penanganan`) — penjaga `PRASYARAT` | `docs/rollback-fo-keterbukaan-data-202610140013.sql` (PERTAMA dalam urutan rollback; memulihkan `boleh_penanganan` persis versi 0009) | **DITERAPKAN ke produksi 2026-10-14 (±17:52-17:57 WIB; atomik, dry-run lalu COMMIT).** Uji perilaku (ROLLBACK) `test-fo-keterbukaan` = 26 lolos. |

Keputusan CEO 2026-10-14 (keterbukaan data antar FO): semua FO membaca semua `penanganan` (tahap `fo` dan `layanan`, semua tanggal). Hanya `boleh_penanganan` (cabang `front_office` = `RETURN true`) yang diganti; cabang lain identik 0009; tanpa policy/GRANT/DML baru; tabel `penanganan` tetap baca-saja bagi klien (tulis hanya RPC pemilik tahap). Tabel lain (`kunjungan`, `tiket_antrean`, `pelayanan_*`, `petugas`) sudah terbuka untuk FO sebelum ini dan tidak diubah. Penanda: komentar fungsi `boleh_penanganan` memuat `202610140013` (dipakai penjaga rollback 0012). Rincian akses sebelum/sesudah: `docs/analysis/04-RBAC-MATRIX.md` §6.4. Pilihan berkas baru (bukan in-place 0012): satu keputusan akses yang berdiri sendiri, bisa di-rollback terpisah dari perbaikan review; 0012 tidak diubah (hanya rollback 0012 mendapat penjaga baru).

```
node scripts/apply-migration.mjs supabase/migrations/202610140013_fo_keterbukaan_data.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610140013_fo_keterbukaan_data.sql --atomic
```

Dry-run terhadap produksi 2026-10-14 (siang, read-only, di-ROLLBACK, saat 0003 belum terpasang): berhenti di `PRASYARAT: tabel penanganan / boleh_penanganan belum ada (202610140003_fo_model_data)` (benar); malam harinya diterapkan (dry-run lalu COMMIT). Dry-run kedua rollback (0013 dan 0012 yang diberi penjaga baru) juga berhenti di penjaganya masing-masing tanpa perubahan. Klien (rekap tanpa batas "milik sendiri", kolom Front Office) aman di-deploy sebelum/sesudah 0013: tanpa 0013 RLS lama hanya membuat data FO tidak lengkap, tidak bocor. Uji perilaku: `scripts/test-fo-keterbukaan.mjs` (dijalankan 2026-10-14 malam terhadap produksi, ROLLBACK: 26 lolos; skrip menolak Senin-Jumat 07:00-16:59 WIB). Belum terbukti: kueri rekap FO pada PostgREST sungguhan.

## Survei terpadu Fase A (202611020001-202611020004)

Status 2026-11-13: `0001`-`0003` terbukti terpasang di produksi; `0004` (`survei_notifikasi`) fungsinya ada tetapi tidak terbukti khusus oleh migrasi ini.

Spesifikasi: `docs/superpowers/specs/2026-10-26-survei-terpadu-design.md`; rencana: `docs/superpowers/plans/2026-10-26-survei-terpadu-fase-a.md`. Seri empat migrasi ADITIF (tanpa menghapus kolom atau data produksi) untuk survei terpadu (SPAK + SKM 11 unsur) dengan undangan berbasis QR. Urutan penerapan 0001 -> 0002 -> 0003 -> 0004; urutan rollback kebalikannya (0004 pertama, 0001 terakhir). Semuanya DITULIS tetapi BELUM DITERAPKAN: penerapan hanya oleh pemilik setelah konfirmasi CEO, lewat `scripts/apply-migration.mjs --atomic` (dry-run dulu). Perilaku diuji lebih dulu di PGlite lokal (`scripts/lokal/`, tanpa DB nyata); itu BUKAN pengganti dry-run pada DB nyata.

| Versi | Berkas | Prasyarat | Rollback | Status |
|---|---|---|---|---|
| 202611020001 | `202611020001_survei_undangan.sql` | kolom `kunjungan.selesai_at` (`202610140003_fo_model_data`), `kunjungan_layanan_skm(uuid)` (`202610140007_wp24_akhiri_dual_write`), `boleh_kunjungan(uuid)` (`202610140009_chat_online`) — penjaga `PRASYARAT` | `docs/rollback-survei-undangan-202611020001.sql` (PALING AKHIR dalam seri; MENGHAPUS semua data undangan; diawali penjaga `PRASYARAT ROLLBACK` yang menolak bila fungsi `public` lain masih menyebut `ensure_undangan`/`survei_undangan`, karena Postgres tidak mencatat ketergantungan dari badan plpgsql) | **DITULIS, BELUM DITERAPKAN.** Uji perilaku PGlite: 94 lolos, 0 gagal (termasuk penjaga rollback) |
| 202611020002 | `202611020002_survei_jawaban.sql` | tabel `survei_undangan` (`202611020001_survei_undangan`), kolom `skm_respons.kunjungan_id` (`202610140007_wp24_akhiri_dual_write`), `hitung_ikm` (`202607140004_security_and_automation`), `v_skm_petugas` dan `peran_saya()` (`202610090001_rbac_tahap1`), `boleh_layanan(uuid)` (`202610080001_rbac_tahap0_keamanan`) — penjaga `PRASYARAT` | `docs/rollback-survei-jawaban-202611020002.sql` (SETELAH rollback 0004 dan 0003, SEBELUM rollback 0001; memulihkan `hitung_ikm` dan `v_skm_petugas` ke versi asli; MENGHAPUS `spak_respons` dan tujuh kolom baru `skm_respons` beserta isinya; diawali penjaga `PRASYARAT ROLLBACK` yang menolak bila fungsi `public` lain masih menyebut objek baru) | **DITULIS, BELUM DITERAPKAN.** Uji perilaku PGlite: 127 lolos, 0 gagal (termasuk rollback yang memulihkan objek persis seperti sebelum migrasi) |
| 202611020003 | `202611020003_survei_rpc.sql` | tabel `survei_undangan` (`202611020001_survei_undangan`); tabel `spak_respons`, kolom 11 unsur/`versi`/`sumber`/`unit` pada `skm_respons`, dan constraint `skm_respons_wizard_kunjungan_versi_check` (`202611020002_survei_jawaban`) — penjaga `PRASYARAT` | `docs/rollback-survei-rpc-202611020003.sql` (SETELAH rollback 0004, SEBELUM rollback 0002 dan 0001; hanya DROP kedua fungsi, jawaban yang sudah tersimpan tidak dihapus; diawali penjaga `PRASYARAT ROLLBACK` yang menolak bila fungsi `public` lain masih menyebut `kirim_survei`/`get_survei_context`; rollback 0002 dan 0001 sebaliknya menolak selama kedua fungsi ini masih ada) | **DITULIS, BELUM DITERAPKAN.** Uji perilaku PGlite: 196 lolos, 0 gagal (termasuk batas kedaluwarsa tepat, kiriman ganda, matriks payload nakal, atomik, hak, rollback berurutan) |
| 202611020004 | `202611020004_survei_notifikasi.sql` | `notify_kunjungan_status()` (`202610140007_wp24_akhiri_dual_write`), `ensure_undangan(uuid)` (`202611020001_survei_undangan`) — penjaga `PRASYARAT` | `docs/rollback-survei-notifikasi-202611020004.sql` (PERTAMA dalam urutan rollback, SEBELUM rollback 0003, 0002, dan 0001; memulihkan fungsi 0007 PERSIS; diawali penjaga `PRASYARAT ROLLBACK` yang menolak bila fungsi tidak ada atau isinya bukan versi 0004 maupun 0007) | **DITULIS, BELUM DITERAPKAN.** Tanpa skenario PGlite (fungsi tidak bisa dijalankan di stub); diverifikasi statis lewat test kontrak, dry-run oleh pemilik |

**0001 (undangan survei per kunjungan selesai):** tabel `survei_undangan` (`kunjungan_id` unik, `token` unik 64 heksadesimal, `unit` `layanan`/`fo`, `kedaluwarsa_pada`, `diisi_pada`, `saran_dikirim`, `pengaduan_dikirim`; RLS aktif TANPA policy, hak dicabut dari PUBLIC/anon/authenticated); `ensure_undangan(uuid)` idempoten (service_role; `ON CONFLICT (kunjungan_id) DO NOTHING`, batas `selesai_at` + 32 jam tidak pernah bergeser); trigger `trg_kunjungan_selesai_undangan` (`AFTER UPDATE OF status`, klausa `WHEN` hanya saat status BERUBAH menjadi `selesai`; kunjungan lama tidak di-backfill); `ambil_qr_survei(uuid)` (authenticated; penjaga `boleh_kunjungan`, `FORBIDDEN` SQLSTATE 42501; token hanya untuk `belum_diisi`); view `v_survei_status` (tanpa token, tanpa `security_invoker`, disaring `boleh_kunjungan`, ditambah `security_barrier`; GRANT SELECT authenticated). Tanpa DML, tanpa mengubah objek lama.

```
node scripts/apply-migration.mjs supabase/migrations/202611020001_survei_undangan.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202611020001_survei_undangan.sql --atomic
```

Uji: kontrak statis `supabase/migrations/survei_undangan.test.ts`; perilaku `node scripts/lokal/skenario-survei-undangan.mjs` (PGlite; tidak masuk `npm test`). Migrasi 0002-0004 menambah baris pada tabel di atas.

**0002 (jawaban survei):** `skm_respons` + `u10_transparansi`/`u11_integritas` (CHECK 1-4, boleh kosong), `versi`, `sumber` (`form_lama`/`wizard`/`impor`), `unit` (`layanan`/`fo`/`tidak_diketahui`), `jenis_kelamin`, `pendidikan`; constraint `skm_respons_wizard_kunjungan_versi_check` (jawaban wizard wajib `kunjungan_id` dan `versi = 2`; konsekuensinya menghapus kunjungan yang punya jawaban wizard ditolak 23514); satu UPDATE menandai baris lama ber-`layanan_id` sebagai `unit = layanan`; tabel `spak_respons` (5 butir, CHECK 1-6; hanya admin/front_office membaca, tanpa tulis dari klien); `hitung_ikm` diganti (rata-rata unsur terisi x 25; baris 9 unsur lama menghasilkan nilai yang sama persis; penyebut numerik `9.0`); `ringkasan_ikm`, `ringkasan_spak`, `ringkasan_response_rate` (periode tanggal WIB; Front Office dan "Tidak terklasifikasi" dipisah; hanya `ringkasan_ikm` boleh dipanggil petugas); `v_skm_petugas` + `u10`/`u11` di akhir. Tanpa DROP/DELETE pada objek lama; policy dan trigger `skm_respons` tidak diubah.

```
node scripts/apply-migration.mjs supabase/migrations/202611020002_survei_jawaban.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202611020002_survei_jawaban.sql --atomic
```

Uji: kontrak statis `supabase/migrations/survei_jawaban.test.ts`; perilaku `node scripts/lokal/skenario-survei-jawaban.mjs` (PGlite; tidak masuk `npm test`).

**0003 (RPC publik survei):** `get_survei_context(text)` -> jsonb `{status, unit, layanan_nama, kedaluwarsa_pada}` (`tidak_valid`, `sudah_diisi`, `kedaluwarsa`, `ok`; hanya membaca; tanpa id, token, atau identitas pengunjung) dan `kirim_survei(text, jsonb, jsonb)` -> text `submitted`/`invalid`/`expired`/`duplicate`/`not_found` (satu transaksi: validasi payload dulu, kunci undangan `FOR UPDATE`, lalu `duplicate`, `expired`, status kunjungan, kemudian `INSERT` `spak_respons` dan `skm_respons` (`sumber` `wizard`, versi 2) dan `diisi_pada = now()` dalam satu blok yang menangkap hanya `unique_violation`). Kedua fungsi `SECURITY DEFINER`, `search_path = pg_catalog, public`, `REVOKE` dari `PUBLIC`/`anon`/`authenticated` lalu `GRANT EXECUTE` hanya ke `anon` dan `authenticated`; sengaja `VOLATILE` agar PostgREST hanya mengekspos lewat POST (token tidak masuk URL/log). Batas kedaluwarsa `now() >= kedaluwarsa_pada` (tepat di batas = kedaluwarsa), jam hanya dari database. Bilangan bulat bertulisan lain (`3.0`, `1e0`) diterima dan disimpan sebagai bilangan bulat; `3.5`, `"3"`, `null`, kunci asing/kurang, SPAK di atas 6, dan SKM di atas 4 ditolak `invalid`. Tanpa objek tabel baru dan tanpa DML pada data yang ada.

```
node scripts/apply-migration.mjs supabase/migrations/202611020003_survei_rpc.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202611020003_survei_rpc.sql --atomic
```

Uji: kontrak statis `supabase/migrations/survei_rpc.test.ts`; perilaku `node scripts/lokal/skenario-survei-rpc.mjs` (PGlite; tidak masuk `npm test`).

**0004 (email/push survei memakai tautan undangan):** `notify_kunjungan_status()` diganti dengan `CREATE OR REPLACE` penuh dari versi 0007. HANYA cabang `selesai` yang berubah: memanggil `ensure_undangan(NEW.id)` (idempoten), membaca token undangan, lalu memakai `<public_url>/survei/<token>` pada isi email, isi push, dan `payload.url` (bukan tautan lama berbasis `qr_token`); tanpa token tidak ada notifikasi. Signature, atribut (`SECURITY DEFINER`, `search_path`), `REVOKE`, cabang reservasi, judul/jenis notifikasi, dan trigger `trg_notify_kunjungan_status` (tidak dibuat ulang) identik dengan 0007. Tautan lama tetap berfungsi untuk email yang sudah terkirim.

```
node scripts/apply-migration.mjs supabase/migrations/202611020004_survei_notifikasi.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202611020004_survei_notifikasi.sql --atomic
```

Uji: kontrak statis `supabase/migrations/survei_notifikasi.test.ts` (membandingkan teks fungsi baru dengan 0007; rollback = salinan 0007 karakter demi karakter). Tidak ada skenario PGlite: fungsi memanggil `queue_notifikasi`, `site_settings`, dan `pengunjung` yang tidak ada di stub.

```markdown
## Data walk-in lengkap (0014)

| Versi | Berkas | Prasyarat | Rollback | Status |
|---|---|---|---|---|
| 202610140014 | `202610140014_walkin_data_lengkap.sql` | 0013 (penanda komentar `boleh_penanganan`) + 0012 (`hari_tanpa_layanan`) + `fo_mulai_kunjungan` (0004) — penjaga `PRASYARAT` | `docs/rollback-walkin-data-lengkap-202610140014.sql` (PERTAMA dalam urutan rollback; memulihkan `fo_mulai_kunjungan` persis versi 0012 dan menghapus komentar) | **DITERAPKAN 2026-10-14 malam (atomik); klien baru di-deploy lebih dulu (PR #12), ledger terisi** |

Permintaan CEO 2026-10-14: pendaftaran walk-in FO memuat SEMUA field wajib dan tervalidasi (HP dan email diperiksa).
Hanya `fo_mulai_kunjungan` yang diganti (CREATE OR REPLACE penuh dari versi 0012); yang berubah HANYA normalisasi input
dan blok validasi. Signature, atribut, hak EXECUTE (tanpa GRANT/REVOKE; ACL 0004 dipertahankan), penjaga sesi,
idempotensi `client_request_id` (diperiksa sebelum validasi), aturan `p_pengunjung_id`, jam tutup, INSERT, dan balasan
tidak berubah. Tanpa DML: data kunjungan lama tidak disentuh. Aturan:

- nama: spasi dirapatkan + trim; 3–100; `^[[:alpha:]][[:alpha:] .,'’-]*# Database Migrations

## Baseline Fresh-Only

Direktori `supabase/migrations/` berisi lima migrasi final-state untuk proyek yang belum pernah dideploy:

1. `202607140001_extensions_and_preflight.sql`: ekstensi dan pemeriksaan prasyarat.
2. `202607140002_core_schema.sql`: layanan, akun individual, pengunjung, konten, absensi, dan visit spine.
3. `202607140003_feature_schema.sql`: chat, FAQ/AI, UMKM, investasi, rate limit, audit/consent, SKM, dan notifikasi.
4. `202607140004_security_and_automation.sql`: helper, RLS, storage, dan trigger.
5. `202607140005_views_and_jobs.sql`: public projections, estimasi antrean, dan jadwal `pg_cron`.

Baseline ini menggantikan histori pengembangan `001` sampai `038`. Baseline hanya boleh diterapkan ke database kosong. Git history adalah arsip histori SQL; jangan menyalin migrasi lama kembali ke direktori aktif.

## Apply Dengan CLI

Dengan Supabase CLI `2.107.0`, terapkan seluruh baseline dan production seed ke proyek fresh yang sudah ditautkan dengan satu perintah:

```bash
supabase db push --include-all --include-seed
```

Untuk reset database lokal dan menerapkan migrasi beserta `supabase/seed.sql`:

```bash
supabase db reset
```

Flag `--include-all` dan `--include-seed` diverifikasi melalui `supabase db push --help`. Jangan menempel SQL secara manual di Dashboard atau SQL Editor. CLI menjaga urutan, pencatatan versi, dan hasil yang dapat direproduksi.

> Bagian ini hanya untuk proyek KOSONG. Untuk database produksi yang sekarang berjalan JANGAN menjalankan `supabase db push`: ledger produksi belum lengkap, lihat bagian "Ledger migrasi produksi" di bawah.

## Seed Policy

`supabase/seed.sql` hanya berisi sembilan layanan final dan konfigurasi/konten awal yang aman untuk produksi. File ini tidak membuat akun Auth, kredensial, nomor WhatsApp palsu, maupun data demo.

`supabase/seed-demo.sql` bersifat eksplisit untuk development/staging. Jangan jalankan file tersebut di produksi dan jangan pindahkan isinya ke migrasi atau production seed.

## Setelah Deploy Pertama

Setelah baseline pertama kali diterapkan ke environment mana pun, kelima file baseline bersifat immutable. Semua perubahan schema berikutnya wajib dibuat sebagai forward migration baru dengan timestamp lebih besar. Jangan mengedit, mengganti nama, menghapus, atau squash baseline yang sudah diterapkan.

## Gate 1B (pre-deploy baseline hardening)

Sebelum deploy pertama, baseline diedit in-place (bukan forward migration ke-6) untuk:

- `consent_log_insert_own` ownership binding (`subjek_ref = auth.uid()` atau pengunjung milik user).
- `audit_change()` hanya menyimpan metadata allowlist (id/status/role/timestamps/actor), bukan full row JSON.
- `notifikasi`: kolom `claim_token`, `claimed_at`, `available_at`, `idempotency_key`, status `processing`, partial unique index, plus RPC `claim_notifikasi` / `complete_notifikasi` (EXECUTE hanya `service_role`).

## Forward Migrations

Setelah baseline, perubahan schema dicat sebagai forward migration:

6. `202607200001_p0_security_governance.sql`: hardening P0 — policy `visit_insert_walk_in` mengikat `pengunjung_id` ke pemilik akun, trigger guard kolom staf `chat_sesi`, policy insert `listing_umkm` dibatasi `draft`/`pending_review` untuk petugas, audit eskalasi role petugas, anti-backdate `absensi_petugas` via trigger (plus status `ditolak`), dead-letter notifikasi `retry_count >= 5`, retensi `chat_ai_log` 90 hari via pg_cron 03:30, RPC publik `get_queue_position(p_qr_token uuid)`, dan trigger notifikasi baru (balasan chat petugas, status inquiry UMKM, konfirmasi reservasi).
7. `202607210001_walkin_kontak_dan_layanan_perizinan.sql`: kolom `visit.kontak_hp` (opsional, diisi petugas saat registrasi walk-in) dan baris layanan baru `Layanan Perizinan DPMPTSP Provinsi Lampung` (tipe `konsultatif`, idempotent via `ON CONFLICT (nama) DO NOTHING`).
8. `202607240001_pengunjung_no_hp.sql`: kolom `pengunjung.no_hp` (opsional) untuk verifikasi kontak di profile gate.

## Menerapkan forward migration ke database yang SUDAH berjalan: mode ATOMIK

`scripts/apply-migration.mjs` punya dua mode:

| Mode | Perintah | Perilaku |
|---|---|---|
| **Atomik (wajib untuk perubahan RBAC/keamanan)** | `node scripts/apply-migration.mjs <file.sql> --atomic` | Satu koneksi `DIRECT_URL`, satu transaksi `BEGIN ... COMMIT`. Galat apa pun -> `ROLLBACK` + exit non-zero. `lock_timeout` 5s, `statement_timeout` 120s. Meminta konfirmasi `TERAPKAN`; tanpa terminal wajib `--yes` eksplisit. |
| Dry-run | `... --atomic --dry-run` | Menjalankan seluruh file lalu `ROLLBACK` (tidak mengubah apa pun, tanpa prompt). |
| Lama (per-statement) | `node scripts/apply-migration.mjs <file.sql>` | Memecah file dan menjalankan satu per satu lewat RPC `exec_sql`. **Tidak atomik**: galat di tengah meninggalkan setengah-terapan. Hindari untuk migrasi yang mengubah policy/fungsi. |

Aturan berkas migrasi untuk mode atomik: tidak boleh memuat `BEGIN`/`COMMIT`/`END`/`ROLLBACK`/`SAVEPOINT`/`RELEASE` tingkat atas
(skrip menolak; deteksi di `scripts/lib/sql-txn.mjs`, diuji di `supabase/migrations/rbac_tahap0_keamanan.test.ts`). Urutkan pernyataan
sehingga perubahan yang bisa memutus alur pengguna (mis. policy `visit`/`kunjungan`) berada PALING AKHIR.

Runbook lengkap RBAC Tahap 0: `docs/RUNBOOK_RBAC_TAHAP0.md`. Tes perilaku (transaksi + ROLLBACK): `npm run test:rls:tahap0`.
Skrip ini menyentuh DB produksi (terapan nyata butuh izin CEO).

## Migrasi forward yang pernah ditulis tetapi belum diterapkan (RIWAYAT; kini tercatat di ledger, lihat status terverifikasi 2026-11-13)

| Versi | Isi | Status | Rollback |
|---|---|---|---|
| `202610130001_faq_umum.sql` | FAQ umum (tanpa layanan): `faq_knowledge_base.layanan_id` boleh NULL (NULL = FAQ umum); policy baru `faq_fo_umum` (Front Office hanya baris umum); `match_faq_teks` dan `match_faq` ikut mencari baris umum (FAQ layanan diutamakan atas FAQ umum pada skor/jarak setara). Spec: `docs/superpowers/specs/2026-10-12-mutasi-tercek-design.md` §3.3. | **DITULIS, BELUM DITERAPKAN ke produksi; menunggu konfirmasi CEO.** | `docs/rollback-faq-umum-202610130001.sql` (menolak `SET NOT NULL` bila masih ada FAQ umum) |
| `202610130002_faq_petugas_hanya_petugas.sql` | Menutup celah RLS FAQ: `faq_petugas_all` dibuat ulang (nama, `FOR ALL`, `TO authenticated` sama) dengan `USING`/`WITH CHECK` `layanan_id = get_my_layanan_id() AND get_my_role() = 'petugas'`. Sebelumnya policy tidak memeriksa peran, sehingga Front Office yang baris `petugas`-nya punya `layanan_id` masih bisa menulis FAQ layanannya dan (bersama `faq_fo_umum`) memindahkan baris antara FAQ umum dan FAQ layanan. Hanya menyentuh policy itu. **Diterapkan SETELAH `202610130001`.** | **DITULIS, BELUM DITERAPKAN ke produksi; menunggu konfirmasi CEO.** | `docs/rollback-faq-petugas-hanya-petugas-202610130002.sql` (memulihkan definisi `202607280003`) |
| `202610140001_sesi_staf.sql` | Sesi tunggal staf (satu akun, tidak boleh login ganda): tabel `sesi_staf` (RLS tanpa policy, klien tanpa akses langsung), pengaturan `sesi_idle_menit` (120) dan `sesi_tunggal_aktif` (**false** sampai cutover), fungsi `sesi_status()`/`sesi_valid()`, RPC `daftarkan_sesi()`/`ping_sesi(boolean)`/`akhiri_sesi()`. Tidak mengubah fungsi/policy/tabel lain; `sesi_valid()` baru dipakai RPC mutasi pada migrasi A3. | **DITERAPKAN ke produksi 2026-10-13** (atas izin CEO; flag `sesi_tunggal_aktif` = false). | `docs/rollback-sesi-staf-202610140001.sql` |
| `202610140002_tiket_kepemilikan.sql` | Kepemilikan tiket layanan (A3, audit T1; aturan CEO "hanya yang memulai boleh menyelesaikan"): RPC `layanan_mulai(uuid)` (guard atomik, `dilayani_oleh` = pemanggil; Admin semua layanan, petugas layanannya, FO ditolak), `layanan_selesai(uuid, text, jsonb)` (hanya pemilik; upsert pendataan dari `finalize_pelayanan` apa adanya), `admin_ambil_alih(uuid, text)` (jalur darurat, alasan wajib, `audit_log`); `finalize_pelayanan` jadi pembungkus; trigger penjaga `trg_guard_visit_transisi_layanan` (UPDATE langsung `visit` ke/dari `dilayani`/`selesai` ditolak `TRANSISI_LEWAT_RPC`); `DROP POLICY tiket_staff_update`; policy draf `pelayanan_*` hanya pemilik (`pemilik_tiket()`); backfill `dilayani_oleh` tiket `dilayani` dari `audit_log`. Semua RPC memanggil `sesi_valid()`. **Diterapkan SETELAH `202610140001` dan klien A2, bersamaan dengan deploy klien A3, di luar jam layanan dan saat tidak ada tiket `dilayani`.** | **DITULIS, BELUM DITERAPKAN ke produksi; menunggu konfirmasi CEO.** | `docs/rollback-tiket-kepemilikan-202610140002.sql` (memulihkan `finalize_pelayanan` 202610010001, `tiket_staff_update` 202607290013, policy draf 202610090001) |
| `202610140003_fo_model_data.sql` | Tahap B model data: `layanan.prefiks_antrean` 2 huruf unik (NOT NULL, CHECK `^[A-Z]{2}$`, backfill OS/NO/BM/BL/BP/IG/JI/MU/SH/SM, auto-generate via trigger); `terbit_tiket` -> tanggal WIB hari ini + format `OS-014`; `kunjungan` (asal `online`, `chat_sesi_id`, `selesai_at` jam server, data pengunjung walk-in, data reservasi, `client_request_id`, `dibuat_oleh`; `kunjungan_staff_update` dicabut); tabel `topik_penanganan` (+ seed FO dan 10 layanan) dan `penanganan` (RLS SELECT saja); `tiket_antrean` (`penanganan_asal_id`, `dialihkan_ke`, status `dikembalikan`/`dialihkan`). **Diterapkan pada jendela cutover Tahap B, SETELAH 202610140002, sebelum 0004/0005.** | **DITULIS, BELUM DITERAPKAN ke produksi; menunggu konfirmasi CEO.** | `docs/rollback-fo-model-data-202610140003.sql` (paling akhir; menghapus tabel/kolom baru; ditolak bila ada data penanganan kecuali `lmh.rollback_paksa`) |
| `202610140004_fo_rpc.sql` | Tahap B RPC: `fo_mulai_kunjungan`, `fo_checkin_reservasi`, `fo_tolak_reservasi`, `fo_selesai`, `fo_eskalasi` (tiket baru + notifikasi petugas), `fo_ambil_dari_kotak_masuk` (atomik), `layanan_kembalikan`, `admin_alihkan` (audit_log), `reservasi_buat`, `reservasi_batalkan`; semua `sesi_valid()`, waktu server. Kontrak UI: `docs/analysis/FO-ESKALASI-KONTRAK-RPC.md`. | **DITULIS, BELUM DITERAPKAN ke produksi; menunggu konfirmasi CEO.** | `docs/rollback-fo-rpc-202610140004.sql` (setelah rollback 0005) |
| `202610140005_fo_selaras_antrean.sql` | Tahap B penyelarasan: `layanan_mulai`/`layanan_selesai` (signature baru `(uuid, text, jsonb, uuid, text)`; topik + catatan wajib untuk tiket hasil eskalasi)/`admin_ambil_alih` menggerakkan tahap `penanganan`; `get_queue_position`, `tandai_tidak_terlayani_akhir_hari`, `tandai_reservasi_no_show`, `rollup_rekap_harian` memahami tiket/reservasi tanpa `visit` dan status baru. Sinkron `visit` A3 dipertahankan (WP-24). | **DITULIS, BELUM DITERAPKAN ke produksi; menunggu konfirmasi CEO.** | `docs/rollback-fo-selaras-antrean-202610140005.sql` (pertama; memulihkan 7 fungsi persis) |
| `202610140006_pernyataan_kebenaran.sql` | Kunci Nama Lengkap pengunjung (C2/K12, keputusan CEO G.3 Opsi A): `pengunjung_profil_lengkap(...)` (definisi "profil lengkap" tanpa NIK), trigger `trg_jaga_nama_pengunjung` (nama tidak bisa diubah pemilik setelah profil lengkap; profil lengkap tidak bisa dikosongkan; dikecualikan service_role/pg_cron dan flag `lmh.ubah_nama`), RPC `ubah_nama_pengunjung(uuid, text, text)` (admin/FO aktif, `sesi_valid()`, alasan wajib, `audit_log`). Tanpa kolom/tabel baru; `consent_log` tidak diubah. Syarat: `202610140001`, `202610080001`, `202610090004`, `202607240001`. **Terapkan SEBELUM deploy klien C2; profil yang sudah lengkap langsung terkunci.** | **DITULIS, BELUM DITERAPKAN ke produksi; menunggu konfirmasi CEO.** | `docs/rollback-pernyataan-kebenaran-202610140006.sql` |
| `202610140007_wp24_akhiri_dual_write.sql` | WP-24 (Gerbang G.1 Opsi A): `visit` menjadi arsip (8 trigger efek DISABLE, `trg_visit_arsip`, policy/hak tulis dicabut, penjaga A3 dihapus); reservasi lama dilengkapi/dibuatkan `kunjungan`; RPC FO/layanan + job akhir hari/no-show tanpa `visit` (`fo_sinkron_visit` dihapus); SKM, notifikasi, response rate, audit, `mv_estimasi_layanan`/`v_antrian_loket`, `jumlah_terdaftar`, `metrik_kepatuhan` pindah ke `kunjungan`/`tiket_antrean`; `skm_respons.kunjungan_id`. Penjaga: prasyarat 0003..0006 + antrean kosong (`CUTOVER_DITOLAK`). | **DITULIS, BELUM DITERAPKAN ke produksi; menunggu konfirmasi CEO.** | `docs/rollback-wp24-akhiri-dual-write-202610140007.sql` (setelah rollback 0008) |
| `202610140008_wp24_tutup_otomatis_retensi.sql` | `batal_karena` += `tidak_ditutup`; `tutup_penanganan_tertinggal()` + job `penanganan_tutup_otomatis` (23:00 WIB); anonimisasi 730 hari mencakup `kunjungan`, `penanganan.catatan`, arsip `visit`. Syarat: 0007. | **DITULIS, BELUM DITERAPKAN ke produksi; menunggu konfirmasi CEO.** | `docs/rollback-wp24-tutup-otomatis-retensi-202610140008.sql` (pertama) |
| `202610140009_chat_online.sql` | Tahap C live chat = layanan online tercatat (K8/K10): `chat_sesi.kunjungan_id`; eskalasi membuat `kunjungan` asal `online` + tahap `penanganan` FO chat `menunggu` (trigger); RPC `chat_ambil` (atomik; petugas layanan boleh ambil langsung sebelum FO; Admin ambil alih + alasan + audit), `chat_teruskan` (handoff tanpa tiket + notifikasi petugas), `chat_selesai` (topik + catatan wajib, pesan penutup `penutup_survei`); penjaga `CHAT_HARUS_RPC` atas kolom staf `chat_sesi`; `boleh_penanganan`/`boleh_kunjungan` + cabang chat petugas; backfill sesi `eskalasi`/`aktif`. Syarat: 0003-0005. **Terapkan bersamaan dengan klien Tahap C; route lama `/api/chat/sesi` ditolak setelahnya.** | **DITULIS, BELUM DITERAPKAN ke produksi; menunggu konfirmasi CEO.** | `docs/rollback-chat-online-202610140009.sql` (sebelum rollback 0005) |
| `202610140011_pendataan_wajib.sql` | Tahap C3 (G.5): Pendataan semua field wajib. `pendataan_validasi_payload` (`INVALID_PAYLOAD`) dipanggil `layanan_selesai` (salinan persis 0007 + validasi); CHECK `tipe_pelaku_usaha`/`skala_usaha` dilonggarkan (+ opsi "tidak berlaku"). Penjaga: 0007 harus sudah diterapkan. Data lama tidak disentuh. | **DITULIS, BELUM DITERAPKAN ke produksi; menunggu konfirmasi CEO.** | `docs/rollback-pendataan-wajib-202610140011.sql` |

Cara menerapkan `202610130001_faq_umum.sql` (menyentuh DB produksi via `.env.local`; hanya setelah konfirmasi CEO). Berkas ini **mengubah policy dan fungsi, jadi WAJIB `--atomic`**: tanpa `--atomic`, `scripts/apply-migration.mjs` menolaknya (lihat komentar skrip itu dan `scripts/lib/sql-txn.mjs`).

```bash
node scripts/apply-migration.mjs supabase/migrations/202610130001_faq_umum.sql --atomic --dry-run   # jalankan lalu ROLLBACK
node scripts/apply-migration.mjs supabase/migrations/202610130001_faq_umum.sql --atomic             # terapkan sungguhan
```

Migrasi ini idempoten dan tidak mengubah baris data. Sebelum fitur FAQ umum dipakai di UI, kode publik/admin yang menyaring `layanan_id` juga perlu disesuaikan (lihat `docs/analysis/DB-CHANGES.md`, entri `202610130001_faq_umum`).

Cara menerapkan `202610130002_faq_petugas_hanya_petugas.sql` (menyentuh DB produksi; hanya setelah konfirmasi CEO). Mengubah policy, jadi WAJIB `--atomic`. Terapkan **sesudah** `202610130001_faq_umum.sql`:

```bash
node scripts/apply-migration.mjs supabase/migrations/202610130002_faq_petugas_hanya_petugas.sql --atomic --dry-run   # jalankan lalu ROLLBACK
node scripts/apply-migration.mjs supabase/migrations/202610130002_faq_petugas_hanya_petugas.sql --atomic             # terapkan sungguhan
```

Cara menerapkan `202610140001_sesi_staf.sql` (menyentuh DB produksi; hanya setelah konfirmasi CEO). Membuat fungsi, jadi WAJIB `--atomic`:

```bash
node scripts/apply-migration.mjs supabase/migrations/202610140001_sesi_staf.sql --atomic --dry-run   # jalankan lalu ROLLBACK
node scripts/apply-migration.mjs supabase/migrations/202610140001_sesi_staf.sql --atomic             # terapkan sungguhan
```

> **PERINGATAN FLAG `sesi_tunggal_aktif`.** Nilainya `false` (masa transisi) setelah migrasi diterapkan. Urutan benar: terapkan migrasi ini -> deploy klien sesi tunggal (A2) -> terapkan migrasi RPC mutasi (A3) -> beri waktu staf login ulang -> baru ubah flag ke `true` (oleh Admin, terjadwal). Bila flag `true` sebelum klien A2 ter-deploy, SEMUA staf ditolak RPC mutasi karena tak ada yang mendaftar sesi. Klaim `session_id` di JWT proyek ini belum dibuktikan langsung (hanya dari dokumentasi Supabase); buktikan saat uji A2 dengan membandingkan `session_id` sebelum dan sesudah penyegaran token.

Cara menerapkan `202610140002_tiket_kepemilikan.sql` (menyentuh DB produksi; hanya setelah konfirmasi CEO). Membuat fungsi, trigger, dan policy, jadi WAJIB `--atomic`:

```bash
node scripts/apply-migration.mjs supabase/migrations/202610140002_tiket_kepemilikan.sql --atomic --dry-run   # jalankan lalu ROLLBACK
node scripts/apply-migration.mjs supabase/migrations/202610140002_tiket_kepemilikan.sql --atomic             # terapkan sungguhan
```

> **PERINGATAN A3 (kepemilikan tiket).** Urutan: `202610140001_sesi_staf` -> deploy klien A2 -> migrasi ini **bersamaan** dengan deploy halaman antrean baru (A3). Terapkan di luar jam layanan dan saat tidak ada tiket `dilayani` hari itu. Halaman antrean versi lama yang masih terbuka akan menerima `TRANSISI_LEWAT_RPC` saat menekan Mulai/Selesai dan harus dimuat ulang. Trigger penjaga juga menolak UPDATE langsung `visit` dari koneksi pemilik DB: `scripts/selftest-wp21.mjs`, `scripts/test-rbac-tahap0.mjs`, dan `scripts/test-rbac-tahap1.mjs` (bagian lifecycle/finalize dan draf pendataan pada tiket `menunggu`) perlu disesuaikan sebelum dijalankan lagi terhadap DB yang sudah memuat migrasi ini. Uji perilaku khusus A3 (transaksi di-ROLLBACK): `scripts/test-tiket-kepemilikan.mjs`.

Cara menerapkan Tahap B (menyentuh DB produksi; hanya setelah konfirmasi CEO; jendela cutover di luar jam layanan dengan antrean kosong). Ketiganya membuat fungsi/policy, jadi WAJIB `--atomic`, berurutan:

```bash
node scripts/apply-migration.mjs supabase/migrations/202610140003_fo_model_data.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610140003_fo_model_data.sql --atomic
node scripts/apply-migration.mjs supabase/migrations/202610140004_fo_rpc.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610140004_fo_rpc.sql --atomic
node scripts/apply-migration.mjs supabase/migrations/202610140005_fo_selaras_antrean.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610140005_fo_selaras_antrean.sql --atomic
```

> **PERINGATAN Tahap B.** (1) Dry-run 0004 dan 0005 hanya bermakna bila 0003 (dan 0004) sudah ada; dry-run berurutan terpisah akan gagal di penjaga prasyarat. Untuk pratinjau gabungan pakai `scripts/test-fo-eskalasi.mjs` (ketiganya di satu transaksi yang di-ROLLBACK). (2) Deploy klien Tahap B bersamaan: Kelola Layanan (prefiks 2 huruf), halaman FO (kotak masuk, penanganan, eskalasi), scan QR (`fo_checkin_reservasi`), `me/reservasi` (`reservasi_buat`), antrean petugas (`layanan_selesai` + topik/catatan, `layanan_kembalikan`), Admin (`admin_alihkan`). (3) WP-24 (mematikan dual-write `visit`) ditulis sebagai 0007/0008 (lihat di bawah); selama 0007 belum diterapkan, SKM/notifikasi/estimasi untuk kunjungan baru tanpa `visit` belum berjalan. (4) Rollback urutan terbalik: 0005 -> 0004 -> 0003.

Cara menerapkan 0007, 0008, 0009, dan 0011 (menyentuh DB produksi; hanya setelah konfirmasi CEO; di luar jam layanan dengan antrean kosong). Semuanya WAJIB `--atomic`, selalu `--dry-run` dulu. Dry-run tunggal hanya bermakna bila prasyaratnya sudah terpasang (penjaga `PRASYARAT` menolak di produksi saat ini, ROLLBACK, tidak mengubah apa pun):

```bash
node scripts/apply-migration.mjs supabase/migrations/202610140007_wp24_akhiri_dual_write.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610140007_wp24_akhiri_dual_write.sql --atomic
node scripts/apply-migration.mjs supabase/migrations/202610140008_wp24_tutup_otomatis_retensi.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610140008_wp24_tutup_otomatis_retensi.sql --atomic
node scripts/apply-migration.mjs supabase/migrations/202610140009_chat_online.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610140009_chat_online.sql --atomic
node scripts/apply-migration.mjs supabase/migrations/202610140011_pendataan_wajib.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610140011_pendataan_wajib.sql --atomic
```

Pratinjau gabungan sebelum 0003-0005 diterapkan (satu transaksi, selalu ROLLBACK; skrip menolak jam layanan Senin-Jumat 07:00-16:59 WIB): `node scripts/test-chat-online.mjs --pre 0002 --pre 0003 --pre 0004 --pre 0005 --apply 202610140009_chat_online.sql` (path lengkap per berkas) dan `scripts/test-wp24.mjs` (lihat `docs/RUNBOOK_FO_ESKALASI.md`).

### URUTAN TERAPAN (satu jendela cutover) dan larangan

Status per 2026-10-14: hanya `202610140001` yang DITERAPKAN; `0002`-`0009`, `0011`, `0012`, dan `0013` DITULIS, BELUM DITERAPKAN. Nomor `0010` tidak dipakai (tidak ada berkasnya).

```
0002 -> 0003 -> 0004 -> 0005 -> 0006 -> 0007 -> 0008 -> 0009 -> 0011 -> 0012 -> 0013
```

- Rollback = urutan terbalik: 0013 -> 0012 -> 0011 -> 0009 -> 0008 -> 0007 -> 0006 -> 0005 -> 0004 -> 0003 -> 0002 (0009 sebelum 0005; 0008 sebelum 0007; 0007 setelah 0008 dan sebelum 0006/0005/0004/0003/0002).
- **DILARANG menerapkan ulang 0004 atau 0005 SETELAH 0007 diterapkan.** Keduanya `CREATE OR REPLACE` fungsi yang oleh 0007 sudah diganti dengan versi tanpa `visit`; menjalankannya lagi menimpa versi 0007 dengan versi lama yang masih menulis/mengunci `visit` (kini arsip, ditolak `VISIT_ARSIP`), sehingga RPC FO/layanan dan job akhir hari/no-show rusak. Hal yang sama untuk 0003 dan 0002 (penjaga/DROP/policy yang sudah ditimpa). Berkas 0002-0006 hanya dijalankan ulang bila rollback 0007 dilakukan lebih dulu. Skrip uji (`scripts/test-fo-eskalasi.mjs`, `test-chat-online.mjs`, `test-wp24.mjs`) hanya memakai transaksi ROLLBACK, sehingga aman.
- 0011 hanya SETELAH 0007 (penjaga membaca `visit_arsip_jaga()`; bila dijalankan sebelum 0007, `layanan_selesai` ditimpa lagi oleh 0007 dan validasi hilang).
- 0007 menolak (`CUTOVER_DITOLAK`) bila ada tiket `menunggu`/`dipanggil` hari ini: terapkan setelah antrean kosong (Jumat setelah 16:00 WIB atau akhir pekan, Gerbang G.6), bersamaan dengan deploy klien. Muat ulang skema PostgREST setelah setiap migrasi.
- Setelah migrasi diterapkan lewat `scripts/apply-migration.mjs`, ledger `supabase_migrations.schema_migrations` TIDAK ikut tercatat; catat kemudian lewat `scripts/fill-migration-ledger.mjs` (izin CEO).
- Urutan lengkap, rollback, dan verifikasi pasca: `docs/RUNBOOK_FO_ESKALASI.md`.

> **PERINGATAN URUTAN DEPLOY.** Menu "Kelola FAQ" untuk Front Office sudah dibuka di `src/lib/admin-nav.ts`. Urutan yang benar: `202610130001` -> `202610130002` -> **baru** deploy kode UI FO. Bila kode di-deploy SEBELUM kedua migrasi diterapkan, FO yang menyimpan FAQ umum gagal (INSERT `layanan_id NULL` melanggar `NOT NULL`, karena `202610130001` belum melonggarkannya); bila hanya `202610130002` yang belum, FO ber-layanan masih dapat menulis FAQ layanannya dan memindahkan baris. Migrasi idempoten dan tidak mengubah baris data.

## Perbaikan temuan review (0012) dan perubahan in-place 0009

### Baris tabel urutan terapan

| Versi | Berkas | Prasyarat | Rollback | Status |
|---|---|---|---|---|
| 202610140012 | `202610140012_perbaikan_review.sql` | 0011 (+0009, 0007, pg_cron, tabel `hari_libur`) — penjaga `PRASYARAT` | `docs/rollback-perbaikan-review-202610140012.sql` (setelah rollback 0013; menolak selama penanda 0013 ada) | ditulis, belum diterapkan |

Urutan cutover menjadi `0002 -> ... -> 0008 -> 0009 -> 0011 -> 0012 -> 0013`. Urutan rollback: `0013 -> 0012 -> 0011 -> 0009 -> 0008 -> 0007 -> ...` (0013: lihat bagian "Keterbukaan data antar Front Office (0013)").

### Catatan perubahan in-place 202610140012 (belum diterapkan; keputusan CEO 2026-10-14)

`202610140012_perbaikan_review.sql` DIUBAH in-place (diizinkan karena belum diterapkan di produksi; entri manifest dihapus lalu diregenerasi dengan `node scripts/gen-migration-manifest.mjs`):
- #1 `layanan_selesai`: pengecualian "Admin pengambil alih menutup tanpa form" dan audit `layanan_selesai_tanpa_pendataan` DIHAPUS; kewajiban form berlaku untuk semua peran. Tiket macet tanpa data hanya ditutup jalur otomatis `tutup_penanganan_tertinggal` (0008, 23:00 WIB).
- #13 baru (hari tanpa pelayanan = Sabtu/Minggu/`hari_libur`): fungsi `hari_tanpa_layanan(date)`; `chat_ambil`/`chat_teruskan` menolak `HARI_TANPA_LAYANAN`; trigger eskalasi chat (`chat_sesi_eskalasi_kunjungan`, `chat_pesan_eskalasi_kunjungan`) tidak mencatat kunjungan pada hari itu. Fungsi 0009 itu di-`CREATE OR REPLACE` penuh di 0012 (berkas 0009 TIDAK diubah); rollback 0012 memulihkannya persis dari 0009 lalu `DROP FUNCTION hari_tanpa_layanan(date)`.
- Uji perilaku: `scripts/test-perbaikan-review.mjs` seksi 2 (Admin pengambil alih wajib form, jalur otomatis) dan seksi 9 (#13; menandai hari ini sebagai `hari_libur` di dalam savepoint) — **belum dijalankan** (hanya di luar jam layanan). `scripts/test-chat-online.mjs` kini berhenti pada Sabtu/Minggu/hari libur bila 0012 sudah terpasang (jalankan pada hari kerja setelah 17:00 WIB).
- Klien: `/chat`, `/admin/chat`, `/api/chat/ai` menilai hari sendiri dari tabel `hari_libur` (tidak memanggil `hari_tanpa_layanan`), jadi aman di-deploy sebelum/sesudah 0012; tanpa 0012 hanya penegakan DB yang belum ada.

### Catatan perubahan in-place 202610140009 (belum diterapkan)

`202610140009_chat_online.sql` DIUBAH in-place (diizinkan karena belum diterapkan; hanya trigger dan backfill):
- trigger `trg_chat_sesi_eskalasi_kunjungan` kini mensyaratkan minimal satu pesan pengunjung;
- trigger baru `trg_chat_pesan_eskalasi_kunjungan` (AFTER INSERT `chat_pesan`, pengirim `pengunjung`) + fungsi `chat_pesan_eskalasi_kunjungan()`;
- backfill hanya sesi `eskalasi`/`aktif` yang punya pesan pengunjung dan aktivitas terakhir <= 24 jam.
Entri manifest 0009 dihapus lalu diregenerasi (`node scripts/gen-migration-manifest.mjs`); hash baru `ac5602d8...b932ff`. Rollback 0009 ikut diperbarui (drop trigger/fungsi baru + penjaga 0012). Uji perilaku `scripts/test-chat-online.mjs` (lolos 99/99 pada versi lama 2026-10-14 06:14 WIB) **wajib diulang**; skrip sudah disesuaikan.

### Larangan (tambahkan ke bagian larangan)

- JANGAN menerapkan ulang 202610140004 atau 202610140005 setelah 0007: menimpa fungsi versi 0007/0011/0012 tanpa galat. Bila terlanjur, terapkan ulang 0007 -> 0008 -> 0009 -> 0011 -> 0012 (idempoten). 0004/0005 tidak diberi penjaga (biaya: hash manifest berubah); ditegakkan lewat runbook.
- Penjaga urutan rollback (DO di awal berkas): rollback 0011, 0009, 0007 menolak bila 0012 masih ada; rollback 0007 juga menolak bila 0011 masih ada; rollback 0012 menolak bila 0011/0009 sudah tidak ada.

### Perintah

```
node scripts/apply-migration.mjs supabase/migrations/202610140012_perbaikan_review.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610140012_perbaikan_review.sql --atomic
```

Dry-run terhadap produksi 2026-10-14 (siang, read-only, di-ROLLBACK): berhenti di penjaga `PRASYARAT: 202610140011_pendataan_wajib belum diterapkan` (benar). Dry-run 0009 (setelah diubah): berhenti di `PRASYARAT: tabel penanganan/topik_penanganan belum ada` (benar).

## Keterbukaan data antar Front Office (0013)

| Versi | Berkas | Prasyarat | Rollback | Status |
|---|---|---|---|---|
| 202610140013 | `202610140013_fo_keterbukaan_data.sql` | 0012 (`hari_tanpa_layanan`) + 0009 (`chat_buat_kunjungan`) + 0003 (`penanganan`, `boleh_penanganan`) — penjaga `PRASYARAT` | `docs/rollback-fo-keterbukaan-data-202610140013.sql` (PERTAMA dalam urutan rollback; memulihkan `boleh_penanganan` persis versi 0009) | **DITULIS, BELUM DITERAPKAN ke produksi; menunggu konfirmasi CEO** |

Keputusan CEO 2026-10-14 (keterbukaan data antar FO): semua FO membaca semua `penanganan` (tahap `fo` dan `layanan`, semua tanggal). Hanya `boleh_penanganan` (cabang `front_office` = `RETURN true`) yang diganti; cabang lain identik 0009; tanpa policy/GRANT/DML baru; tabel `penanganan` tetap baca-saja bagi klien (tulis hanya RPC pemilik tahap). Tabel lain (`kunjungan`, `tiket_antrean`, `pelayanan_*`, `petugas`) sudah terbuka untuk FO sebelum ini dan tidak diubah. Penanda: komentar fungsi `boleh_penanganan` memuat `202610140013` (dipakai penjaga rollback 0012). Rincian akses sebelum/sesudah: `docs/analysis/04-RBAC-MATRIX.md` §6.4. Pilihan berkas baru (bukan in-place 0012): satu keputusan akses yang berdiri sendiri, bisa di-rollback terpisah dari perbaikan review; 0012 tidak diubah (hanya rollback 0012 mendapat penjaga baru).

```
node scripts/apply-migration.mjs supabase/migrations/202610140013_fo_keterbukaan_data.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610140013_fo_keterbukaan_data.sql --atomic
```

Dry-run terhadap produksi 2026-10-14 (read-only, di-ROLLBACK): berhenti di `PRASYARAT: tabel penanganan / boleh_penanganan belum ada (202610140003_fo_model_data)` (benar). Dry-run kedua rollback (0013 dan 0012 yang diberi penjaga baru) juga berhenti di penjaganya masing-masing tanpa perubahan. Klien (rekap tanpa batas "milik sendiri", kolom Front Office) aman di-deploy sebelum/sesudah 0013: tanpa 0013 RLS lama hanya membuat data FO tidak lengkap, tidak bocor. Uji perilaku: `scripts/test-fo-keterbukaan.mjs` (**belum dijalankan**; hanya di luar jam layanan; skrip menolak Senin-Jumat 07:00-16:59 WIB).

; minimal 3 huruf (DETAIL `nama`).
- asal/instansi: trim; 3–120; minimal 3 karakter selain spasi (DETAIL `asal_instansi`).
- HP WAJIB: non-digit dibuang, awalan 62/+62 → 0, valid `^08[1-9][0-9]{7,10}# Database Migrations

## Baseline Fresh-Only

Direktori `supabase/migrations/` berisi lima migrasi final-state untuk proyek yang belum pernah dideploy:

1. `202607140001_extensions_and_preflight.sql`: ekstensi dan pemeriksaan prasyarat.
2. `202607140002_core_schema.sql`: layanan, akun individual, pengunjung, konten, absensi, dan visit spine.
3. `202607140003_feature_schema.sql`: chat, FAQ/AI, UMKM, investasi, rate limit, audit/consent, SKM, dan notifikasi.
4. `202607140004_security_and_automation.sql`: helper, RLS, storage, dan trigger.
5. `202607140005_views_and_jobs.sql`: public projections, estimasi antrean, dan jadwal `pg_cron`.

Baseline ini menggantikan histori pengembangan `001` sampai `038`. Baseline hanya boleh diterapkan ke database kosong. Git history adalah arsip histori SQL; jangan menyalin migrasi lama kembali ke direktori aktif.

## Apply Dengan CLI

Dengan Supabase CLI `2.107.0`, terapkan seluruh baseline dan production seed ke proyek fresh yang sudah ditautkan dengan satu perintah:

```bash
supabase db push --include-all --include-seed
```

Untuk reset database lokal dan menerapkan migrasi beserta `supabase/seed.sql`:

```bash
supabase db reset
```

Flag `--include-all` dan `--include-seed` diverifikasi melalui `supabase db push --help`. Jangan menempel SQL secara manual di Dashboard atau SQL Editor. CLI menjaga urutan, pencatatan versi, dan hasil yang dapat direproduksi.

> Bagian ini hanya untuk proyek KOSONG. Untuk database produksi yang sekarang berjalan JANGAN menjalankan `supabase db push`: ledger produksi belum lengkap, lihat bagian "Ledger migrasi produksi" di bawah.

## Seed Policy

`supabase/seed.sql` hanya berisi sembilan layanan final dan konfigurasi/konten awal yang aman untuk produksi. File ini tidak membuat akun Auth, kredensial, nomor WhatsApp palsu, maupun data demo.

`supabase/seed-demo.sql` bersifat eksplisit untuk development/staging. Jangan jalankan file tersebut di produksi dan jangan pindahkan isinya ke migrasi atau production seed.

## Setelah Deploy Pertama

Setelah baseline pertama kali diterapkan ke environment mana pun, kelima file baseline bersifat immutable. Semua perubahan schema berikutnya wajib dibuat sebagai forward migration baru dengan timestamp lebih besar. Jangan mengedit, mengganti nama, menghapus, atau squash baseline yang sudah diterapkan.

## Gate 1B (pre-deploy baseline hardening)

Sebelum deploy pertama, baseline diedit in-place (bukan forward migration ke-6) untuk:

- `consent_log_insert_own` ownership binding (`subjek_ref = auth.uid()` atau pengunjung milik user).
- `audit_change()` hanya menyimpan metadata allowlist (id/status/role/timestamps/actor), bukan full row JSON.
- `notifikasi`: kolom `claim_token`, `claimed_at`, `available_at`, `idempotency_key`, status `processing`, partial unique index, plus RPC `claim_notifikasi` / `complete_notifikasi` (EXECUTE hanya `service_role`).

## Forward Migrations

Setelah baseline, perubahan schema dicat sebagai forward migration:

6. `202607200001_p0_security_governance.sql`: hardening P0 — policy `visit_insert_walk_in` mengikat `pengunjung_id` ke pemilik akun, trigger guard kolom staf `chat_sesi`, policy insert `listing_umkm` dibatasi `draft`/`pending_review` untuk petugas, audit eskalasi role petugas, anti-backdate `absensi_petugas` via trigger (plus status `ditolak`), dead-letter notifikasi `retry_count >= 5`, retensi `chat_ai_log` 90 hari via pg_cron 03:30, RPC publik `get_queue_position(p_qr_token uuid)`, dan trigger notifikasi baru (balasan chat petugas, status inquiry UMKM, konfirmasi reservasi).
7. `202607210001_walkin_kontak_dan_layanan_perizinan.sql`: kolom `visit.kontak_hp` (opsional, diisi petugas saat registrasi walk-in) dan baris layanan baru `Layanan Perizinan DPMPTSP Provinsi Lampung` (tipe `konsultatif`, idempotent via `ON CONFLICT (nama) DO NOTHING`).
8. `202607240001_pengunjung_no_hp.sql`: kolom `pengunjung.no_hp` (opsional) untuk verifikasi kontak di profile gate.

## Menerapkan forward migration ke database yang SUDAH berjalan: mode ATOMIK

`scripts/apply-migration.mjs` punya dua mode:

| Mode | Perintah | Perilaku |
|---|---|---|
| **Atomik (wajib untuk perubahan RBAC/keamanan)** | `node scripts/apply-migration.mjs <file.sql> --atomic` | Satu koneksi `DIRECT_URL`, satu transaksi `BEGIN ... COMMIT`. Galat apa pun -> `ROLLBACK` + exit non-zero. `lock_timeout` 5s, `statement_timeout` 120s. Meminta konfirmasi `TERAPKAN`; tanpa terminal wajib `--yes` eksplisit. |
| Dry-run | `... --atomic --dry-run` | Menjalankan seluruh file lalu `ROLLBACK` (tidak mengubah apa pun, tanpa prompt). |
| Lama (per-statement) | `node scripts/apply-migration.mjs <file.sql>` | Memecah file dan menjalankan satu per satu lewat RPC `exec_sql`. **Tidak atomik**: galat di tengah meninggalkan setengah-terapan. Hindari untuk migrasi yang mengubah policy/fungsi. |

Aturan berkas migrasi untuk mode atomik: tidak boleh memuat `BEGIN`/`COMMIT`/`END`/`ROLLBACK`/`SAVEPOINT`/`RELEASE` tingkat atas
(skrip menolak; deteksi di `scripts/lib/sql-txn.mjs`, diuji di `supabase/migrations/rbac_tahap0_keamanan.test.ts`). Urutkan pernyataan
sehingga perubahan yang bisa memutus alur pengguna (mis. policy `visit`/`kunjungan`) berada PALING AKHIR.

Runbook lengkap RBAC Tahap 0: `docs/RUNBOOK_RBAC_TAHAP0.md`. Tes perilaku (transaksi + ROLLBACK): `npm run test:rls:tahap0`.
Skrip ini menyentuh DB produksi (terapan nyata butuh izin CEO).

## Migrasi forward yang pernah ditulis tetapi belum diterapkan (RIWAYAT; kini tercatat di ledger, lihat status terverifikasi 2026-11-13)

| Versi | Isi | Status | Rollback |
|---|---|---|---|
| `202610130001_faq_umum.sql` | FAQ umum (tanpa layanan): `faq_knowledge_base.layanan_id` boleh NULL (NULL = FAQ umum); policy baru `faq_fo_umum` (Front Office hanya baris umum); `match_faq_teks` dan `match_faq` ikut mencari baris umum (FAQ layanan diutamakan atas FAQ umum pada skor/jarak setara). Spec: `docs/superpowers/specs/2026-10-12-mutasi-tercek-design.md` §3.3. | **DITULIS, BELUM DITERAPKAN ke produksi; menunggu konfirmasi CEO.** | `docs/rollback-faq-umum-202610130001.sql` (menolak `SET NOT NULL` bila masih ada FAQ umum) |
| `202610130002_faq_petugas_hanya_petugas.sql` | Menutup celah RLS FAQ: `faq_petugas_all` dibuat ulang (nama, `FOR ALL`, `TO authenticated` sama) dengan `USING`/`WITH CHECK` `layanan_id = get_my_layanan_id() AND get_my_role() = 'petugas'`. Sebelumnya policy tidak memeriksa peran, sehingga Front Office yang baris `petugas`-nya punya `layanan_id` masih bisa menulis FAQ layanannya dan (bersama `faq_fo_umum`) memindahkan baris antara FAQ umum dan FAQ layanan. Hanya menyentuh policy itu. **Diterapkan SETELAH `202610130001`.** | **DITULIS, BELUM DITERAPKAN ke produksi; menunggu konfirmasi CEO.** | `docs/rollback-faq-petugas-hanya-petugas-202610130002.sql` (memulihkan definisi `202607280003`) |
| `202610140001_sesi_staf.sql` | Sesi tunggal staf (satu akun, tidak boleh login ganda): tabel `sesi_staf` (RLS tanpa policy, klien tanpa akses langsung), pengaturan `sesi_idle_menit` (120) dan `sesi_tunggal_aktif` (**false** sampai cutover), fungsi `sesi_status()`/`sesi_valid()`, RPC `daftarkan_sesi()`/`ping_sesi(boolean)`/`akhiri_sesi()`. Tidak mengubah fungsi/policy/tabel lain; `sesi_valid()` baru dipakai RPC mutasi pada migrasi A3. | **DITERAPKAN ke produksi 2026-10-13** (atas izin CEO; flag `sesi_tunggal_aktif` = false). | `docs/rollback-sesi-staf-202610140001.sql` |
| `202610140002_tiket_kepemilikan.sql` | Kepemilikan tiket layanan (A3, audit T1; aturan CEO "hanya yang memulai boleh menyelesaikan"): RPC `layanan_mulai(uuid)` (guard atomik, `dilayani_oleh` = pemanggil; Admin semua layanan, petugas layanannya, FO ditolak), `layanan_selesai(uuid, text, jsonb)` (hanya pemilik; upsert pendataan dari `finalize_pelayanan` apa adanya), `admin_ambil_alih(uuid, text)` (jalur darurat, alasan wajib, `audit_log`); `finalize_pelayanan` jadi pembungkus; trigger penjaga `trg_guard_visit_transisi_layanan` (UPDATE langsung `visit` ke/dari `dilayani`/`selesai` ditolak `TRANSISI_LEWAT_RPC`); `DROP POLICY tiket_staff_update`; policy draf `pelayanan_*` hanya pemilik (`pemilik_tiket()`); backfill `dilayani_oleh` tiket `dilayani` dari `audit_log`. Semua RPC memanggil `sesi_valid()`. **Diterapkan SETELAH `202610140001` dan klien A2, bersamaan dengan deploy klien A3, di luar jam layanan dan saat tidak ada tiket `dilayani`.** | **DITULIS, BELUM DITERAPKAN ke produksi; menunggu konfirmasi CEO.** | `docs/rollback-tiket-kepemilikan-202610140002.sql` (memulihkan `finalize_pelayanan` 202610010001, `tiket_staff_update` 202607290013, policy draf 202610090001) |
| `202610140003_fo_model_data.sql` | Tahap B model data: `layanan.prefiks_antrean` 2 huruf unik (NOT NULL, CHECK `^[A-Z]{2}$`, backfill OS/NO/BM/BL/BP/IG/JI/MU/SH/SM, auto-generate via trigger); `terbit_tiket` -> tanggal WIB hari ini + format `OS-014`; `kunjungan` (asal `online`, `chat_sesi_id`, `selesai_at` jam server, data pengunjung walk-in, data reservasi, `client_request_id`, `dibuat_oleh`; `kunjungan_staff_update` dicabut); tabel `topik_penanganan` (+ seed FO dan 10 layanan) dan `penanganan` (RLS SELECT saja); `tiket_antrean` (`penanganan_asal_id`, `dialihkan_ke`, status `dikembalikan`/`dialihkan`). **Diterapkan pada jendela cutover Tahap B, SETELAH 202610140002, sebelum 0004/0005.** | **DITULIS, BELUM DITERAPKAN ke produksi; menunggu konfirmasi CEO.** | `docs/rollback-fo-model-data-202610140003.sql` (paling akhir; menghapus tabel/kolom baru; ditolak bila ada data penanganan kecuali `lmh.rollback_paksa`) |
| `202610140004_fo_rpc.sql` | Tahap B RPC: `fo_mulai_kunjungan`, `fo_checkin_reservasi`, `fo_tolak_reservasi`, `fo_selesai`, `fo_eskalasi` (tiket baru + notifikasi petugas), `fo_ambil_dari_kotak_masuk` (atomik), `layanan_kembalikan`, `admin_alihkan` (audit_log), `reservasi_buat`, `reservasi_batalkan`; semua `sesi_valid()`, waktu server. Kontrak UI: `docs/analysis/FO-ESKALASI-KONTRAK-RPC.md`. | **DITULIS, BELUM DITERAPKAN ke produksi; menunggu konfirmasi CEO.** | `docs/rollback-fo-rpc-202610140004.sql` (setelah rollback 0005) |
| `202610140005_fo_selaras_antrean.sql` | Tahap B penyelarasan: `layanan_mulai`/`layanan_selesai` (signature baru `(uuid, text, jsonb, uuid, text)`; topik + catatan wajib untuk tiket hasil eskalasi)/`admin_ambil_alih` menggerakkan tahap `penanganan`; `get_queue_position`, `tandai_tidak_terlayani_akhir_hari`, `tandai_reservasi_no_show`, `rollup_rekap_harian` memahami tiket/reservasi tanpa `visit` dan status baru. Sinkron `visit` A3 dipertahankan (WP-24). | **DITULIS, BELUM DITERAPKAN ke produksi; menunggu konfirmasi CEO.** | `docs/rollback-fo-selaras-antrean-202610140005.sql` (pertama; memulihkan 7 fungsi persis) |
| `202610140006_pernyataan_kebenaran.sql` | Kunci Nama Lengkap pengunjung (C2/K12, keputusan CEO G.3 Opsi A): `pengunjung_profil_lengkap(...)` (definisi "profil lengkap" tanpa NIK), trigger `trg_jaga_nama_pengunjung` (nama tidak bisa diubah pemilik setelah profil lengkap; profil lengkap tidak bisa dikosongkan; dikecualikan service_role/pg_cron dan flag `lmh.ubah_nama`), RPC `ubah_nama_pengunjung(uuid, text, text)` (admin/FO aktif, `sesi_valid()`, alasan wajib, `audit_log`). Tanpa kolom/tabel baru; `consent_log` tidak diubah. Syarat: `202610140001`, `202610080001`, `202610090004`, `202607240001`. **Terapkan SEBELUM deploy klien C2; profil yang sudah lengkap langsung terkunci.** | **DITULIS, BELUM DITERAPKAN ke produksi; menunggu konfirmasi CEO.** | `docs/rollback-pernyataan-kebenaran-202610140006.sql` |
| `202610140007_wp24_akhiri_dual_write.sql` | WP-24 (Gerbang G.1 Opsi A): `visit` menjadi arsip (8 trigger efek DISABLE, `trg_visit_arsip`, policy/hak tulis dicabut, penjaga A3 dihapus); reservasi lama dilengkapi/dibuatkan `kunjungan`; RPC FO/layanan + job akhir hari/no-show tanpa `visit` (`fo_sinkron_visit` dihapus); SKM, notifikasi, response rate, audit, `mv_estimasi_layanan`/`v_antrian_loket`, `jumlah_terdaftar`, `metrik_kepatuhan` pindah ke `kunjungan`/`tiket_antrean`; `skm_respons.kunjungan_id`. Penjaga: prasyarat 0003..0006 + antrean kosong (`CUTOVER_DITOLAK`). | **DITULIS, BELUM DITERAPKAN ke produksi; menunggu konfirmasi CEO.** | `docs/rollback-wp24-akhiri-dual-write-202610140007.sql` (setelah rollback 0008) |
| `202610140008_wp24_tutup_otomatis_retensi.sql` | `batal_karena` += `tidak_ditutup`; `tutup_penanganan_tertinggal()` + job `penanganan_tutup_otomatis` (23:00 WIB); anonimisasi 730 hari mencakup `kunjungan`, `penanganan.catatan`, arsip `visit`. Syarat: 0007. | **DITULIS, BELUM DITERAPKAN ke produksi; menunggu konfirmasi CEO.** | `docs/rollback-wp24-tutup-otomatis-retensi-202610140008.sql` (pertama) |
| `202610140009_chat_online.sql` | Tahap C live chat = layanan online tercatat (K8/K10): `chat_sesi.kunjungan_id`; eskalasi membuat `kunjungan` asal `online` + tahap `penanganan` FO chat `menunggu` (trigger); RPC `chat_ambil` (atomik; petugas layanan boleh ambil langsung sebelum FO; Admin ambil alih + alasan + audit), `chat_teruskan` (handoff tanpa tiket + notifikasi petugas), `chat_selesai` (topik + catatan wajib, pesan penutup `penutup_survei`); penjaga `CHAT_HARUS_RPC` atas kolom staf `chat_sesi`; `boleh_penanganan`/`boleh_kunjungan` + cabang chat petugas; backfill sesi `eskalasi`/`aktif`. Syarat: 0003-0005. **Terapkan bersamaan dengan klien Tahap C; route lama `/api/chat/sesi` ditolak setelahnya.** | **DITULIS, BELUM DITERAPKAN ke produksi; menunggu konfirmasi CEO.** | `docs/rollback-chat-online-202610140009.sql` (sebelum rollback 0005) |
| `202610140011_pendataan_wajib.sql` | Tahap C3 (G.5): Pendataan semua field wajib. `pendataan_validasi_payload` (`INVALID_PAYLOAD`) dipanggil `layanan_selesai` (salinan persis 0007 + validasi); CHECK `tipe_pelaku_usaha`/`skala_usaha` dilonggarkan (+ opsi "tidak berlaku"). Penjaga: 0007 harus sudah diterapkan. Data lama tidak disentuh. | **DITULIS, BELUM DITERAPKAN ke produksi; menunggu konfirmasi CEO.** | `docs/rollback-pendataan-wajib-202610140011.sql` |

Cara menerapkan `202610130001_faq_umum.sql` (menyentuh DB produksi via `.env.local`; hanya setelah konfirmasi CEO). Berkas ini **mengubah policy dan fungsi, jadi WAJIB `--atomic`**: tanpa `--atomic`, `scripts/apply-migration.mjs` menolaknya (lihat komentar skrip itu dan `scripts/lib/sql-txn.mjs`).

```bash
node scripts/apply-migration.mjs supabase/migrations/202610130001_faq_umum.sql --atomic --dry-run   # jalankan lalu ROLLBACK
node scripts/apply-migration.mjs supabase/migrations/202610130001_faq_umum.sql --atomic             # terapkan sungguhan
```

Migrasi ini idempoten dan tidak mengubah baris data. Sebelum fitur FAQ umum dipakai di UI, kode publik/admin yang menyaring `layanan_id` juga perlu disesuaikan (lihat `docs/analysis/DB-CHANGES.md`, entri `202610130001_faq_umum`).

Cara menerapkan `202610130002_faq_petugas_hanya_petugas.sql` (menyentuh DB produksi; hanya setelah konfirmasi CEO). Mengubah policy, jadi WAJIB `--atomic`. Terapkan **sesudah** `202610130001_faq_umum.sql`:

```bash
node scripts/apply-migration.mjs supabase/migrations/202610130002_faq_petugas_hanya_petugas.sql --atomic --dry-run   # jalankan lalu ROLLBACK
node scripts/apply-migration.mjs supabase/migrations/202610130002_faq_petugas_hanya_petugas.sql --atomic             # terapkan sungguhan
```

Cara menerapkan `202610140001_sesi_staf.sql` (menyentuh DB produksi; hanya setelah konfirmasi CEO). Membuat fungsi, jadi WAJIB `--atomic`:

```bash
node scripts/apply-migration.mjs supabase/migrations/202610140001_sesi_staf.sql --atomic --dry-run   # jalankan lalu ROLLBACK
node scripts/apply-migration.mjs supabase/migrations/202610140001_sesi_staf.sql --atomic             # terapkan sungguhan
```

> **PERINGATAN FLAG `sesi_tunggal_aktif`.** Nilainya `false` (masa transisi) setelah migrasi diterapkan. Urutan benar: terapkan migrasi ini -> deploy klien sesi tunggal (A2) -> terapkan migrasi RPC mutasi (A3) -> beri waktu staf login ulang -> baru ubah flag ke `true` (oleh Admin, terjadwal). Bila flag `true` sebelum klien A2 ter-deploy, SEMUA staf ditolak RPC mutasi karena tak ada yang mendaftar sesi. Klaim `session_id` di JWT proyek ini belum dibuktikan langsung (hanya dari dokumentasi Supabase); buktikan saat uji A2 dengan membandingkan `session_id` sebelum dan sesudah penyegaran token.

Cara menerapkan `202610140002_tiket_kepemilikan.sql` (menyentuh DB produksi; hanya setelah konfirmasi CEO). Membuat fungsi, trigger, dan policy, jadi WAJIB `--atomic`:

```bash
node scripts/apply-migration.mjs supabase/migrations/202610140002_tiket_kepemilikan.sql --atomic --dry-run   # jalankan lalu ROLLBACK
node scripts/apply-migration.mjs supabase/migrations/202610140002_tiket_kepemilikan.sql --atomic             # terapkan sungguhan
```

> **PERINGATAN A3 (kepemilikan tiket).** Urutan: `202610140001_sesi_staf` -> deploy klien A2 -> migrasi ini **bersamaan** dengan deploy halaman antrean baru (A3). Terapkan di luar jam layanan dan saat tidak ada tiket `dilayani` hari itu. Halaman antrean versi lama yang masih terbuka akan menerima `TRANSISI_LEWAT_RPC` saat menekan Mulai/Selesai dan harus dimuat ulang. Trigger penjaga juga menolak UPDATE langsung `visit` dari koneksi pemilik DB: `scripts/selftest-wp21.mjs`, `scripts/test-rbac-tahap0.mjs`, dan `scripts/test-rbac-tahap1.mjs` (bagian lifecycle/finalize dan draf pendataan pada tiket `menunggu`) perlu disesuaikan sebelum dijalankan lagi terhadap DB yang sudah memuat migrasi ini. Uji perilaku khusus A3 (transaksi di-ROLLBACK): `scripts/test-tiket-kepemilikan.mjs`.

Cara menerapkan Tahap B (menyentuh DB produksi; hanya setelah konfirmasi CEO; jendela cutover di luar jam layanan dengan antrean kosong). Ketiganya membuat fungsi/policy, jadi WAJIB `--atomic`, berurutan:

```bash
node scripts/apply-migration.mjs supabase/migrations/202610140003_fo_model_data.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610140003_fo_model_data.sql --atomic
node scripts/apply-migration.mjs supabase/migrations/202610140004_fo_rpc.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610140004_fo_rpc.sql --atomic
node scripts/apply-migration.mjs supabase/migrations/202610140005_fo_selaras_antrean.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610140005_fo_selaras_antrean.sql --atomic
```

> **PERINGATAN Tahap B.** (1) Dry-run 0004 dan 0005 hanya bermakna bila 0003 (dan 0004) sudah ada; dry-run berurutan terpisah akan gagal di penjaga prasyarat. Untuk pratinjau gabungan pakai `scripts/test-fo-eskalasi.mjs` (ketiganya di satu transaksi yang di-ROLLBACK). (2) Deploy klien Tahap B bersamaan: Kelola Layanan (prefiks 2 huruf), halaman FO (kotak masuk, penanganan, eskalasi), scan QR (`fo_checkin_reservasi`), `me/reservasi` (`reservasi_buat`), antrean petugas (`layanan_selesai` + topik/catatan, `layanan_kembalikan`), Admin (`admin_alihkan`). (3) WP-24 (mematikan dual-write `visit`) ditulis sebagai 0007/0008 (lihat di bawah); selama 0007 belum diterapkan, SKM/notifikasi/estimasi untuk kunjungan baru tanpa `visit` belum berjalan. (4) Rollback urutan terbalik: 0005 -> 0004 -> 0003.

Cara menerapkan 0007, 0008, 0009, dan 0011 (menyentuh DB produksi; hanya setelah konfirmasi CEO; di luar jam layanan dengan antrean kosong). Semuanya WAJIB `--atomic`, selalu `--dry-run` dulu. Dry-run tunggal hanya bermakna bila prasyaratnya sudah terpasang (penjaga `PRASYARAT` menolak di produksi saat ini, ROLLBACK, tidak mengubah apa pun):

```bash
node scripts/apply-migration.mjs supabase/migrations/202610140007_wp24_akhiri_dual_write.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610140007_wp24_akhiri_dual_write.sql --atomic
node scripts/apply-migration.mjs supabase/migrations/202610140008_wp24_tutup_otomatis_retensi.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610140008_wp24_tutup_otomatis_retensi.sql --atomic
node scripts/apply-migration.mjs supabase/migrations/202610140009_chat_online.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610140009_chat_online.sql --atomic
node scripts/apply-migration.mjs supabase/migrations/202610140011_pendataan_wajib.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610140011_pendataan_wajib.sql --atomic
```

Pratinjau gabungan sebelum 0003-0005 diterapkan (satu transaksi, selalu ROLLBACK; skrip menolak jam layanan Senin-Jumat 07:00-16:59 WIB): `node scripts/test-chat-online.mjs --pre 0002 --pre 0003 --pre 0004 --pre 0005 --apply 202610140009_chat_online.sql` (path lengkap per berkas) dan `scripts/test-wp24.mjs` (lihat `docs/RUNBOOK_FO_ESKALASI.md`).

### URUTAN TERAPAN (satu jendela cutover) dan larangan

Status per 2026-10-14: hanya `202610140001` yang DITERAPKAN; `0002`-`0009`, `0011`, `0012`, dan `0013` DITULIS, BELUM DITERAPKAN. Nomor `0010` tidak dipakai (tidak ada berkasnya).

```
0002 -> 0003 -> 0004 -> 0005 -> 0006 -> 0007 -> 0008 -> 0009 -> 0011 -> 0012 -> 0013
```

- Rollback = urutan terbalik: 0013 -> 0012 -> 0011 -> 0009 -> 0008 -> 0007 -> 0006 -> 0005 -> 0004 -> 0003 -> 0002 (0009 sebelum 0005; 0008 sebelum 0007; 0007 setelah 0008 dan sebelum 0006/0005/0004/0003/0002).
- **DILARANG menerapkan ulang 0004 atau 0005 SETELAH 0007 diterapkan.** Keduanya `CREATE OR REPLACE` fungsi yang oleh 0007 sudah diganti dengan versi tanpa `visit`; menjalankannya lagi menimpa versi 0007 dengan versi lama yang masih menulis/mengunci `visit` (kini arsip, ditolak `VISIT_ARSIP`), sehingga RPC FO/layanan dan job akhir hari/no-show rusak. Hal yang sama untuk 0003 dan 0002 (penjaga/DROP/policy yang sudah ditimpa). Berkas 0002-0006 hanya dijalankan ulang bila rollback 0007 dilakukan lebih dulu. Skrip uji (`scripts/test-fo-eskalasi.mjs`, `test-chat-online.mjs`, `test-wp24.mjs`) hanya memakai transaksi ROLLBACK, sehingga aman.
- 0011 hanya SETELAH 0007 (penjaga membaca `visit_arsip_jaga()`; bila dijalankan sebelum 0007, `layanan_selesai` ditimpa lagi oleh 0007 dan validasi hilang).
- 0007 menolak (`CUTOVER_DITOLAK`) bila ada tiket `menunggu`/`dipanggil` hari ini: terapkan setelah antrean kosong (Jumat setelah 16:00 WIB atau akhir pekan, Gerbang G.6), bersamaan dengan deploy klien. Muat ulang skema PostgREST setelah setiap migrasi.
- Setelah migrasi diterapkan lewat `scripts/apply-migration.mjs`, ledger `supabase_migrations.schema_migrations` TIDAK ikut tercatat; catat kemudian lewat `scripts/fill-migration-ledger.mjs` (izin CEO).
- Urutan lengkap, rollback, dan verifikasi pasca: `docs/RUNBOOK_FO_ESKALASI.md`.

> **PERINGATAN URUTAN DEPLOY.** Menu "Kelola FAQ" untuk Front Office sudah dibuka di `src/lib/admin-nav.ts`. Urutan yang benar: `202610130001` -> `202610130002` -> **baru** deploy kode UI FO. Bila kode di-deploy SEBELUM kedua migrasi diterapkan, FO yang menyimpan FAQ umum gagal (INSERT `layanan_id NULL` melanggar `NOT NULL`, karena `202610130001` belum melonggarkannya); bila hanya `202610130002` yang belum, FO ber-layanan masih dapat menulis FAQ layanannya dan memindahkan baris. Migrasi idempoten dan tidak mengubah baris data.

## Perbaikan temuan review (0012) dan perubahan in-place 0009

### Baris tabel urutan terapan

| Versi | Berkas | Prasyarat | Rollback | Status |
|---|---|---|---|---|
| 202610140012 | `202610140012_perbaikan_review.sql` | 0011 (+0009, 0007, pg_cron, tabel `hari_libur`) — penjaga `PRASYARAT` | `docs/rollback-perbaikan-review-202610140012.sql` (setelah rollback 0013; menolak selama penanda 0013 ada) | ditulis, belum diterapkan |

Urutan cutover menjadi `0002 -> ... -> 0008 -> 0009 -> 0011 -> 0012 -> 0013`. Urutan rollback: `0013 -> 0012 -> 0011 -> 0009 -> 0008 -> 0007 -> ...` (0013: lihat bagian "Keterbukaan data antar Front Office (0013)").

### Catatan perubahan in-place 202610140012 (belum diterapkan; keputusan CEO 2026-10-14)

`202610140012_perbaikan_review.sql` DIUBAH in-place (diizinkan karena belum diterapkan di produksi; entri manifest dihapus lalu diregenerasi dengan `node scripts/gen-migration-manifest.mjs`):
- #1 `layanan_selesai`: pengecualian "Admin pengambil alih menutup tanpa form" dan audit `layanan_selesai_tanpa_pendataan` DIHAPUS; kewajiban form berlaku untuk semua peran. Tiket macet tanpa data hanya ditutup jalur otomatis `tutup_penanganan_tertinggal` (0008, 23:00 WIB).
- #13 baru (hari tanpa pelayanan = Sabtu/Minggu/`hari_libur`): fungsi `hari_tanpa_layanan(date)`; `chat_ambil`/`chat_teruskan` menolak `HARI_TANPA_LAYANAN`; trigger eskalasi chat (`chat_sesi_eskalasi_kunjungan`, `chat_pesan_eskalasi_kunjungan`) tidak mencatat kunjungan pada hari itu. Fungsi 0009 itu di-`CREATE OR REPLACE` penuh di 0012 (berkas 0009 TIDAK diubah); rollback 0012 memulihkannya persis dari 0009 lalu `DROP FUNCTION hari_tanpa_layanan(date)`.
- Uji perilaku: `scripts/test-perbaikan-review.mjs` seksi 2 (Admin pengambil alih wajib form, jalur otomatis) dan seksi 9 (#13; menandai hari ini sebagai `hari_libur` di dalam savepoint) — **belum dijalankan** (hanya di luar jam layanan). `scripts/test-chat-online.mjs` kini berhenti pada Sabtu/Minggu/hari libur bila 0012 sudah terpasang (jalankan pada hari kerja setelah 17:00 WIB).
- Klien: `/chat`, `/admin/chat`, `/api/chat/ai` menilai hari sendiri dari tabel `hari_libur` (tidak memanggil `hari_tanpa_layanan`), jadi aman di-deploy sebelum/sesudah 0012; tanpa 0012 hanya penegakan DB yang belum ada.

### Catatan perubahan in-place 202610140009 (belum diterapkan)

`202610140009_chat_online.sql` DIUBAH in-place (diizinkan karena belum diterapkan; hanya trigger dan backfill):
- trigger `trg_chat_sesi_eskalasi_kunjungan` kini mensyaratkan minimal satu pesan pengunjung;
- trigger baru `trg_chat_pesan_eskalasi_kunjungan` (AFTER INSERT `chat_pesan`, pengirim `pengunjung`) + fungsi `chat_pesan_eskalasi_kunjungan()`;
- backfill hanya sesi `eskalasi`/`aktif` yang punya pesan pengunjung dan aktivitas terakhir <= 24 jam.
Entri manifest 0009 dihapus lalu diregenerasi (`node scripts/gen-migration-manifest.mjs`); hash baru `ac5602d8...b932ff`. Rollback 0009 ikut diperbarui (drop trigger/fungsi baru + penjaga 0012). Uji perilaku `scripts/test-chat-online.mjs` (lolos 99/99 pada versi lama 2026-10-14 06:14 WIB) **wajib diulang**; skrip sudah disesuaikan.

### Larangan (tambahkan ke bagian larangan)

- JANGAN menerapkan ulang 202610140004 atau 202610140005 setelah 0007: menimpa fungsi versi 0007/0011/0012 tanpa galat. Bila terlanjur, terapkan ulang 0007 -> 0008 -> 0009 -> 0011 -> 0012 (idempoten). 0004/0005 tidak diberi penjaga (biaya: hash manifest berubah); ditegakkan lewat runbook.
- Penjaga urutan rollback (DO di awal berkas): rollback 0011, 0009, 0007 menolak bila 0012 masih ada; rollback 0007 juga menolak bila 0011 masih ada; rollback 0012 menolak bila 0011/0009 sudah tidak ada.

### Perintah

```
node scripts/apply-migration.mjs supabase/migrations/202610140012_perbaikan_review.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610140012_perbaikan_review.sql --atomic
```

Dry-run terhadap produksi 2026-10-14 (siang, read-only, di-ROLLBACK): berhenti di penjaga `PRASYARAT: 202610140011_pendataan_wajib belum diterapkan` (benar). Dry-run 0009 (setelah diubah): berhenti di `PRASYARAT: tabel penanganan/topik_penanganan belum ada` (benar).

## Keterbukaan data antar Front Office (0013)

| Versi | Berkas | Prasyarat | Rollback | Status |
|---|---|---|---|---|
| 202610140013 | `202610140013_fo_keterbukaan_data.sql` | 0012 (`hari_tanpa_layanan`) + 0009 (`chat_buat_kunjungan`) + 0003 (`penanganan`, `boleh_penanganan`) — penjaga `PRASYARAT` | `docs/rollback-fo-keterbukaan-data-202610140013.sql` (PERTAMA dalam urutan rollback; memulihkan `boleh_penanganan` persis versi 0009) | **DITULIS, BELUM DITERAPKAN ke produksi; menunggu konfirmasi CEO** |

Keputusan CEO 2026-10-14 (keterbukaan data antar FO): semua FO membaca semua `penanganan` (tahap `fo` dan `layanan`, semua tanggal). Hanya `boleh_penanganan` (cabang `front_office` = `RETURN true`) yang diganti; cabang lain identik 0009; tanpa policy/GRANT/DML baru; tabel `penanganan` tetap baca-saja bagi klien (tulis hanya RPC pemilik tahap). Tabel lain (`kunjungan`, `tiket_antrean`, `pelayanan_*`, `petugas`) sudah terbuka untuk FO sebelum ini dan tidak diubah. Penanda: komentar fungsi `boleh_penanganan` memuat `202610140013` (dipakai penjaga rollback 0012). Rincian akses sebelum/sesudah: `docs/analysis/04-RBAC-MATRIX.md` §6.4. Pilihan berkas baru (bukan in-place 0012): satu keputusan akses yang berdiri sendiri, bisa di-rollback terpisah dari perbaikan review; 0012 tidak diubah (hanya rollback 0012 mendapat penjaga baru).

```
node scripts/apply-migration.mjs supabase/migrations/202610140013_fo_keterbukaan_data.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610140013_fo_keterbukaan_data.sql --atomic
```

Dry-run terhadap produksi 2026-10-14 (read-only, di-ROLLBACK): berhenti di `PRASYARAT: tabel penanganan / boleh_penanganan belum ada (202610140003_fo_model_data)` (benar). Dry-run kedua rollback (0013 dan 0012 yang diberi penjaga baru) juga berhenti di penjaganya masing-masing tanpa perubahan. Klien (rekap tanpa batas "milik sendiri", kolom Front Office) aman di-deploy sebelum/sesudah 0013: tanpa 0013 RLS lama hanya membuat data FO tidak lengkap, tidak bocor. Uji perilaku: `scripts/test-fo-keterbukaan.mjs` (**belum dijalankan**; hanya di luar jam layanan; skrip menolak Senin-Jumat 07:00-16:59 WIB).

, disimpan kanonik (DETAIL `kontak_hp`).
- kategori WAJIB: `Umum` | `UMKM` | `Investor` | `Instansi` (DETAIL `kategori`).
- email WAJIB: trim + huruf kecil; ≤ 254; `^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}# Database Migrations

## Baseline Fresh-Only

Direktori `supabase/migrations/` berisi lima migrasi final-state untuk proyek yang belum pernah dideploy:

1. `202607140001_extensions_and_preflight.sql`: ekstensi dan pemeriksaan prasyarat.
2. `202607140002_core_schema.sql`: layanan, akun individual, pengunjung, konten, absensi, dan visit spine.
3. `202607140003_feature_schema.sql`: chat, FAQ/AI, UMKM, investasi, rate limit, audit/consent, SKM, dan notifikasi.
4. `202607140004_security_and_automation.sql`: helper, RLS, storage, dan trigger.
5. `202607140005_views_and_jobs.sql`: public projections, estimasi antrean, dan jadwal `pg_cron`.

Baseline ini menggantikan histori pengembangan `001` sampai `038`. Baseline hanya boleh diterapkan ke database kosong. Git history adalah arsip histori SQL; jangan menyalin migrasi lama kembali ke direktori aktif.

## Apply Dengan CLI

Dengan Supabase CLI `2.107.0`, terapkan seluruh baseline dan production seed ke proyek fresh yang sudah ditautkan dengan satu perintah:

```bash
supabase db push --include-all --include-seed
```

Untuk reset database lokal dan menerapkan migrasi beserta `supabase/seed.sql`:

```bash
supabase db reset
```

Flag `--include-all` dan `--include-seed` diverifikasi melalui `supabase db push --help`. Jangan menempel SQL secara manual di Dashboard atau SQL Editor. CLI menjaga urutan, pencatatan versi, dan hasil yang dapat direproduksi.

> Bagian ini hanya untuk proyek KOSONG. Untuk database produksi yang sekarang berjalan JANGAN menjalankan `supabase db push`: ledger produksi belum lengkap, lihat bagian "Ledger migrasi produksi" di bawah.

## Seed Policy

`supabase/seed.sql` hanya berisi sembilan layanan final dan konfigurasi/konten awal yang aman untuk produksi. File ini tidak membuat akun Auth, kredensial, nomor WhatsApp palsu, maupun data demo.

`supabase/seed-demo.sql` bersifat eksplisit untuk development/staging. Jangan jalankan file tersebut di produksi dan jangan pindahkan isinya ke migrasi atau production seed.

## Setelah Deploy Pertama

Setelah baseline pertama kali diterapkan ke environment mana pun, kelima file baseline bersifat immutable. Semua perubahan schema berikutnya wajib dibuat sebagai forward migration baru dengan timestamp lebih besar. Jangan mengedit, mengganti nama, menghapus, atau squash baseline yang sudah diterapkan.

## Gate 1B (pre-deploy baseline hardening)

Sebelum deploy pertama, baseline diedit in-place (bukan forward migration ke-6) untuk:

- `consent_log_insert_own` ownership binding (`subjek_ref = auth.uid()` atau pengunjung milik user).
- `audit_change()` hanya menyimpan metadata allowlist (id/status/role/timestamps/actor), bukan full row JSON.
- `notifikasi`: kolom `claim_token`, `claimed_at`, `available_at`, `idempotency_key`, status `processing`, partial unique index, plus RPC `claim_notifikasi` / `complete_notifikasi` (EXECUTE hanya `service_role`).

## Forward Migrations

Setelah baseline, perubahan schema dicat sebagai forward migration:

6. `202607200001_p0_security_governance.sql`: hardening P0 — policy `visit_insert_walk_in` mengikat `pengunjung_id` ke pemilik akun, trigger guard kolom staf `chat_sesi`, policy insert `listing_umkm` dibatasi `draft`/`pending_review` untuk petugas, audit eskalasi role petugas, anti-backdate `absensi_petugas` via trigger (plus status `ditolak`), dead-letter notifikasi `retry_count >= 5`, retensi `chat_ai_log` 90 hari via pg_cron 03:30, RPC publik `get_queue_position(p_qr_token uuid)`, dan trigger notifikasi baru (balasan chat petugas, status inquiry UMKM, konfirmasi reservasi).
7. `202607210001_walkin_kontak_dan_layanan_perizinan.sql`: kolom `visit.kontak_hp` (opsional, diisi petugas saat registrasi walk-in) dan baris layanan baru `Layanan Perizinan DPMPTSP Provinsi Lampung` (tipe `konsultatif`, idempotent via `ON CONFLICT (nama) DO NOTHING`).
8. `202607240001_pengunjung_no_hp.sql`: kolom `pengunjung.no_hp` (opsional) untuk verifikasi kontak di profile gate.

## Menerapkan forward migration ke database yang SUDAH berjalan: mode ATOMIK

`scripts/apply-migration.mjs` punya dua mode:

| Mode | Perintah | Perilaku |
|---|---|---|
| **Atomik (wajib untuk perubahan RBAC/keamanan)** | `node scripts/apply-migration.mjs <file.sql> --atomic` | Satu koneksi `DIRECT_URL`, satu transaksi `BEGIN ... COMMIT`. Galat apa pun -> `ROLLBACK` + exit non-zero. `lock_timeout` 5s, `statement_timeout` 120s. Meminta konfirmasi `TERAPKAN`; tanpa terminal wajib `--yes` eksplisit. |
| Dry-run | `... --atomic --dry-run` | Menjalankan seluruh file lalu `ROLLBACK` (tidak mengubah apa pun, tanpa prompt). |
| Lama (per-statement) | `node scripts/apply-migration.mjs <file.sql>` | Memecah file dan menjalankan satu per satu lewat RPC `exec_sql`. **Tidak atomik**: galat di tengah meninggalkan setengah-terapan. Hindari untuk migrasi yang mengubah policy/fungsi. |

Aturan berkas migrasi untuk mode atomik: tidak boleh memuat `BEGIN`/`COMMIT`/`END`/`ROLLBACK`/`SAVEPOINT`/`RELEASE` tingkat atas
(skrip menolak; deteksi di `scripts/lib/sql-txn.mjs`, diuji di `supabase/migrations/rbac_tahap0_keamanan.test.ts`). Urutkan pernyataan
sehingga perubahan yang bisa memutus alur pengguna (mis. policy `visit`/`kunjungan`) berada PALING AKHIR.

Runbook lengkap RBAC Tahap 0: `docs/RUNBOOK_RBAC_TAHAP0.md`. Tes perilaku (transaksi + ROLLBACK): `npm run test:rls:tahap0`.
Skrip ini menyentuh DB produksi (terapan nyata butuh izin CEO).

## Migrasi forward yang pernah ditulis tetapi belum diterapkan (RIWAYAT; kini tercatat di ledger, lihat status terverifikasi 2026-11-13)

| Versi | Isi | Status | Rollback |
|---|---|---|---|
| `202610130001_faq_umum.sql` | FAQ umum (tanpa layanan): `faq_knowledge_base.layanan_id` boleh NULL (NULL = FAQ umum); policy baru `faq_fo_umum` (Front Office hanya baris umum); `match_faq_teks` dan `match_faq` ikut mencari baris umum (FAQ layanan diutamakan atas FAQ umum pada skor/jarak setara). Spec: `docs/superpowers/specs/2026-10-12-mutasi-tercek-design.md` §3.3. | **DITULIS, BELUM DITERAPKAN ke produksi; menunggu konfirmasi CEO.** | `docs/rollback-faq-umum-202610130001.sql` (menolak `SET NOT NULL` bila masih ada FAQ umum) |
| `202610130002_faq_petugas_hanya_petugas.sql` | Menutup celah RLS FAQ: `faq_petugas_all` dibuat ulang (nama, `FOR ALL`, `TO authenticated` sama) dengan `USING`/`WITH CHECK` `layanan_id = get_my_layanan_id() AND get_my_role() = 'petugas'`. Sebelumnya policy tidak memeriksa peran, sehingga Front Office yang baris `petugas`-nya punya `layanan_id` masih bisa menulis FAQ layanannya dan (bersama `faq_fo_umum`) memindahkan baris antara FAQ umum dan FAQ layanan. Hanya menyentuh policy itu. **Diterapkan SETELAH `202610130001`.** | **DITULIS, BELUM DITERAPKAN ke produksi; menunggu konfirmasi CEO.** | `docs/rollback-faq-petugas-hanya-petugas-202610130002.sql` (memulihkan definisi `202607280003`) |
| `202610140001_sesi_staf.sql` | Sesi tunggal staf (satu akun, tidak boleh login ganda): tabel `sesi_staf` (RLS tanpa policy, klien tanpa akses langsung), pengaturan `sesi_idle_menit` (120) dan `sesi_tunggal_aktif` (**false** sampai cutover), fungsi `sesi_status()`/`sesi_valid()`, RPC `daftarkan_sesi()`/`ping_sesi(boolean)`/`akhiri_sesi()`. Tidak mengubah fungsi/policy/tabel lain; `sesi_valid()` baru dipakai RPC mutasi pada migrasi A3. | **DITERAPKAN ke produksi 2026-10-13** (atas izin CEO; flag `sesi_tunggal_aktif` = false). | `docs/rollback-sesi-staf-202610140001.sql` |
| `202610140002_tiket_kepemilikan.sql` | Kepemilikan tiket layanan (A3, audit T1; aturan CEO "hanya yang memulai boleh menyelesaikan"): RPC `layanan_mulai(uuid)` (guard atomik, `dilayani_oleh` = pemanggil; Admin semua layanan, petugas layanannya, FO ditolak), `layanan_selesai(uuid, text, jsonb)` (hanya pemilik; upsert pendataan dari `finalize_pelayanan` apa adanya), `admin_ambil_alih(uuid, text)` (jalur darurat, alasan wajib, `audit_log`); `finalize_pelayanan` jadi pembungkus; trigger penjaga `trg_guard_visit_transisi_layanan` (UPDATE langsung `visit` ke/dari `dilayani`/`selesai` ditolak `TRANSISI_LEWAT_RPC`); `DROP POLICY tiket_staff_update`; policy draf `pelayanan_*` hanya pemilik (`pemilik_tiket()`); backfill `dilayani_oleh` tiket `dilayani` dari `audit_log`. Semua RPC memanggil `sesi_valid()`. **Diterapkan SETELAH `202610140001` dan klien A2, bersamaan dengan deploy klien A3, di luar jam layanan dan saat tidak ada tiket `dilayani`.** | **DITULIS, BELUM DITERAPKAN ke produksi; menunggu konfirmasi CEO.** | `docs/rollback-tiket-kepemilikan-202610140002.sql` (memulihkan `finalize_pelayanan` 202610010001, `tiket_staff_update` 202607290013, policy draf 202610090001) |
| `202610140003_fo_model_data.sql` | Tahap B model data: `layanan.prefiks_antrean` 2 huruf unik (NOT NULL, CHECK `^[A-Z]{2}$`, backfill OS/NO/BM/BL/BP/IG/JI/MU/SH/SM, auto-generate via trigger); `terbit_tiket` -> tanggal WIB hari ini + format `OS-014`; `kunjungan` (asal `online`, `chat_sesi_id`, `selesai_at` jam server, data pengunjung walk-in, data reservasi, `client_request_id`, `dibuat_oleh`; `kunjungan_staff_update` dicabut); tabel `topik_penanganan` (+ seed FO dan 10 layanan) dan `penanganan` (RLS SELECT saja); `tiket_antrean` (`penanganan_asal_id`, `dialihkan_ke`, status `dikembalikan`/`dialihkan`). **Diterapkan pada jendela cutover Tahap B, SETELAH 202610140002, sebelum 0004/0005.** | **DITULIS, BELUM DITERAPKAN ke produksi; menunggu konfirmasi CEO.** | `docs/rollback-fo-model-data-202610140003.sql` (paling akhir; menghapus tabel/kolom baru; ditolak bila ada data penanganan kecuali `lmh.rollback_paksa`) |
| `202610140004_fo_rpc.sql` | Tahap B RPC: `fo_mulai_kunjungan`, `fo_checkin_reservasi`, `fo_tolak_reservasi`, `fo_selesai`, `fo_eskalasi` (tiket baru + notifikasi petugas), `fo_ambil_dari_kotak_masuk` (atomik), `layanan_kembalikan`, `admin_alihkan` (audit_log), `reservasi_buat`, `reservasi_batalkan`; semua `sesi_valid()`, waktu server. Kontrak UI: `docs/analysis/FO-ESKALASI-KONTRAK-RPC.md`. | **DITULIS, BELUM DITERAPKAN ke produksi; menunggu konfirmasi CEO.** | `docs/rollback-fo-rpc-202610140004.sql` (setelah rollback 0005) |
| `202610140005_fo_selaras_antrean.sql` | Tahap B penyelarasan: `layanan_mulai`/`layanan_selesai` (signature baru `(uuid, text, jsonb, uuid, text)`; topik + catatan wajib untuk tiket hasil eskalasi)/`admin_ambil_alih` menggerakkan tahap `penanganan`; `get_queue_position`, `tandai_tidak_terlayani_akhir_hari`, `tandai_reservasi_no_show`, `rollup_rekap_harian` memahami tiket/reservasi tanpa `visit` dan status baru. Sinkron `visit` A3 dipertahankan (WP-24). | **DITULIS, BELUM DITERAPKAN ke produksi; menunggu konfirmasi CEO.** | `docs/rollback-fo-selaras-antrean-202610140005.sql` (pertama; memulihkan 7 fungsi persis) |
| `202610140006_pernyataan_kebenaran.sql` | Kunci Nama Lengkap pengunjung (C2/K12, keputusan CEO G.3 Opsi A): `pengunjung_profil_lengkap(...)` (definisi "profil lengkap" tanpa NIK), trigger `trg_jaga_nama_pengunjung` (nama tidak bisa diubah pemilik setelah profil lengkap; profil lengkap tidak bisa dikosongkan; dikecualikan service_role/pg_cron dan flag `lmh.ubah_nama`), RPC `ubah_nama_pengunjung(uuid, text, text)` (admin/FO aktif, `sesi_valid()`, alasan wajib, `audit_log`). Tanpa kolom/tabel baru; `consent_log` tidak diubah. Syarat: `202610140001`, `202610080001`, `202610090004`, `202607240001`. **Terapkan SEBELUM deploy klien C2; profil yang sudah lengkap langsung terkunci.** | **DITULIS, BELUM DITERAPKAN ke produksi; menunggu konfirmasi CEO.** | `docs/rollback-pernyataan-kebenaran-202610140006.sql` |
| `202610140007_wp24_akhiri_dual_write.sql` | WP-24 (Gerbang G.1 Opsi A): `visit` menjadi arsip (8 trigger efek DISABLE, `trg_visit_arsip`, policy/hak tulis dicabut, penjaga A3 dihapus); reservasi lama dilengkapi/dibuatkan `kunjungan`; RPC FO/layanan + job akhir hari/no-show tanpa `visit` (`fo_sinkron_visit` dihapus); SKM, notifikasi, response rate, audit, `mv_estimasi_layanan`/`v_antrian_loket`, `jumlah_terdaftar`, `metrik_kepatuhan` pindah ke `kunjungan`/`tiket_antrean`; `skm_respons.kunjungan_id`. Penjaga: prasyarat 0003..0006 + antrean kosong (`CUTOVER_DITOLAK`). | **DITULIS, BELUM DITERAPKAN ke produksi; menunggu konfirmasi CEO.** | `docs/rollback-wp24-akhiri-dual-write-202610140007.sql` (setelah rollback 0008) |
| `202610140008_wp24_tutup_otomatis_retensi.sql` | `batal_karena` += `tidak_ditutup`; `tutup_penanganan_tertinggal()` + job `penanganan_tutup_otomatis` (23:00 WIB); anonimisasi 730 hari mencakup `kunjungan`, `penanganan.catatan`, arsip `visit`. Syarat: 0007. | **DITULIS, BELUM DITERAPKAN ke produksi; menunggu konfirmasi CEO.** | `docs/rollback-wp24-tutup-otomatis-retensi-202610140008.sql` (pertama) |
| `202610140009_chat_online.sql` | Tahap C live chat = layanan online tercatat (K8/K10): `chat_sesi.kunjungan_id`; eskalasi membuat `kunjungan` asal `online` + tahap `penanganan` FO chat `menunggu` (trigger); RPC `chat_ambil` (atomik; petugas layanan boleh ambil langsung sebelum FO; Admin ambil alih + alasan + audit), `chat_teruskan` (handoff tanpa tiket + notifikasi petugas), `chat_selesai` (topik + catatan wajib, pesan penutup `penutup_survei`); penjaga `CHAT_HARUS_RPC` atas kolom staf `chat_sesi`; `boleh_penanganan`/`boleh_kunjungan` + cabang chat petugas; backfill sesi `eskalasi`/`aktif`. Syarat: 0003-0005. **Terapkan bersamaan dengan klien Tahap C; route lama `/api/chat/sesi` ditolak setelahnya.** | **DITULIS, BELUM DITERAPKAN ke produksi; menunggu konfirmasi CEO.** | `docs/rollback-chat-online-202610140009.sql` (sebelum rollback 0005) |
| `202610140011_pendataan_wajib.sql` | Tahap C3 (G.5): Pendataan semua field wajib. `pendataan_validasi_payload` (`INVALID_PAYLOAD`) dipanggil `layanan_selesai` (salinan persis 0007 + validasi); CHECK `tipe_pelaku_usaha`/`skala_usaha` dilonggarkan (+ opsi "tidak berlaku"). Penjaga: 0007 harus sudah diterapkan. Data lama tidak disentuh. | **DITULIS, BELUM DITERAPKAN ke produksi; menunggu konfirmasi CEO.** | `docs/rollback-pendataan-wajib-202610140011.sql` |

Cara menerapkan `202610130001_faq_umum.sql` (menyentuh DB produksi via `.env.local`; hanya setelah konfirmasi CEO). Berkas ini **mengubah policy dan fungsi, jadi WAJIB `--atomic`**: tanpa `--atomic`, `scripts/apply-migration.mjs` menolaknya (lihat komentar skrip itu dan `scripts/lib/sql-txn.mjs`).

```bash
node scripts/apply-migration.mjs supabase/migrations/202610130001_faq_umum.sql --atomic --dry-run   # jalankan lalu ROLLBACK
node scripts/apply-migration.mjs supabase/migrations/202610130001_faq_umum.sql --atomic             # terapkan sungguhan
```

Migrasi ini idempoten dan tidak mengubah baris data. Sebelum fitur FAQ umum dipakai di UI, kode publik/admin yang menyaring `layanan_id` juga perlu disesuaikan (lihat `docs/analysis/DB-CHANGES.md`, entri `202610130001_faq_umum`).

Cara menerapkan `202610130002_faq_petugas_hanya_petugas.sql` (menyentuh DB produksi; hanya setelah konfirmasi CEO). Mengubah policy, jadi WAJIB `--atomic`. Terapkan **sesudah** `202610130001_faq_umum.sql`:

```bash
node scripts/apply-migration.mjs supabase/migrations/202610130002_faq_petugas_hanya_petugas.sql --atomic --dry-run   # jalankan lalu ROLLBACK
node scripts/apply-migration.mjs supabase/migrations/202610130002_faq_petugas_hanya_petugas.sql --atomic             # terapkan sungguhan
```

Cara menerapkan `202610140001_sesi_staf.sql` (menyentuh DB produksi; hanya setelah konfirmasi CEO). Membuat fungsi, jadi WAJIB `--atomic`:

```bash
node scripts/apply-migration.mjs supabase/migrations/202610140001_sesi_staf.sql --atomic --dry-run   # jalankan lalu ROLLBACK
node scripts/apply-migration.mjs supabase/migrations/202610140001_sesi_staf.sql --atomic             # terapkan sungguhan
```

> **PERINGATAN FLAG `sesi_tunggal_aktif`.** Nilainya `false` (masa transisi) setelah migrasi diterapkan. Urutan benar: terapkan migrasi ini -> deploy klien sesi tunggal (A2) -> terapkan migrasi RPC mutasi (A3) -> beri waktu staf login ulang -> baru ubah flag ke `true` (oleh Admin, terjadwal). Bila flag `true` sebelum klien A2 ter-deploy, SEMUA staf ditolak RPC mutasi karena tak ada yang mendaftar sesi. Klaim `session_id` di JWT proyek ini belum dibuktikan langsung (hanya dari dokumentasi Supabase); buktikan saat uji A2 dengan membandingkan `session_id` sebelum dan sesudah penyegaran token.

Cara menerapkan `202610140002_tiket_kepemilikan.sql` (menyentuh DB produksi; hanya setelah konfirmasi CEO). Membuat fungsi, trigger, dan policy, jadi WAJIB `--atomic`:

```bash
node scripts/apply-migration.mjs supabase/migrations/202610140002_tiket_kepemilikan.sql --atomic --dry-run   # jalankan lalu ROLLBACK
node scripts/apply-migration.mjs supabase/migrations/202610140002_tiket_kepemilikan.sql --atomic             # terapkan sungguhan
```

> **PERINGATAN A3 (kepemilikan tiket).** Urutan: `202610140001_sesi_staf` -> deploy klien A2 -> migrasi ini **bersamaan** dengan deploy halaman antrean baru (A3). Terapkan di luar jam layanan dan saat tidak ada tiket `dilayani` hari itu. Halaman antrean versi lama yang masih terbuka akan menerima `TRANSISI_LEWAT_RPC` saat menekan Mulai/Selesai dan harus dimuat ulang. Trigger penjaga juga menolak UPDATE langsung `visit` dari koneksi pemilik DB: `scripts/selftest-wp21.mjs`, `scripts/test-rbac-tahap0.mjs`, dan `scripts/test-rbac-tahap1.mjs` (bagian lifecycle/finalize dan draf pendataan pada tiket `menunggu`) perlu disesuaikan sebelum dijalankan lagi terhadap DB yang sudah memuat migrasi ini. Uji perilaku khusus A3 (transaksi di-ROLLBACK): `scripts/test-tiket-kepemilikan.mjs`.

Cara menerapkan Tahap B (menyentuh DB produksi; hanya setelah konfirmasi CEO; jendela cutover di luar jam layanan dengan antrean kosong). Ketiganya membuat fungsi/policy, jadi WAJIB `--atomic`, berurutan:

```bash
node scripts/apply-migration.mjs supabase/migrations/202610140003_fo_model_data.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610140003_fo_model_data.sql --atomic
node scripts/apply-migration.mjs supabase/migrations/202610140004_fo_rpc.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610140004_fo_rpc.sql --atomic
node scripts/apply-migration.mjs supabase/migrations/202610140005_fo_selaras_antrean.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610140005_fo_selaras_antrean.sql --atomic
```

> **PERINGATAN Tahap B.** (1) Dry-run 0004 dan 0005 hanya bermakna bila 0003 (dan 0004) sudah ada; dry-run berurutan terpisah akan gagal di penjaga prasyarat. Untuk pratinjau gabungan pakai `scripts/test-fo-eskalasi.mjs` (ketiganya di satu transaksi yang di-ROLLBACK). (2) Deploy klien Tahap B bersamaan: Kelola Layanan (prefiks 2 huruf), halaman FO (kotak masuk, penanganan, eskalasi), scan QR (`fo_checkin_reservasi`), `me/reservasi` (`reservasi_buat`), antrean petugas (`layanan_selesai` + topik/catatan, `layanan_kembalikan`), Admin (`admin_alihkan`). (3) WP-24 (mematikan dual-write `visit`) ditulis sebagai 0007/0008 (lihat di bawah); selama 0007 belum diterapkan, SKM/notifikasi/estimasi untuk kunjungan baru tanpa `visit` belum berjalan. (4) Rollback urutan terbalik: 0005 -> 0004 -> 0003.

Cara menerapkan 0007, 0008, 0009, dan 0011 (menyentuh DB produksi; hanya setelah konfirmasi CEO; di luar jam layanan dengan antrean kosong). Semuanya WAJIB `--atomic`, selalu `--dry-run` dulu. Dry-run tunggal hanya bermakna bila prasyaratnya sudah terpasang (penjaga `PRASYARAT` menolak di produksi saat ini, ROLLBACK, tidak mengubah apa pun):

```bash
node scripts/apply-migration.mjs supabase/migrations/202610140007_wp24_akhiri_dual_write.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610140007_wp24_akhiri_dual_write.sql --atomic
node scripts/apply-migration.mjs supabase/migrations/202610140008_wp24_tutup_otomatis_retensi.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610140008_wp24_tutup_otomatis_retensi.sql --atomic
node scripts/apply-migration.mjs supabase/migrations/202610140009_chat_online.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610140009_chat_online.sql --atomic
node scripts/apply-migration.mjs supabase/migrations/202610140011_pendataan_wajib.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610140011_pendataan_wajib.sql --atomic
```

Pratinjau gabungan sebelum 0003-0005 diterapkan (satu transaksi, selalu ROLLBACK; skrip menolak jam layanan Senin-Jumat 07:00-16:59 WIB): `node scripts/test-chat-online.mjs --pre 0002 --pre 0003 --pre 0004 --pre 0005 --apply 202610140009_chat_online.sql` (path lengkap per berkas) dan `scripts/test-wp24.mjs` (lihat `docs/RUNBOOK_FO_ESKALASI.md`).

### URUTAN TERAPAN (satu jendela cutover) dan larangan

Status per 2026-10-14: hanya `202610140001` yang DITERAPKAN; `0002`-`0009`, `0011`, `0012`, dan `0013` DITULIS, BELUM DITERAPKAN. Nomor `0010` tidak dipakai (tidak ada berkasnya).

```
0002 -> 0003 -> 0004 -> 0005 -> 0006 -> 0007 -> 0008 -> 0009 -> 0011 -> 0012 -> 0013
```

- Rollback = urutan terbalik: 0013 -> 0012 -> 0011 -> 0009 -> 0008 -> 0007 -> 0006 -> 0005 -> 0004 -> 0003 -> 0002 (0009 sebelum 0005; 0008 sebelum 0007; 0007 setelah 0008 dan sebelum 0006/0005/0004/0003/0002).
- **DILARANG menerapkan ulang 0004 atau 0005 SETELAH 0007 diterapkan.** Keduanya `CREATE OR REPLACE` fungsi yang oleh 0007 sudah diganti dengan versi tanpa `visit`; menjalankannya lagi menimpa versi 0007 dengan versi lama yang masih menulis/mengunci `visit` (kini arsip, ditolak `VISIT_ARSIP`), sehingga RPC FO/layanan dan job akhir hari/no-show rusak. Hal yang sama untuk 0003 dan 0002 (penjaga/DROP/policy yang sudah ditimpa). Berkas 0002-0006 hanya dijalankan ulang bila rollback 0007 dilakukan lebih dulu. Skrip uji (`scripts/test-fo-eskalasi.mjs`, `test-chat-online.mjs`, `test-wp24.mjs`) hanya memakai transaksi ROLLBACK, sehingga aman.
- 0011 hanya SETELAH 0007 (penjaga membaca `visit_arsip_jaga()`; bila dijalankan sebelum 0007, `layanan_selesai` ditimpa lagi oleh 0007 dan validasi hilang).
- 0007 menolak (`CUTOVER_DITOLAK`) bila ada tiket `menunggu`/`dipanggil` hari ini: terapkan setelah antrean kosong (Jumat setelah 16:00 WIB atau akhir pekan, Gerbang G.6), bersamaan dengan deploy klien. Muat ulang skema PostgREST setelah setiap migrasi.
- Setelah migrasi diterapkan lewat `scripts/apply-migration.mjs`, ledger `supabase_migrations.schema_migrations` TIDAK ikut tercatat; catat kemudian lewat `scripts/fill-migration-ledger.mjs` (izin CEO).
- Urutan lengkap, rollback, dan verifikasi pasca: `docs/RUNBOOK_FO_ESKALASI.md`.

> **PERINGATAN URUTAN DEPLOY.** Menu "Kelola FAQ" untuk Front Office sudah dibuka di `src/lib/admin-nav.ts`. Urutan yang benar: `202610130001` -> `202610130002` -> **baru** deploy kode UI FO. Bila kode di-deploy SEBELUM kedua migrasi diterapkan, FO yang menyimpan FAQ umum gagal (INSERT `layanan_id NULL` melanggar `NOT NULL`, karena `202610130001` belum melonggarkannya); bila hanya `202610130002` yang belum, FO ber-layanan masih dapat menulis FAQ layanannya dan memindahkan baris. Migrasi idempoten dan tidak mengubah baris data.

## Perbaikan temuan review (0012) dan perubahan in-place 0009

### Baris tabel urutan terapan

| Versi | Berkas | Prasyarat | Rollback | Status |
|---|---|---|---|---|
| 202610140012 | `202610140012_perbaikan_review.sql` | 0011 (+0009, 0007, pg_cron, tabel `hari_libur`) — penjaga `PRASYARAT` | `docs/rollback-perbaikan-review-202610140012.sql` (setelah rollback 0013; menolak selama penanda 0013 ada) | ditulis, belum diterapkan |

Urutan cutover menjadi `0002 -> ... -> 0008 -> 0009 -> 0011 -> 0012 -> 0013`. Urutan rollback: `0013 -> 0012 -> 0011 -> 0009 -> 0008 -> 0007 -> ...` (0013: lihat bagian "Keterbukaan data antar Front Office (0013)").

### Catatan perubahan in-place 202610140012 (belum diterapkan; keputusan CEO 2026-10-14)

`202610140012_perbaikan_review.sql` DIUBAH in-place (diizinkan karena belum diterapkan di produksi; entri manifest dihapus lalu diregenerasi dengan `node scripts/gen-migration-manifest.mjs`):
- #1 `layanan_selesai`: pengecualian "Admin pengambil alih menutup tanpa form" dan audit `layanan_selesai_tanpa_pendataan` DIHAPUS; kewajiban form berlaku untuk semua peran. Tiket macet tanpa data hanya ditutup jalur otomatis `tutup_penanganan_tertinggal` (0008, 23:00 WIB).
- #13 baru (hari tanpa pelayanan = Sabtu/Minggu/`hari_libur`): fungsi `hari_tanpa_layanan(date)`; `chat_ambil`/`chat_teruskan` menolak `HARI_TANPA_LAYANAN`; trigger eskalasi chat (`chat_sesi_eskalasi_kunjungan`, `chat_pesan_eskalasi_kunjungan`) tidak mencatat kunjungan pada hari itu. Fungsi 0009 itu di-`CREATE OR REPLACE` penuh di 0012 (berkas 0009 TIDAK diubah); rollback 0012 memulihkannya persis dari 0009 lalu `DROP FUNCTION hari_tanpa_layanan(date)`.
- Uji perilaku: `scripts/test-perbaikan-review.mjs` seksi 2 (Admin pengambil alih wajib form, jalur otomatis) dan seksi 9 (#13; menandai hari ini sebagai `hari_libur` di dalam savepoint) — **belum dijalankan** (hanya di luar jam layanan). `scripts/test-chat-online.mjs` kini berhenti pada Sabtu/Minggu/hari libur bila 0012 sudah terpasang (jalankan pada hari kerja setelah 17:00 WIB).
- Klien: `/chat`, `/admin/chat`, `/api/chat/ai` menilai hari sendiri dari tabel `hari_libur` (tidak memanggil `hari_tanpa_layanan`), jadi aman di-deploy sebelum/sesudah 0012; tanpa 0012 hanya penegakan DB yang belum ada.

### Catatan perubahan in-place 202610140009 (belum diterapkan)

`202610140009_chat_online.sql` DIUBAH in-place (diizinkan karena belum diterapkan; hanya trigger dan backfill):
- trigger `trg_chat_sesi_eskalasi_kunjungan` kini mensyaratkan minimal satu pesan pengunjung;
- trigger baru `trg_chat_pesan_eskalasi_kunjungan` (AFTER INSERT `chat_pesan`, pengirim `pengunjung`) + fungsi `chat_pesan_eskalasi_kunjungan()`;
- backfill hanya sesi `eskalasi`/`aktif` yang punya pesan pengunjung dan aktivitas terakhir <= 24 jam.
Entri manifest 0009 dihapus lalu diregenerasi (`node scripts/gen-migration-manifest.mjs`); hash baru `ac5602d8...b932ff`. Rollback 0009 ikut diperbarui (drop trigger/fungsi baru + penjaga 0012). Uji perilaku `scripts/test-chat-online.mjs` (lolos 99/99 pada versi lama 2026-10-14 06:14 WIB) **wajib diulang**; skrip sudah disesuaikan.

### Larangan (tambahkan ke bagian larangan)

- JANGAN menerapkan ulang 202610140004 atau 202610140005 setelah 0007: menimpa fungsi versi 0007/0011/0012 tanpa galat. Bila terlanjur, terapkan ulang 0007 -> 0008 -> 0009 -> 0011 -> 0012 (idempoten). 0004/0005 tidak diberi penjaga (biaya: hash manifest berubah); ditegakkan lewat runbook.
- Penjaga urutan rollback (DO di awal berkas): rollback 0011, 0009, 0007 menolak bila 0012 masih ada; rollback 0007 juga menolak bila 0011 masih ada; rollback 0012 menolak bila 0011/0009 sudah tidak ada.

### Perintah

```
node scripts/apply-migration.mjs supabase/migrations/202610140012_perbaikan_review.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610140012_perbaikan_review.sql --atomic
```

Dry-run terhadap produksi 2026-10-14 (siang, read-only, di-ROLLBACK): berhenti di penjaga `PRASYARAT: 202610140011_pendataan_wajib belum diterapkan` (benar). Dry-run 0009 (setelah diubah): berhenti di `PRASYARAT: tabel penanganan/topik_penanganan belum ada` (benar).

## Keterbukaan data antar Front Office (0013)

| Versi | Berkas | Prasyarat | Rollback | Status |
|---|---|---|---|---|
| 202610140013 | `202610140013_fo_keterbukaan_data.sql` | 0012 (`hari_tanpa_layanan`) + 0009 (`chat_buat_kunjungan`) + 0003 (`penanganan`, `boleh_penanganan`) — penjaga `PRASYARAT` | `docs/rollback-fo-keterbukaan-data-202610140013.sql` (PERTAMA dalam urutan rollback; memulihkan `boleh_penanganan` persis versi 0009) | **DITULIS, BELUM DITERAPKAN ke produksi; menunggu konfirmasi CEO** |

Keputusan CEO 2026-10-14 (keterbukaan data antar FO): semua FO membaca semua `penanganan` (tahap `fo` dan `layanan`, semua tanggal). Hanya `boleh_penanganan` (cabang `front_office` = `RETURN true`) yang diganti; cabang lain identik 0009; tanpa policy/GRANT/DML baru; tabel `penanganan` tetap baca-saja bagi klien (tulis hanya RPC pemilik tahap). Tabel lain (`kunjungan`, `tiket_antrean`, `pelayanan_*`, `petugas`) sudah terbuka untuk FO sebelum ini dan tidak diubah. Penanda: komentar fungsi `boleh_penanganan` memuat `202610140013` (dipakai penjaga rollback 0012). Rincian akses sebelum/sesudah: `docs/analysis/04-RBAC-MATRIX.md` §6.4. Pilihan berkas baru (bukan in-place 0012): satu keputusan akses yang berdiri sendiri, bisa di-rollback terpisah dari perbaikan review; 0012 tidak diubah (hanya rollback 0012 mendapat penjaga baru).

```
node scripts/apply-migration.mjs supabase/migrations/202610140013_fo_keterbukaan_data.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202610140013_fo_keterbukaan_data.sql --atomic
```

Dry-run terhadap produksi 2026-10-14 (read-only, di-ROLLBACK): berhenti di `PRASYARAT: tabel penanganan / boleh_penanganan belum ada (202610140003_fo_model_data)` (benar). Dry-run kedua rollback (0013 dan 0012 yang diberi penjaga baru) juga berhenti di penjaganya masing-masing tanpa perubahan. Klien (rekap tanpa batas "milik sendiri", kolom Front Office) aman di-deploy sebelum/sesudah 0013: tanpa 0013 RLS lama hanya membuat data FO tidak lengkap, tidak bocor. Uji perilaku: `scripts/test-fo-keterbukaan.mjs` (**belum dijalankan**; hanya di luar jam layanan; skrip menolak Senin-Jumat 07:00-16:59 WIB).

 (DETAIL `email`).
- keperluan WAJIB: trim; 10–500; minimal 10 karakter selain spasi (DETAIL `keperluan`).
- layanan saran: tetap opsional (`NULL` = "Belum tahu"); bila diisi wajib aktif (`LAYANAN_TIDAK_VALID`).

Semua penolakan field: `DATA_TIDAK_VALID` (22023) dengan DETAIL = nama field. Kontrak klien:
`docs/analysis/FO-ESKALASI-KONTRAK-RPC.md` §2.1. Penanda: komentar fungsi `fo_mulai_kunjungan` memuat `202610140014`.
KLIEN: halaman `/admin/fo/daftar` (semua field wajib) di-deploy sebelum atau bersamaan dengan migrasi; klien lama yang
mengosongkan HP/email/kategori/keperluan akan ditolak. Antrean offline: item lama tak sah ditolak permanen dan dibuang
(`galatFoMulaiPermanen` sudah memasukkan `DATA_TIDAK_VALID`); item yang sudah tercatat tetap `sudah_ada`.

    node scripts/apply-migration.mjs supabase/migrations/202610140014_walkin_data_lengkap.sql --atomic --dry-run
    node scripts/apply-migration.mjs supabase/migrations/202610140014_walkin_data_lengkap.sql --atomic

Dry-run terhadap produksi 2026-10-14 ±21:29 WIB (DB memuat 0013; di-ROLLBACK): seluruh berkas berhasil dieksekusi
(penjaga PRASYARAT lolos); dry-run rollback juga berhasil. Uji perilaku: `node scripts/test-walkin-data.mjs --apply
supabase/migrations/202610140014_walkin_data_lengkap.sql` (di luar jam layanan; ROLLBACK) 2026-10-14 ±21:29 WIB:
**96 lolos, 0 gagal**; snapshot katalog setelah rollback identik; baris SEBELUM == SESUDAH.
```

## Ledger migrasi produksi (status 2026-10-13)

**Fakta (diperiksa read-only pada 2026-10-13):**

- `supabase_migrations.schema_migrations` di produksi berisi **13 entri** dan **berhenti di `202607280005`**. Repo memuat **57** file, jadi **44 file (`202607290001` s.d. `202610090005`) tidak tercatat**. Penyebabnya: `scripts/apply-migration.mjs` tidak menulis ke ledger.
- Pembuktian per migrasi (keberadaan objek yang dibuat tiap migrasi di katalog produksi, plus kecocokan isi fungsi): **39 terpasang**, 0 sebagian, **1 tidak ditemukan** (`202609020001_estimasi_hari_libur`: indeks `idx_hari_libur_tanggal` dan policy `hari_libur_staff_write` tidak ada di produksi), **4 tidak dapat ditentukan** (`202608040001`, `202608080001`, `202608310001`: hanya objek bersama yang sudah ditimpa/ditambah migrasi lain; `202608310003`: berkas no-op). Rincian: `docs/analysis/LEDGER-VERIFIKASI-2026-10-13.md` dan `docs/analysis/DB-CHANGES.md` (bagian "Inventaris ledger 2026-10-13").
- Pencatatan retroaktif ke ledger **belum dilakukan dan menunggu konfirmasi CEO**. Skrip `scripts/fill-migration-ledger.mjs` sudah ada: default `--dry-run` (read-only, hanya mencetak), hanya migrasi berstatus `terpasang`, dan baru menulis dengan `--apply --yes`.

**Aturan:**

1. **Jangan `supabase db push` ke produksi sebelum ledger diisi.** Selama 44 file itu tidak tercatat, `db push` menganggapnya pending dan mencoba menerapkannya ulang berurutan; banyak yang tidak idempoten (mis. `CREATE POLICY` tanpa `DROP`). Setelah ledger diisi, kelima migrasi yang bukan `terpasang` tetap pending dan harus diputuskan satu per satu SEBELUM `db push`; khususnya `202609020001`, yang bila dijalankan akan membuat ulang policy `hari_libur_staff_write` yang sengaja di-DROP `202610080002`.
2. **Aturan T11: dilarang mengedit migrasi yang sudah ada** (termasuk "fix diam-diam"). Perbaikan, termasuk insiden produksi, = **migrasi forward baru** + test kontrak + SQL rollback di `docs/`. Bukan skrip ad-hoc ke produksi. Setiap migrasi baru dicatat di `docs/MIGRATIONS.md` dan `docs/analysis/DB-CHANGES.md` di commit yang sama. Dasar: `docs/superpowers/specs/2026-10-13-fondasi-dependensi-migrasi-error-publik-design.md` §4.
3. Selama migrasi baru masih diterapkan lewat `scripts/apply-migration.mjs` (tidak menulis ledger), ledger akan tertinggal lagi; ulangi verifikasi di bawah dan catat hasilnya.

**Menjalankan verifikasi (read-only, aman terhadap produksi):**

```bash
node scripts/verify-migration-ledger.mjs                  # laporan ke stdout + docs/analysis/LEDGER-VERIFIKASI-<tanggal WIB>.md
node scripts/fill-migration-ledger.mjs                    # dry-run pengisi ledger (tidak menulis apa pun)
```

Keduanya membaca `DIRECT_URL` dari `.env.local` (nilainya tidak pernah dicetak), memakai `BEGIN READ ONLY` + SELECT saja, dan berakhir dengan ROLLBACK. Parser penanda ada di `scripts/lib/migration-markers.mjs`; ujinya `src/test/migration-markers.test.ts`. Ujinya ikut `npm test` (ditempatkan di `src/test/` karena `vitest.config.ts` hanya meng-include `src/**` dan `supabase/migrations/**`).

## Fase 6 layanan dinamis: saran pengunjung lama pada isian Nama/HP Front Office (202611010001) — SUDAH DITERAPKAN (terverifikasi 2026-11-13)

| Versi | Berkas | Isi | Status |
|---|---|---|---|
| 202611010001 | `202611010001_fo_cari_pengunjung.sql` | `hp_normal(text)` (IMMUTABLE); indeks trigram `idx_kunjungan_nama_trgm`, `idx_kunjungan_hp_trgm`; RPC `fo_cari_pengunjung(p_q)` (FO/admin aktif; min 3 karakter/digit di server; maks 5 orang; HP disamarkan; tanpa data teranonimkan dan > 730 hari); RPC `fo_ambil_pengunjung(p_id)` (identitas penuh satu kunjungan terpilih; diaudit di `audit_log`; 60 per 10 menit per akun). Aditif: tanpa DELETE/DROP/UPDATE nilai lama, tanpa ekstensi baru. | **DITULIS, BELUM DITERAPKAN** |

**Urutan terap (hanya pemilik, atomik, dry-run dulu):** SESUDAH `202610310002` (dan seluruh rantai Fase 1-5 sebelumnya). Migrasi menolak berjalan bila `staf_lingkup` (202610290001), `sesi_valid` atau ekstensi `pg_trgm` belum ada.

```bash
node scripts/apply-migration.mjs supabase/migrations/202611010001_fo_cari_pengunjung.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202611010001_fo_cari_pengunjung.sql --atomic
```

**Perilaku bila belum diterapkan (aplikasi tidak crash):** formulir walk-in mem-probe RPC sekali; bila tidak ada, isian Nama/Nomor HP tetap input biasa (tanpa saran). Banner "Pernah berkunjung" lama sudah dihapus (sejak Fase 3 hanya menemukan kunjungan milik sendiri); datalist asal/instansi tidak berubah.

**Daftar periksa pemilik:**
1. Dry-run, lalu terapkan atomik setelah `202610310002`.
2. Sebagai akun FO: buka Registrasi > Walk-in, ketik 3 huruf nama pengunjung yang pernah datang: dropdown muncul di bawah isian Nama (<= 5 saran, HP tersamar `0812****789`). Pilih satu: nama/HP/email/asal/kategori terisi; "Kosongkan isian" membatalkan.
3. Ketik 3 angka di Nomor HP: saran muncul juga. Ketik nama baru yang belum pernah ada: tidak ada saran, formulir terkirim seperti biasa.
4. Sebagai akun Petugas Layanan atau pengunjung: `select fo_cari_pengunjung('budi')` ditolak `FORBIDDEN` (42501); isian Nama tidak menampilkan saran.
5. Pastikan pengunjung yang sudah dianonimkan (nama `[anonim]`) tidak muncul.
6. `select aksi, count(*) from audit_log where aksi = 'fo_ambil_pengunjung' group by 1` bertambah setiap kali saran dipilih (detail hanya id kunjungan, tanpa PII).
7. `EXPLAIN` pada `fo_cari_pengunjung` dengan tabel `kunjungan` besar memakai indeks trigram (pantau; bila lambat, laporkan).
8. `buku_tamu` terbaca semua FO untuk semua tanggal: SENGAJA (keputusan pemilik 2026-10-27); hanya ditandai nama pencatat di halaman Buku Tamu.
9. Rollback: `docs/rollback-fo-cari-pengunjung-202611010001.sql` (hanya menghapus objek baru; baris `audit_log` dibiarkan).

## Penutupan celah `tiket_antrean` (202611010002) — objek ada di produksi tetapi tidak terbukti khusus oleh migrasi ini, lihat status terverifikasi 2026-11-13

| Versi | Berkas | Isi | Status |
|---|---|---|---|
| 202611010002 | `202611010002_tiket_antrean_lingkup.sql` | `boleh_tiket_baca(kunjungan, layanan, tanggal)` (SECURITY DEFINER) dan policy `tiket_staff_select` diganti: `TO authenticated`, admin / FO Koordinator semua; selain itu `boleh_kunjungan()` atau, HARI INI (WIB), FO semua tiket dan petugas tiket layanannya | DITULIS, BELUM DITERAPKAN |

**Urutan terap (hanya pemilik, atomik, dry-run dulu):** SESUDAH `202611010001` (menolak berjalan bila `staf_lingkup`/`boleh_kunjungan` belum ada).

```bash
node scripts/apply-migration.mjs supabase/migrations/202611010002_tiket_antrean_lingkup.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202611010002_tiket_antrean_lingkup.sql --atomic
```

**Dampak yang terlihat pengguna:** FO dan petugas biasa tidak lagi membaca tiket HARI-HARI SEBELUMNYA milik rekan (mis. halaman Antrian dengan tanggal lampau, hitungan dasbor tanggal lampau). Hari ini tetap utuh (antrean, hitungan "selesai", rata-rata durasi). Koordinator dan admin sesuai lingkup. Riwayat lintas orang tersedia lewat halaman Rekap.

**Daftar periksa pemilik:** (1) dry-run lalu terapkan; (2) sebagai FO/petugas biasa buka Antrian hari ini: daftar, hitungan selesai, dan rata-rata durasi sama seperti sebelumnya; (3) buka tanggal lampau: tiket rekan tidak muncul, tiket sendiri tetap; (4) `EXPLAIN` pada `select count(*) from tiket_antrean where tanggal = current_date` (policy memanggil fungsi per baris; pantau pada data besar); (5) rollback: `docs/rollback-tiket-antrean-lingkup-202611010002.sql`.

**Terbukti dengan:** `node scripts/lokal-rantai/skenario-akses-data.mjs` (PGlite, seluruh rantai migrasi pada skema asli; sebelum migrasi ini 3 cek tiket gagal, sesudahnya 115/115 lolos). `buku_tamu` sengaja TIDAK dibatasi (keputusan pemilik): meja FO bersama, hanya ditandai nama pencatat di UI.

## Identitas pengunjung satu kesatuan (202611010003, 202611010004) — 0003 SUDAH DITERAPKAN; 0004 (backfill data) tidak terbukti lewat objek, lihat status terverifikasi 2026-11-13

Keputusan pemilik 2026-10-27: `kunjungan` adalah DATA INDUK yang diisi FO (email boleh kosong di FO); pengunjung yang dieskalasi wajib punya email nyata saat layanan selesai, dan identitas yang dilengkapi petugas layanan kembali ke data induk. Rencana: `docs/superpowers/plans/2026-11-01-identitas-satu-kesatuan.md`.

| Versi | Berkas | Isi | Status |
|---|---|---|---|
| 202611010003 | `202611010003_identitas_satu_kesatuan.sql` | `email_nyata`, `kunjungan_email_efektif`, `kunjungan_terapkan_identitas` (tulis balik, nilai terbaru menang, audit); trigger formulir OSS/Non OSS selesai (email nyata wajib + tulis balik); trigger `tiket_antrean` (tiket tidak bisa selesai tanpa email); `layanan_selesai_khusus` 5 argumen (+`p_identitas`, menggantikan 4 argumen); `chat_selesai_khusus` (identitas dan email diperiksa sebelum `chat_selesai`); FO pencatat membaca tahap, formulir, dan Pendataan Khusus kunjungannya (read-only) | DITULIS, BELUM DITERAPKAN |
| 202611010004 | `202611010004_backfill_identitas_kunjungan.sql` | BACKFILL data lama: mengisi kolom KOSONG `kunjungan` (email, HP, instansi) dari formulir selesai terbaru; tidak menimpa; jejak per kunjungan di `audit_log` | DITULIS, BELUM DITERAPKAN. **Mengubah data nyata** |

**Urutan terap (hanya pemilik, atomik, dry-run dulu):** `202611010003` SESUDAH `202611010002`, dalam satu jendela dengan deploy klien. `202611010004` hanya SESUDAH `202611010003` dan setelah daftar periksa di bawah.

```bash
node scripts/apply-migration.mjs supabase/migrations/202611010003_identitas_satu_kesatuan.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202611010003_identitas_satu_kesatuan.sql --atomic
# sesudah deploy klien dan pemeriksaan:
node scripts/apply-migration.mjs supabase/migrations/202611010004_backfill_identitas_kunjungan.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202611010004_backfill_identitas_kunjungan.sql --atomic
```

**Perilaku yang berubah (beritahu petugas):** tiket layanan TIDAK bisa diselesaikan bila pengunjung belum punya email nyata (formulir OSS/Non OSS: kolom Email wajib email valid, "Tidak berlaku" ditolak, tombol isian cepat email dicabut; layanan tanpa formulir: dialog Selesaikan punya isian "Email pengunjung"). Kunjungan yang selesai di FO tanpa eskalasi tidak terkena. Email akun Google/reservasi pengunjung dihitung sebagai email yang ada. Tiket lama yang belum selesai dan tak punya email akan menolak diselesaikan sampai email diisi.

**Klien lama + migrasi baru:** form OSS/Non OSS lama yang mengirim "Tidak berlaku" untuk email ditolak `EMAIL_WAJIB` (HTTP 422); karena itu terapkan migrasi bersama deploy klien.

**Daftar periksa pemilik:**
1. Dry-run lalu terapkan `202611010003` bersama deploy; `scripts/lokal-rantai/skenario-identitas.mjs` (PGlite, 46 cek) sudah membuktikan alurnya pada skema asli.
2. Buat pengunjung walk-in TANPA email di FO, eskalasi ke Helpdesk OSS, petugas OSS menyelesaikan dengan email nyata: `select email, kontak_hp, asal_instansi from kunjungan where id = ...` terisi; `select * from audit_log where aksi = 'pendataan_identitas_disatukan'` memuat nilai lama/baru; email survei terkirim ke email itu.
3. Coba selesaikan dengan "Tidak berlaku" di Email: ditolak dengan pesan jelas; tiket tetap `dilayani`.
4. Sebagai FO pencatat: halaman Penanganan > Riwayat menampilkan "Email: ..." dan "layanan selesai"; FO lain tidak melihat hasil itu.
5. Sebelum backfill, hitung baca-saja: `select count(*) from kunjungan k where coalesce(btrim(k.email),'')='' and exists (select 1 from pelayanan_oss o where o.kunjungan_id=k.id and o.status_draft='selesai' and o.email ~* '^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$')` (dan `pelayanan_perizinan`).
6. Backfill tidak mengirim notifikasi (status tidak berubah). Rollback: `docs/rollback-backfill-identitas-kunjungan-202611010004.sql` (hanya nilai yang masih sama).
7. Rollback `202611010003`: `docs/rollback-identitas-satu-kesatuan-202611010003.sql` (identitas yang sudah ditulis balik tidak dikembalikan; jejak di `audit_log`).
8. Tidak dicakup: chat live (pengunjung login Google selalu punya email, tidak ada perubahan antarmuka); FO Koordinator/FO lain membaca hasil lengkap hanya lewat data induk atau sesuai lingkup Fase 3.

## Data Pelayanan = Layanan lain (202611010005) — SUDAH DITERAPKAN (terverifikasi 2026-11-13)

Di Rekap, Helpdesk OSS dan Non OSS (volume terbanyak) punya tab sendiri; tab **Data Pelayanan** kini berisi Layanan lain saja. Pengecualian dilakukan di DB agar total, halaman, dan unduhan Excel ikut benar.

| # | Berkas | Isi | Status |
|---|---|---|---|
| 202611010005 | `202611010005_rekap_data_tanpa_form.sql` | `rekap_data_pelayanan` mendapat argumen ke-9 `p_tanpa_form boolean DEFAULT false`: bila TRUE, baris unit `layanan` milik Layanan berformulir (`layanan.form_pendataan IS NOT NULL`) dikecualikan di total dan di halaman; baris Front Office tidak pernah dikecualikan. Tanda tangan 8 argumen lama di-DROP dalam transaksi yang sama | DITULIS, BELUM DITERAPKAN |

Syarat: setelah `202610290002`. Hanya mengganti satu fungsi baca (tanpa perubahan data); lingkup akses §6.1 tetap ditegakkan `rekap_pelayanan_inti`; Rekap Harian dan Kinerja Petugas tidak berubah (tetap memuat semua Layanan).

```bash
node scripts/apply-migration.mjs supabase/migrations/202611010005_rekap_data_tanpa_form.sql --atomic --dry-run
node scripts/apply-migration.mjs supabase/migrations/202611010005_rekap_data_tanpa_form.sql --atomic
```

**Urutan deploy:** terapkan migrasi SEBELUM deploy aplikasi. Sebelum migrasi ada, tab Data Pelayanan menjawab 409 `MIGRASI_BELUM_DITERAPKAN` (aplikasi mengirim `p_tanpa_form`); tab Helpdesk OSS / Non OSS tidak mengirimnya dan tetap berjalan.

**Daftar periksa pemilik:**
1. Dry-run lalu terapkan; `scripts/lokal-rantai/skenario-akses-data.mjs` (PGlite, 132 cek, 17 di antaranya untuk migrasi ini) sudah membuktikan: total dan halaman tersaring, Front Office tetap ada, lingkup tidak melebar, panggilan 8 argumen bernama tetap jalan, anon ditolak.
2. Sebagai Admin pada rentang tanggal yang sama: tab Data Pelayanan tidak memuat baris Helpdesk OSS / Non OSS, dan total tab Helpdesk OSS + Non OSS + Data Pelayanan sama dengan total Data Pelayanan sebelum migrasi ini (Semua unit, Semua Layanan).
3. Unduh Excel dari tab Data Pelayanan: lembar Keterangan menyebut "Layanan lain (tanpa Helpdesk OSS dan Non OSS)"; `audit_log` `export_xlsx` memuat `tanpa_form: true`.
4. Petugas Helpdesk OSS: tab Data Pelayanan tidak muncul (lingkupnya hanya Layanan berformulir); datanya di tab Helpdesk OSS.
5. Rollback: `docs/rollback-rekap-data-tanpa-form-202611010005.sql` (mengembalikan fungsi 8 argumen 202610290002; jalankan SEBELUM `docs/rollback-rekap-terpadu-202610290002.sql`). Setelah rollback, tab Data Pelayanan menjawab 409 sampai kode dikembalikan.

## Pesan Perilaku lanjutan, absensi FO (202611030001-202611030003)

| # | Berkas | Isi | Rollback | Status |
|---|---|---|---|---|
| 202611030001 | `202611030001_pesan_perilaku_teks_wib.sql` | teks email/push survei menyebut "Pesan Perilaku"; `hitung_ikm` memakai tanggal WIB | `docs/rollback-pesan-perilaku-teks-wib-202611030001.sql` | **DITERAPKAN ke produksi 2026-10-28** (dry-run bersih) |
| 202611030002 | `202611030002_absensi_hadir_fo.sql` | tabel `absensi_hadir_fo` + RPC `fo_catat_hadir_layanan(layanan, nama manual, path foto)`; nama yang cocok petugas aktif ikut `catat_absensi` | `docs/rollback-absensi-hadir-fo-202611030002.sql` | **DITERAPKAN ke produksi 2026-10-28** (dry-run bersih) |
| 202611030003 | `202611030003_saran_pengaduan_pesan_perilaku.sql` | tabel `saran`; `pengaduan` +`sumber/kunjungan_id/pelapor_nama/undangan_id`; RPC `kirim_saran`, `kirim_pengaduan_survei`, `lacak_pengaduan_nomor`, `ringkasan_saran`, `ringkasan_pengaduan`; hak anon `submit_skm_response`/`get_skm_context` dicabut (SKM lama dihentikan) | `docs/rollback-saran-pengaduan-pesan-perilaku-202611030003.sql` | **DITERAPKAN ke produksi 2026-10-28** (dry-run bersih) |

Urutan (sudah ditempuh): migrasi aditif; aplikasi tahan bila belum diterapkan: bagian absensi FO/saran kosong, kirim saran/pengaduan memberi galat).
Penerapan: `doppler run --project lmh --config prd -- node scripts/terapkan-migrasi-berurutan.mjs --dry-run --berkas <f1> <f2>` lalu `--terapkan`.

## Storage R2 lanjutan (202611030004-202611030005)

| # | Berkas | Isi | Rollback | Status |
|---|---|---|---|---|
| 202611030004 | `202611030004_umkm_foto_https.sql` | fungsi `foto_umkm_semua_https` + CHECK `listing_umkm_foto_https` (elemen `foto_produk` wajib `https://`, NOT VALID) | `docs/rollback-umkm-foto-https-202611030004.sql` | **DITULIS, BELUM DITERAPKAN** (dry-run bersih) |
| 202611030005 | `202611030005_chat_lampiran.sql` | kolom `chat_pesan.lampiran_*` + CHECK + indeks pembersihan | `docs/rollback-chat-lampiran-202611030005.sql` | **DITULIS, BELUM DITERAPKAN** (dry-run bersih) |

Terapkan SEBELUM merge/deploy PR storage R2 (kode membaca kolom `lampiran_*`). Berkas Supabase Storage disalin ke R2 dengan `scripts/migrasi-r2/` (lihat README-nya).

## Tanggapan pengaduan (202611030006)

| # | Berkas | Isi | Rollback | Status |
|---|---|---|---|---|
| 202611030006 | `202611030006_pengaduan_tanggapan.sql` | `pengaduan.pelapor_email`; `kirim_pengaduan_survei` menyimpan email + email "diterima"; tabel `pengaduan_tanggapan`/`pengaduan_lampiran`; RPC `tanggapi_pengaduan`, `tanggapan_pengaduan_nomor`, `lampiran_pengaduan_nomor` | `docs/rollback-pengaduan-tanggapan-202611030006.sql` | **DITULIS, BELUM DITERAPKAN** (dry-run + uji perilaku rollback bersih) |

Memerlukan 202611030003. Lampiran (JPG/PNG/WEBP/PDF, 5 MB, maks 3) di R2 area `pengaduan-bukti`; DOCX/XLSX belum didukung.

## Pesan Perilaku publik: sapaan, saran, pengaduan anonim (202611030007-202611030008)

| # | Berkas | Isi | Rollback | Status |
|---|---|---|---|---|
| 202611030007 | `202611030007_public_url_dpmptsp.sql` | `site_settings.public_url` = `https://lmh.dpmptsp.web.id` (hanya bila kosong/domain lama) | `docs/rollback-public-url-dpmptsp-202611030007.sql` | **DITERAPKAN ke produksi** |
| 202611030008 | `202611030008_pesan_perilaku_publik.sql` | `get_survei_context` + `nama` (sapaan); `saran.sumber` boleh `publik` + RPC `kirim_saran_publik`; RPC `kirim_pengaduan_publik` (nomor laporan acak `P`+8, kontak dibuang bila anonim, `pengaduan.sumber='publik'`); `lacak_pengaduan_nomor`/`tanggapan_pengaduan_nomor`/`lampiran_pengaduan_nomor` melayani `wizard` dan `publik` | `docs/rollback-pesan-perilaku-publik-202611030008.sql` (menolak bila sudah ada data `publik`) | **DITULIS, BELUM DITERAPKAN** |

Memerlukan 202611030003 dan 202611030006. Terapkan SEBELUM merge/deploy: tanpa migrasi, `/saran` menjawab galat, sapaan tanpa nama, dan `/api/pengaduan` jatuh ke jalur lama (`buat_pengaduan`, nomor tiket lama, pelacakan butuh kontak).

## Chat wajib Google: gerbang identitas di database (202611030009)

| # | Berkas | Isi | Rollback | Status |
|---|---|---|---|---|
| 202611030009 | `202611030009_chat_identitas_google.sql` | `chat_identitas_diizinkan()` (nonanonim + identitas Google dari `auth.identities`/`app_metadata`; staf aktif dikecualikan; staf nonaktif ditolak); policy RESTRICTIVE INSERT pada `chat_sesi` dan `chat_pesan`; trigger BEFORE INSERT yang juga menjaga RPC SECURITY DEFINER; `service_role` dan cron tanpa JWT tetap lolos | `docs/rollback-chat-identitas-google-202611030009.sql` | **DITULIS, BELUM DITERAPKAN** |

Keputusan pemilik 2026-11-02: pengunjung wajib akun Google untuk chat. Sisi aplikasi (route `api/chat/*`, UI) sudah menegakkan aturan yang sama; migrasi ini menutup jalur tabel langsung. Terapkan hanya setelah lolos di staging (AGENTS.md). Akibat: akun anonim lama tidak bisa membuat sesi/pesan baru; data historis tidak diubah.

## Anonimitas saran dan pengaduan survei (202611030010 hotfix, 202611030011 lanjutan)

Keputusan pemilik 2026-11-02: label "Laporkan dengan anonim. DPMPTSP tidak akan tahu siapa Anda yang melaporkan." harus benar di server. Dipisah dua karena 0010 hanya memakai objek yang sudah di produksi, sedangkan 0011 baru berlaku setelah 202611030006, 202611030008, dan 202611010003 diterapkan.

| # | Berkas | Isi | Rollback | Status |
|---|---|---|---|---|
| 202611030010 | `202611030010_anonimitas_saran_pengaduan.sql` | HOTFIX. Trigger memutus semua kolom identitas pada kiriman anonim (`undangan_id`, kontak, nama, `sesi_chat_id`); UPDATE tidak boleh mengubah baris anonim; `saran.anonim` penanda baru; `created_at`/`updated_at` dan riwayat awal SEMUA baris anonim dibulatkan ke 00:00 WIB (agar tak bisa dicocokkan dengan jam mengisi survei); REVOKE `buat_pengaduan`. Blok PERINGATAN: pembersihan PERMANEN saran dan pengaduan anonim lama (tidak bisa dipulihkan rollback); query diagnostik tersedia di komentar. | `docs/rollback-anonimitas-saran-pengaduan-202611030010.sql` | **DITULIS, BELUM DITERAPKAN** |
| 202611030011 | `202611030011_anonimitas_lanjutan.sql` | RPC final ber-email, `kirim_saran_publik` ber-anonim, CHECK `pelapor_email`, REVOKE `kirim_pengaduan_publik`. Terapkan SESUDAH 202611030006, 202611030008, 202611010003. | `docs/rollback-anonimitas-lanjutan-202611030011.sql` | **DITULIS, BELUM DITERAPKAN** |

Batas yang tetap ada: isi tulisan pengirim sendiri dan log infrastruktur. Teks UI "tidak akan tahu" baru benar penuh setelah 0010 diterapkan; jangan deploy teks anonim baru sebelum itu. Terapkan hanya setelah lolos di staging (AGENTS.md).

## Layar TV: urutan, nama tampil, panggilan, token 8 angka (202611030012)

| # | Berkas | Isi | Rollback | Status |
|---|---|---|---|---|
| 202611030012 | `202611030012_layar_tv.sql` | `layanan.nama_layar` (1..40) dan `urutan_layar` (1..9999); `v_layar_antrian` + `nama_layar`/`urutan_layar`/`nama_tampil` di akhir; tabel `panggilan_layar` (hanya SELECT hari ini WIB untuk layar, publikasi Realtime, tanpa tiket_id); `panggil_tiket` mencatat tiap panggilan (penjaga 1 detik per tiket); `layar_token_baru()` 8 angka sebagai DEFAULT, CHECK 8 digit atau 32 hex lama (NOT VALID), `validate_layar_token` memakai btrim (tanpa rate limit, risiko diterima); pg_cron `layar_bersihkan` 00:05 WIB | `docs/rollback-layar-tv-202611030012.sql` | **DITULIS, BELUM DITERAPKAN** |

Hanya bergantung pada migrasi yang sudah di produksi. Penyaringan "layanan berjadwal hari ini" di layar memakai `layanan_status_hari_ini` (migrasi `202610280001`, belum diterapkan): tanpanya layar menampilkan semua layanan `tampil_di_layar`. Keputusan pemilik 2026-11-03: layar lama `/layar-antrian` dihapus; token layar 8 angka; urutan khusus layar; pengumuman 1 sampai 3.

## Masukan pengunjung: penangan pengaduan, SLA hari kerja, saran ditinjau (202611030013)

| # | Berkas | Isi | Rollback | Status |
|---|---|---|---|---|
| 202611030013 | `202611030013_masukan_pengunjung.sql` | `pengaduan.penangan_id`/`penangan_sejak`; `pengaduan_riwayat` jenis `status`/`tangani`/`ambil_alih`/`otomatis` dengan penangan lama/baru (baris non-status hanya lewat RPC); RPC `tangani_pengaduan`, `ambil_alih_pengaduan` (alasan 5-500), `linimasa_pengaduan`, `ringkasan_pengaduan_kerja`; view `v_pengaduan_kerja` (security_invoker) dengan SLA `hari_kerja_antara()` (verifikasi 3 hari kerja, penanganan 14, mendekati 2); `saran.ditinjau_pada`/`ditinjau_oleh`, RPC `tandai_saran_ditinjau(p_ids,p_ditinjau)`, `tandai_semua_saran_ditinjau`, `jumlah_saran_belum_ditinjau`; semua tercatat di `audit_log` | `docs/rollback-masukan-pengunjung-202611030013.sql` | **DITULIS, BELUM DITERAPKAN** |

Prasyarat hanya objek yang sudah di produksi; 0006 (tanggapan) dibaca dinamis bila ada. Tidak menyentuh RLS `tiket_antrean`/`kunjungan`. Terapkan hanya setelah staging lolos.

## Profil Saya: ubah nama, email notifikasi, operator harian (202611030014)

| # | Berkas | Isi | Rollback | Status |
|---|---|---|---|---|
| 202611030014 | `202611030014_profil_ubah_nama.sql` | `petugas.operator_aktif` (bawaan false); `petugas_ubah_profil` diperluas: nama (trim 2-100, tanpa kontrol/awalan rumus, audit nama lama/baru), HP, email notifikasi nyata (tolak domain login sintetis, verifikasi direset bila berubah), `operator_default` hanya bila `operator_aktif`; RPC Admin `admin_atur_operator(uuid,boolean)` beraudit | `docs/rollback-profil-ubah-nama-202611030014.sql` | **DITULIS, BELUM DITERAPKAN** |

Prasyarat: `email_nyata()` (`202611010003`, belum diterapkan), `sesi_valid`, `staf_saya`. Fungsi lama `absensi_isi_operator` tetap menyalin `operator_default` lama ke absensi (flag hanya mengatur form profil). Terapkan hanya setelah staging lolos.

## Akses Front Office: antrean terbuka, data kerja tertutup (202611030015)

| # | Berkas | Isi | Rollback | Status |
|---|---|---|---|---|
| 202611030015 | `202611030015_akses_fo_antrean.sql` | Cabang FO pada `boleh_kunjungan`/`boleh_baca_pendataan` diketatkan (kontak dan draf pekerjaan rekan tertutup); RPC berkolom aman `fo_antrean_daftar`, `fo_kunjungan_daftar`, `fo_pratinjau_reservasi` (Admin/FO aktif; Petugas ditolak); agregat angka saja `rekap_ringkasan_dilayani`; nama FO yang melayani | `docs/rollback-akses-fo-antrean-202611030015.sql` | **DITULIS, BELUM DITERAPKAN** |

**Peringatan urutan dan jendela rilis.** Urutan staging: `202610270001/0002` → `202610280001` → `202610290001/0002` → `202611010001/0002/0003/0005` → `202611030015` (0015 wajib sesudah `202611010003` agar hak FO pencatat tidak tertimpa). Aktifkan RLS ketat dan klien yang memakai RPC baru dalam SATU jendela rilis; RLS ketat tanpa klien baru mengosongkan antrean FO, klien baru tanpa RLS ketat tidak menutup kebocoran. Bukti perilaku lokal: `scripts/lokal-rantai/skenario-akses-fo.mjs` (PGlite, 53 cek). Rekap FO biasa tetap unit `fo` saja (tanpa tab Helpdesk OSS/Non OSS).

## Catatan penerapan hasil tinjauan akhir (2026-11-04)

- Migrasi `202611030011` dan `202611030013` WAJIB diterapkan dengan `--atomic`. Pada 0011, kegagalan di tengah mode non-atomik dapat meninggalkan trigger penjaga anonimitas saran (`trg_saran_anonim`) dalam keadaan mati.
- Rollback `docs/rollback-layar-tv-202611030012.sql` (`DROP TABLE panggilan_layar`) dan `docs/rollback-masukan-pengunjung-202611030013.sql` (menghapus riwayat penangan dan kolom penangan/ditinjau) bersifat destruktif dan tidak bisa dipulihkan. Hanya dijalankan pemilik, setelah ekspor data; agen dilarang menjalankannya ke DB non-lokal.
- Isi layar TV (`v_layar_antrian`, `panggilan_layar`) dapat dibaca anon tanpa token; token layar bukan kontrol akses DB. Isinya wajib bebas PII. Di staging, uji sekali bahwa payload Realtime untuk anon tidak memuat `tiket_id`.
- Migrasi perbaikan `202611040001_perbaikan_tinjauan_akhir.sql` (setelah 0015) menutup temuan keamanan P1 dan sejumlah P2; terapkan bersama 0015 dalam jendela rilis yang sama.

### 202611040001_perbaikan_tinjauan_akhir.sql (SUDAH DITERAPKAN, terverifikasi 2026-11-13)

Perbaikan hasil tinjauan keamanan, QA, dan UI 2026-11-04. Prasyarat: 202611030013, 0014, dan 0015 sudah diterapkan. Terapkan dengan `--atomic`, hanya setelah staging lolos, dalam jendela rilis yang sama dengan 0015 dan klien barunya.

- `fo_ambil_pengunjung`: FO non-Koordinator ditolak untuk kunjungan dalam jendela 7 hari yang bukan miliknya (menutup pemanenan HP/email lewat ID dari daftar antrean). Pengunjung lama di luar jendela tetap bisa didaftarkan ulang.
- `kirim_saran_publik`: hanya `service_role`; route `/api/saran` memakai service client. `catat_laju_publik(p_aksi, p_kunci, p_maks, p_jendela_detik)` (hanya `service_role`) = penghitung laju bersama di `anon_rate_limit` (`user_id` NULL, `action = '<aksi>:<sha256 IP>'`, kunci advisory per action); route saran memakai 5 kiriman per IP per 10 menit lintas instance dan menolak (503) bila pemeriksaan gagal.
- Pengaduan: kolom kerja, batas SLA, dan identitas/rute balasan pelapor (`pelapor_nama`, `pelapor_email`, `kontak`) terkunci dari UPDATE klien (berlaku juga untuk Admin); status pengaduan yang punya penangan hanya diubah penangan atau Admin; riwayat status wajib sesuai status saat itu; `linimasa_pengaduan` memeriksa `sesi_valid()` dan memberi `id` lampiran; `v_pengaduan_kerja` menambah `ada_bukti`.
- `fo_antrean_daftar`/`fo_kunjungan_daftar`: FO non-Koordinator hanya tanggal [hari ini-7, hari ini+1]; `fo_kunjungan_daftar` kini 5 argumen (`p_cari`, `p_status`, total terfilter); overload 3 argumen dibuang.
- Rekap: FO non-Koordinator dipaksa unit `fo` di fungsi inti; ringkasan "dilayani" hanya menghitung pelayanan berpenangan (sama dengan tabel Kinerja).
- Operator: `operator_aktif` masuk audit; mematikan izin mengosongkan `operator_default`.
- Rollback: `docs/rollback-perbaikan-tinjauan-akhir-202611040001.sql`, dijalankan SEBELUM rollback 0015/0014/0013. Skenario bukti: `node scripts/lokal-rantai/skenario-tinjauan-akhir.mjs` (102 cek).

## 202611090001_umkm_inti: UMKM tahap A G1 (belum diterapkan)

- Enam tabel baru privat dengan RLS dan tanpa hak langsung anon/authenticated/service_role;
  penanda `petugas.pemeriksa_umkm`, rahasia HMAC satu baris di schema privat tanpa grant.
- RPC pemeriksa: simpan revisi, daftar maksimal 20 (mendesak lalu tertua), pencarian nama semua status,
  detail, ambil alih, putusan, visibilitas, kontak tunggal tercatat, izin; RPC Admin untuk penanda.
  Identitas dan sesi diverifikasi DB; FO selalu ditolak untuk pekerjaan pemeriksa, termasuk nomor.
- `umkm_cari_profil(text,uuid)` mencocokkan bagian nama revisi terakhir tanpa peka kapital dengan wildcard literal,
  q trim 2..200 karakter, maksimal 20 hasil, id ASC dan cursor eksklusif; route GET `/api/admin/umkm-tugas/cari`.
  Antrean hanya revisi belum diputuskan atau mendesak. Kontak mensyaratkan pemegang dan pekerjaan terbuka tersebut;
  ambil alih tetap tersedia setelah putusan. Pencatatan izin mempertahankan nilai mendesak.
- Penanda hanya diubah RPC; aktivasi diri sendiri ditolak, INSERT memaksa false.
  Perubahan role/auth_user_id mencabut penanda dan mengisi nilai lama/baru audit, termasuk tanpa sesi pengguna;
  perubahan layanan_id mempertahankannya. Semua fungsi baru memakai `search_path = pg_catalog, pg_temp`.
- Empat status profil, snapshot publik tetap saat koreksi, pemulihan melalui review. Nomor baru membatalkan izin lama tanpa menghapus riwayat. Semua mutasi memakai UUID operasi/HMAC dan versi dengan row lock singkat; riwayat hanya referensi/status serta alasan bebas kontak.
- Proyeksi `umkm_profil_publik` hanya snapshot disetujui; tanpa NIB, alamat, kontak, kunci R2 atau data staf. Semua field teks publik/URL diperiksa kontak sebelum terbit. Foto lama tersembunyi tetap tersembunyi saat daftar penuh disalin; hide pada koreksi juga segera menyembunyikan foto cocok pada snapshot terbit. Riwayat memuat UUID foto/versi/penangan dan enum tindakan, tanpa payload privat.
- Foto unggahan di R2 private `umkm-draf`, maksimal 2 MiB; preview melalui JWT dan signed URL 60 detik. Presign dan konfirmasi draf memeriksa aktif/flag/role/sesi terkini, gagal tertutup bila kolom atau sesi belum tersedia; area lain tetap memakai aturan lama. Publikasi foto unggahan diselesaikan tiket 04, di luar G1.
- Bukti lokal: contract statis adjacency, test route JWT/no-store/validasi/galat, test perilaku `src/lib/umkm-katalog/database.test.ts`, dan skenario QA `scripts/lokal-rantai/skenario-umkm-a1.mjs`. Harness PGlite menerapkan seluruh rantai; tidak menyambung database nyata. Dua koneksi simultan diuji pada tiket 10; G1 membuktikan versi stale berurutan.
- Rollback operasional: `docs/rollback-umkm-inti-202611090001.sql` menutup sebelas RPC dan melepas pemicu penjaga
  penanda, mempertahankan data, audit dan bukti. Presign/konfirmasi draf tetap terbuka bagi akun yang memenuhi
  syarat; penanda tidak dikosongkan dan pencabutan otomatis role/auth berhenti. Gelombang berikutnya dikembalikan
  lebih dahulu. Rollback belum dijalankan pada produksi; pengaktifan ulang melalui migrasi maju baru.
- Perintah rilis sesudah persetujuan pemilik dan uji staging, belum dijalankan:
  `node scripts/apply-migration.mjs supabase/migrations/202611090001_umkm_inti.sql --atomic --dry-run`,
  lalu `node scripts/apply-migration.mjs supabase/migrations/202611090001_umkm_inti.sql --atomic`.
- Status saat ditulis: BELUM DITERAPKAN. Sejak itu terpasang di produksi (terverifikasi 2026-11-13).

## 202611090002 sampai 202611090004: UMKM tahap A G2 (belum diterapkan)

- `202611090002_umkm_katalog.sql`: proyeksi publik approved-only, pencarian DB maksimal 20 kartu,
  filter DISTINCT maksimal 200/dimensi, trigram dan cursor HMAC dengan snapshot/filter. Tambahan bukti
  ETag/ukuran/MIME pada foto, pointer copy publik dan antrean hapus privat. HEAD/CopyObject bersyarat
  melalui lapisan R2 setelah keputusan; tanpa byte gambar lewat server aplikasi. Kegagalan foto tidak
  membatalkan keputusan; retry eksplisit, salin baru dahulu sebelum antrean hapus. Cache 60 detik hanya
  kartu tanpa q/filter/cursor dan opsi filter; detail no-store, invalidasi tag setelah putusan/hide/darurat.
- `202611090003_umkm_pesan_laporan.sql`: dua tabel isi privat, receipt idempoten terpisah tanpa PII,
  guard shared memakai `anon_rate_limit` dan indeks aksi/waktu. Konstanta 10/600 detik per UID per aksi,
  30/86400 per UID per aksi dan 200/600 per aksi global, tanpa ambang ditampilkan ke pengunjung. Pesan dengan profil tidak terbit
  menyimpan NULL; laporan profil wajib, hanya dari detail. Penipuan/nomor_tampil mendesak dalam antrean.
  Antrean campuran memakai cursor text opaque, menggantikan signature uuid G1 sesuai keputusan PM;
  perubahan cast pada uji G1 mempertahankan semua assertion. Detail/ambil/selesai khusus pemeriksa aktif.
- `202611090004_umkm_pengawasan_darurat.sql`: agregat, durasi dan jejak aman untuk FO/admin aktif,
  pencarian hanya nama approved. Darurat sembunyikan hanya profil terbit atau catat pencabutan pada
  kontak terkini, tidak membaca nomor; alasan bersih, versi/operasi dan audit atomik, mendesak true.
  Pemeriksa pemegang menyelesaikan mendesak satu klik. Tidak ada tabel atau aksi tahan fase B.
- Ketiga migrasi tidak mengubah migrasi lama, perilaku marketplace, otorisasi akses nomor G1 atau tabel legacy.
  Semua tabel baru RLS tanpa grant langsung, semua RPC definer search_path terkunci dan grant eksplisit.
- Rollback berurutan: `docs/rollback-umkm-pengawasan-darurat-202611090004.sql`,
  `docs/rollback-umkm-pesan-laporan-202611090003.sql`, `docs/rollback-umkm-katalog-202611090002.sql`.
  Menutup endpoint dan menjaga data/bukti; tidak mengembalikan signature lama atau menghapus copy R2.
- Uji lokal: kontrak adjacent, route JWT/zod/envelope/no-store, storage HEAD/CopyObject dan kegagalan,
  DB pekerjaan/balasan pertama, serta A1/A2 pada rantai PGlite. Tidak membuktikan transaksi dua koneksi,
  IAM, bucket/CDN R2 sungguhan atau staging. Gate penuh/build dijalankan koordinator.
- Status saat ditulis: BELUM DITERAPKAN (UMKM `202611090001`-`0012` kemudian diterapkan 2026-11-09, terverifikasi 2026-11-13). Rilis hanya sesudah staging dan persetujuan pemilik
  melalui prosedur resmi `--atomic --dry-run`, lalu `--atomic`, satu migrasi sesuai urutan.

Perbaikan G2 sebelum penerapan: `0002` mengganti `ada_kontak` dengan pembuangan UUID/nominal Rp
dan perapatan pemisah sebelum pindai angka; rollback memulihkan fungsi G1. Tabel `foto_hapus`
menyimpan rencana salin sebelum CopyObject; publikasi memasang pointer dan menghapus rencana atomik.
Antrean melewati pointer aktif dan rencana lebih muda dari 5 menit. Penutupan hanya pemeriksa aktif;
FO memicu hapus melalui darurat, penyelesaian mendesak otomatis mencoba lagi. Detail dan respons
foto menyertakan hitungan hapus tertunda. `deleteObjects` memeriksa galat per objek.
`0003` membatasi pesan 1000/catatan 500 pada CHECK/RPC/zod dan menyatukan laporan baru kembar
(profil/foto/alasan) lewat indeks unik parsial; receipt sama sampai laporan ditutup.
Bucket privat/publik sama menonaktifkan draf dan publikasi foto. Ketiga migrasi masih belum diterapkan.

## 202611090005 sampai 202611090007: UMKM tahap A G3 (belum diterapkan)

- `202611090005_umkm_statistik.sql`: suka idempoten true/false untuk akun nonanon bukan staf;
  tanggal pertama tetap dan total dijaga trigger termasuk penghapusan akun. Kolektor service-only
  menulis dedup, harian dan total dalam satu transaksi, tanpa identitas mentah pada tabel kejadian.
  Satu sakelar admin bawaan mati; versi naskah dan waktu aktivasi masuk jejak. Guard global diam
  berhenti mencatat setelah 1000 kejadian per 600 detik. Baris sakelar hilang menolak pencatatan.
- Skor `5*L90+V90`, atau L90 saat sakelar mati; satu statement CTE membangun dan mengaktifkan
  snapshot. Hanya snapshot aktif disimpan; kegagalan transaksi mempertahankan snapshot terdahulu.
  Job `umkm_skor_harian` berjalan `0 19 * * *` UTC, yaitu 02.00 WIB.
- `202611090006_umkm_urutan.sql`: hanya `paling_sesuai`, menggantikan `terbaru`; kecocokan spesifik,
  kategori, nama/deskripsi mendahului skor, hash harian WIB dan id. Slot baru posisi 5/15 halaman
  pertama, cursor HMAC mengikat filter/snapshot/hari/key/id slot. Pergantian snapshot/hari memberi
  `SNAPSHOT_BERUBAH` 409 dan menginvalidasi cache sebelum mulai ulang.
  Detail memberi sakelar, kartu memberi suka/dilihat/baru; serupa maksimal 10.
- Laporan admin/pemeriksa berupa agregat tanpa nomor dan konten formulir, profil 20 per halaman;
  ekspor satu CSV maksimal 10000 profil dan 5000 kelompok, lewat utilitas CSV dan redaksi PII.
  Sakelar mati memberi null untuk statistik opsional, dilabeli "belum dicatat" pada layar/ekspor.
  CSV menormalkan titik koma pada teks dan mencantumkan waktu aktif sakelar berlabel WIB.
- `202611090007_umkm_retensi.sql`: DELETE pesan/laporan dan key retry setelah 180 hari,
  maksimal 500 per jenis per putaran. Jejak tidak bergantung pada keberadaan baris pekerjaan.
  Dedup 7 hari, harian/tanpa hasil 95 hari, bulanan 24 bulan; maksimal 20000 per jenis.
  Pemindahan kelompok harian kadaluwarsa ke bulanan dilakukan atomik dan idempoten, total tetap.
  Job `umkm_retensi_harian` berjalan `15 19 * * *` UTC, yaitu 02.15 WIB, tanpa HTTP.
- Foto draf tidak memakai antrean/status baru. Route cron menelusuri prefix R2 `umkm-draf/`,
  mulai dari key UUID acak sampai habis lalu dari awal sampai titik mulai. Objek >30 hari
  diperiksa lewat RPC service-role. Hanya revisi tayang dilindungi, termasuk foto tersembunyi;
  key bersama, tinjauan aktif <90 hari dan keputusan ditolak <30 hari juga dilindungi.
  Maksimal 1000 objek dihapus per panggilan; selesai false bila tenggat/batas menghentikan scan.
- Rollback berurutan: `docs/rollback-umkm-retensi-202611090007.sql`,
  `docs/rollback-umkm-urutan-202611090006.sql`, `docs/rollback-umkm-statistik-202611090005.sql`.
  Pulihkan aplikasi G2 bersamaan; rollback mempertahankan tabel, total, suka dan agregat.
  Penanda harian sampai hari ini WIB dihapus; suka tidak bisa dibatalkan selama rollback.
  Data yang sudah kedaluwarsa dan dihapus tidak dipulihkan oleh rollback.
- Prasyarat: seluruh G1/G2, pg_cron, key service server dan bucket R2 privat/publik terpisah.
  Jadwal HTTP 02.30 WIB serta publikasi dua naskah privasi adalah langkah rilis manusia.
  Belum ada pemasangan jadwal, aktivasi sakelar, akses credential atau penerapan ke database nyata.

## 202611090008 dan 202611090009: UMKM tahap B (belum diterapkan)

- `202611090008_umkm_permintaan.sql`: empat tabel privat perusahaan, Kebutuhan, permintaan dan pembukaan.
  Akun individu, consent perusahaan, potongan teknis 50 tanpa batas total, penjaga laju 60/600 detik
  dan 1000/hari untuk pengajuan. Auth dihapus menjadi UID NULL; bukti dan hitungan tetap.
- `202611090009_umkm_permintaan_petugas.sql`: keputusan manual atomik/idempoten, bantuan dengan kode
  12 karakter sekali pakai, pengambilalihan, hasil, tahan darurat, laporan dan retensi 730 hari.
  Izin yang dicabut, izin baru dan perubahan kontak tidak menghidupkan pembukaan lama.
  Pembukaan tidak dihitung kerja sama; hasil bawaan belum_diketahui.
- Aktor perusahaan dicatat di aktor_uid nullable pada riwayat; aktor_id petugas menjadi nullable.
  Jejak FO memakai LEFT JOIN dan label Pemohon, tanpa nomor, data perusahaan atau kontak pemohon.
  Semua tabel RLS tanpa grant langsung. Baca nomor hanya RPC pemohon asli dengan JWT nonanon.
  Ringkasan, laporan, CSV dan respons Setujui tidak memuat nomor UMKM.
- Retensi harian G3 mengosongkan teks Kebutuhan, rincian bantuan dan hash yang layak setelah 730 hari;
  maksimal 500 per putaran, tidak menghapus Kebutuhan yang masih dipakai permintaan belum layak.
  Status, pembukaan, hasil dan hitungan dipertahankan.
- Rollback berurutan: `docs/rollback-umkm-permintaan-petugas-202611090009.sql`, kemudian
  `docs/rollback-umkm-permintaan-202611090008.sql`, bersama pemulihan aplikasi G3.
  Rollback menutup nomor/modul B, memulihkan fungsi G3, serta mempertahankan tabel dan bukti.
  Rincian yang sudah dibersihkan retensi tidak dipulihkan.
- Prasyarat: tahap A 0001 sampai 0007; naskah privasi B diterbitkan pada rilis yang sama atau sebelumnya.
  RPC publik umkm_tahap_b menandai kesiapan; sebelum migrasi route memberi 503 tanpa fallback service-role.
  Staging lebih dulu sebelum produksi, melalui prosedur resmi; belum ada penerapan database nyata.

### Perbaikan G4 sebelum penerapan, 9 November 2026

- Migrasi 0008/0009 belum diterapkan dan diperbaiki langsung sesuai keputusan PM; manifest diregenerasi.
  Migrasi 0001 sampai 0007 tetap. Kebutuhan menambah ditutup_pada untuk dasar masa simpan sejak penutupan.
- Trigger UID perusahaan menjadi NULL menutup Kebutuhan aktif, membatalkan permintaan belum terbuka,
  dan memberi tanggal penutupan semua permintaan akun bila belum ada, termasuk nomor_dibuka.
- Retensi 730 hari mencakup Kebutuhan tertutup tanpa permintaan. Teks aktif tidak dikosongkan;
  permintaan yang masih dalam masa simpan menahan pengosongan teks Kebutuhan yang dirujuknya.
  Perusahaan tanpa akun dan tanpa rujukan Kebutuhan berteks dinetralkan setelah aktivitas terakhir 730 hari;
  perusahaan dengan akun tetap disimpan. Rincian bantuan/hash tetap dibersihkan tanpa menghapus hitungan.
- Detail pemeriksa menambah bantuan nama/kontak sebagai pembanding akun yang menautkan sampai retensi.
  Tahan dibatasi status diajukan, menunggu_izin, nomor_dibuka; ambil/lepas untuk butir ditahan tetap tersedia.
- Tambahan akhir rollback 0009 mempertahankan pembersihan tahap B setelah pemulihan fungsi tahap A.
  Rollback 0008 tidak menggantinya, tidak membuka nomor dan tidak mengembalikan rincian yang dibersihkan.
- Saat akun dihapus, tahan darurat permintaannya ikut dikosongkan agar butir keluar antrean,
  termasuk pembukaan yang pernah ditahan. Pembatalan biasa tetap menunggu pelepasan tahan oleh petugas.

### UMKM tahap C G5, 9 November 2026, belum diterapkan

- `202611090010_umkm_pemilik.sql`: kepemilikan berdasarkan UID akun nonanon dan persetujuan petugas,
  registrasi mandiri privat, perbaikan setelah ditolak, revisi draf dan pencabutan izin nomor sendiri.
  Terbit pertama mengesahkan pendaftar atomik; penolakan revisi tidak menolak pendaftarnya.
  Kolom UID pelaku mempertahankan bukti tanpa meniru identitas petugas; nomor tidak masuk riwayat.
- `202611090011_umkm_pemilik_integrasi.sql`: klaim dalam antrean yang sama, putusan manual idempoten,
  detail akun hanya bagi pemeriksa, statistik profil sendiri dengan tren 30 hari WIB dan penerima
  paling banyak 20 nama perusahaan/tanggal per halaman. Suka pemilik sendiri tidak dihitung.
- Kedua migrasi maju dari 0009 dan diuji di PGlite. Tidak mengubah migrasi 0001 sampai 0009,
  data nyata, konfigurasi deployment atau kredensial. Manifest dan daftar migrasi menyertakan keduanya.
- Rollback berurutan: `rollback-umkm-pemilik-integrasi-202611090011.sql`, lalu
  `rollback-umkm-pemilik-202611090010.sql`, bersama pemulihan aplikasi tahap B.
  RPC tahap C ditutup; tabel, kolom pelaku dan bukti tetap disimpan. Tahap B tetap berjalan.

### Perbaikan UMKM tahap C G5, 9 November 2026, belum diterapkan

- 0010 dan 0011 diperbaiki langsung karena belum di-commit dan belum diterapkan; entri manifest keduanya
  dihapus lalu diregenerasi. Migrasi 0001 sampai 0009 tetap.
- 0010: draf pemilik pada profil disembunyikan ditolak `KONFLIK_STATUS`; pemicu `umkm_jaga_sumber_mandiri`
  mempertahankan sumber mandiri saat petugas menyimpan; `perubahan` pada daftar/detail pemilik; catatan petugas
  hanya dari penolakan revisi terakhir milik akun itu; detail pemilik tanpa UID/ID pelaku dan pemeriksa foto.
- 0011: RPC `umkm_cabut_kepemilikan` bagi pemeriksa, `pemilik_terdaftar` di detail tugas (maksimal 20),
  keterangan pemilik dengan LEFT JOIN, jejak FO berlabel "Pemilik usaha" tanpa data akun.
- Rollback 0011 menambah stub `MODUL_BELUM_TERSEDIA` untuk RPC cabut dan mengembalikan jejak versi 0009;
  rollback 0010 melepas pemicu sumber mandiri.

### Deteksi kontak kata utuh UMKM, 9 November 2026, belum diterapkan

- `202611090012_umkm_kontak_kata_utuh.sql`: `umkm_private.ada_kontak` hanya menganggap wa.me, wa.link,
  whatsapp.com, t.me, dan linktr.ee sebagai tautan bila muncul sebagai kata utuh. Kalimat wajar seperti
  "PT. Mekar Jaya" atau "sehat. Menggunakan bahan alami" tidak lagi menahan Terbitkan. Deteksi nomor, email,
  `tel:`, dan `mailto:` tidak berubah. Tidak mengubah data.
- Terapkan sesudah 0011 dengan `--atomic`. Rollback: `docs/rollback-umkm-kontak-kata-utuh-202611090012.sql`
  mengembalikan fungsi versi 0002.

### Penerapan UMKM 0001 sampai 0012 ke produksi, 9 November 2026

- Diterapkan 21.25 WIB ke `aws-1-ap-southeast-1.pooler.supabase.com` atas persetujuan pemilik, dalam SATU
  transaksi (`apply-migration.mjs <gabungan 0001..0012> --atomic --yes`) sesudah dry run gabungan yang sama bersih.
- Staging belum ada (konfigurasi `stg` kosong); pemilik memutuskan langsung ke produksi sesudah dry run.
- `verify-migration-ledger.mjs` sesudahnya: 202611090001 sampai 202611090012 berstatus terpasang.
  Ledger `supabase_migrations.schema_migrations` tidak diisi, sama seperti migrasi sebelumnya lewat skrip ini.
- Rollback berurutan terbalik memakai `docs/rollback-umkm-*` (0012 lalu 0011 sampai 0001), data lama tidak tersentuh.

## 202611100001 sampai 202611100003: UMKM produk, foto utama, formulir rapi (P-38 sampai P-40)

- `202611100001_umkm_produk_skema.sql`: kolom `umkm_revisi` kecamatan, nama_pemilik (tertutup), bentuk_usaha,
  tahun_mulai, omzet_rentang, tenaga_kerja_rentang; tabel `umkm_produk` (maksimal 20 per revisi, kapasitas
  semua atau tidak); `umkm_foto.utama` dan `produk_urutan`; validasi taksonomi 31 kategori dan 15 kab/kota;
  peringatan kontak ikut memeriksa kecamatan, teks produk, dan angka kapasitas.
- `202611100002_umkm_produk_mutasi.sql`: `tulis_revisi`/`salin_revisi` menggantikan semua INSERT revisi di
  `mutasi` dan `mutasi_pemilik`; pendaftar boleh memakai foto di `umkm-draf/<auth_uid>/`.
- `202611100003_umkm_produk_baca.sql`: profil publik memuat produk, foto utama, label omzet (hanya Rp50 juta ke
  atas) dan skala (hanya bila label omzet tampil); pencarian nama produk; detail petugas dan pemilik memuat produk.
- Rollback: `docs/rollback-umkm-produk-202611100001-0003.sql` memulihkan 10 fungsi lama, tanpa DROP tabel/kolom.

### Penerapan ke produksi, 10 November 2026

- Dry run ketiganya dalam SATU transaksi lalu ROLLBACK: bersih
  (`doppler run --project lmh --config prd -- node scripts/terapkan-migrasi-berurutan.mjs --dry-run --berkas ...`).
- Diterapkan 12.56 WIB ke `aws-1-ap-southeast-1.pooler.supabase.com` atas persetujuan pemilik, sesudah CI PR #24
  lulus, dengan `--terapkan` (COMMIT per berkas): 0001 145 ms, 0002 45 ms, 0003 37 ms. Staging belum ada.
- Verifikasi baca-saja sesudahnya: enam kolom revisi, dua kolom foto, tabel `umkm_produk`, tujuh fungsi baru,
  `mutasi`/`mutasi_pemilik` memakai `tulis_revisi`, `umkm_profil_publik` versi baru; anon tetap boleh
  `umkm_profil_publik` dan tidak boleh `umkm_private.produk_json`. Katalog produksi 0 profil saat penerapan.

## 202611110002 dan 202611110003: refaktor G2, lencana navigasi dan indeks pencarian UMKM (SUDAH DITERAPKAN)

Aditif (kode lama tidak memakainya; kode refaktor memakainya dengan jalur cadangan bila fungsi belum ada).

- `202611110002_nav_lencana.sql`: fungsi `nav_lencana_saya(...)` (`SECURITY INVOKER`, RLS pemanggil tetap membatasi angka)
  menggantikan sampai 8 kueri head-count per tik di sidebar admin. Rollback: `docs/rollback-nav-lencana-202611110002.sql`.
- `202611110003_umkm_cari_indeks.sql`: indeks trigram `umkm_katalog_spesifik`, `umkm_katalog_kategori`,
  `umkm_produk_nama_trgm` dan `umkm_cari_katalog` ditulis ulang (hasil dan urutan identik dengan `202611100003`).
  Rollback: `docs/rollback-umkm-cari-indeks-202611110003.sql`.
- Diterapkan 2026-11-11 ke pooler Supabase `aws-1-ap-southeast-1` (produksi) atas persetujuan pemilik, atomik
  (`--atomic`, didahului `--dry-run`). Staging tidak ada; bukti perilaku lokal = harness PGlite dan test kontrak.
  Pengukuran sesudahnya: `docs/superpowers/audits/ukur/hasil-sesudah-g2.md` (pencarian kata kunci 104 ke 20 ms hangat).
- Migrasi rekap `202611110001` TIDAK dibuat: SQL rekap sudah cepat (4-17 ms hangat).

### Status penerapan terverifikasi (2026-11-13)

Pemeriksaan baca-saja terhadap produksi (pooler Supabase `aws-1-ap-southeast-1`, `scripts/verify-migration-ledger.mjs`:
`BEGIN READ ONLY`, hanya SELECT, ROLLBACK). Ledger `supabase_migrations.schema_migrations` memuat 68 entri sampai
`202610140015`; 57 file sesudahnya tidak tercatat karena diterapkan lewat `apply-migration.mjs`, yang tidak menulis ledger.

- **Terbukti terpasang (48 migrasi tak tercatat):** seluruh Fase 1-5 (`202610270001` s.d. `202610310003`), `202611010001`,
  `202611010003`, `202611010005`, survei `202611020001`-`0003`, `202611030001`-`0006`, `0008`-`0015`, `202611040001`,
  UMKM `202611090001`-`0012` dan `202611100001`-`0003`, serta G2 `202611110002`-`0003`.
- **Tak terbukti lewat objek (8), bukan tanda masalah:** `202608040001`, `202608080001`, `202608310001`, `202608310003`,
  `202611010002`, `202611010004` (backfill data), `202611020004`, `202611030007` (data/fungsi bersama atau tanpa DDL terukur).
- **Satu objek hilang:** `202609020001_estimasi_hari_libur` kehilangan indeks `idx_hari_libur_tanggal` (dampak performa kecil).
  JANGAN diterapkan ulang: migrasi itu membuat ulang policy `hari_libur_staff_write` yang sengaja di-DROP oleh `202610080002`.
- **Tidak ada migrasi yang menunggu untuk diterapkan** pada kode refaktor G0-G10.
- Jangan menjalankan `supabase db push --include-all` di produksi: ledger belum diisi, jadi 57 migrasi itu dianggap pending.

## Peran Petugas Layanan / FO / Admin (2026-11-16, DITULIS, BELUM DITERAPKAN ke produksi)

Keputusan: [ADR 0004](adr/0004-lingkup-peran-petugas-layanan-fo-admin.md). Bukti lokal: skenario PGlite `scripts/lokal-rantai/skenario-baru-*.mjs`. Terapkan berurutan, satu jendela dengan rilis UI `/petugas/*` (UI baru memanggil RPC `staf_modul`, `lihat_data_pelayanan`, `pendataan_khusus_*`).

| Versi | Isi |
|---|---|
| `202611160001_lingkup_layanan_staf.sql` | `layanan.modul` (umkm/investasi), helper `lingkup_layanan_saya()` / `staf_modul()`; petugas membaca seluruh layanannya, FO membaca semua (baca-saja), rekap berlingkup; RPC UMKM memakai modul; `umkm_atur_pemeriksa` dihentikan; `lihat_data_pelayanan` + audit. |
| `202611160002_pendataan_khusus_langkah.sql` | `layanan_mulai` membuat tahap penanganan; draf `pendataan_khusus_draf` + RPC simpan/baca; definisi aktif terbaru; satu jalur Selesai dengan validasi wajib; saklar `layanan.pendataan_khusus_aktif`. |
| `202611160003_buku_tamu_ekspor.sql` | `buku_tamu.waktu_keluar`, `menemui_petugas_id`, RPC checkout idempoten. |

Sebelum menerapkan: tampilkan host, daftar tiga migrasi, dan minta persetujuan pemilik (Batas keras CLAUDE.md). Isi `layanan.modul` untuk layanan produksi (Matchmaking UMKM = `umkm`, Investment Gallery = `investasi`) dicek dulu.
