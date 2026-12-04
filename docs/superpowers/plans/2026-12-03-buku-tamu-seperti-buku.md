# Buku Tamu seperti buku — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Buku Tamu menampilkan semua tamu bernomor seperti buku (filter tanggal + kata kunci), tanpa catat keluar, "Bertemu siapa" diketik dengan saran, Tujuan/Keperluan wajib, dan bisa dilihat Petugas Layanan.

**Architecture:** Satu migrasi memperluas policy SELECT `buku_tamu` ke `petugas`. API GET terbuka untuk semua staf (nama pencatat dilengkapi lewat service client karena RLS `petugas` menutup baris orang lain); POST/ekspor tetap Admin + FO; PATCH catat keluar dihapus. UI tab Buku Tamu dipakai ulang dalam `modus="lihat"` untuk halaman baru `/petugas/buku-tamu`.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, Supabase (RLS), zod, Vitest + Testing Library, ExcelJS.

**Spec:** `docs/superpowers/specs/2026-12-03-buku-tamu-seperti-buku-design.md`

## Global Constraints

- Kerjakan di branch baru `fitur/buku-tamu-seperti-buku` dari `main` (`git switch -c fitur/buku-tamu-seperti-buku main`; perubahan lokal yang belum di-commit ikut terbawa, jangan di-stage). Commit lokal per task, **tanpa** trailer/atribusi Claude atau Anthropic. Tanpa `git push`.
- Dilarang menjalankan `node scripts/apply-migration.mjs`, `npm run test:rls`, `scripts/selftest-wp*.mjs`, `scripts/verify-wp*.mjs`, atau membaca `.env*`.
- Migrasi = file baru `202612030001_*.sql` + test kontrak di sebelahnya; migrasi lama tidak diedit.
- "Hari ini" lewat `todayWIB()` dari `src/lib/time.ts`.
- Teks UI persis: label `Bertemu siapa`, `Tujuan/Keperluan`, kolom `No.`, tombol `Hari ini` dan `Tampilkan semua`.
- Saran "Bertemu siapa", urutan persis: `Kepala Dinas`, `Sekretaris Dinas`, `Kasubbag Umum Kepegawaian`, `Penanaman Modal`, `Perizinan`.
- Pagar `src/test/anggaran-kode.test.ts` tetap hijau (tanpa `select('*')`, `window.confirm`, warna/z-index literal). Angka yang turun: perbarui `anggaran-kode.json`.
- Test sempit: `npx vitest run --pool=vmForks <file>`.

## Review Focus

1. Petugas membuka daftar: kolom "Dicatat oleh" harus berisi nama, bukan "—" (RLS `petugas` hanya membuka baris sendiri) → test di Task 3.
2. Kata kunci berisi `,` `(` `)` `.` `%` kini juga dipakai untuk `keperluan.ilike`; tidak boleh menyisipkan filter PostgREST → test di Task 3.
3. Query hanya `dari` tanpa `sampai` (atau sebaliknya) → 400, bukan diam-diam "hari ini" → test di Task 3.
4. Data lama: `keperluan` null dan `menemui_petugas_id` terisi tetap tampil (keperluan "—", nama yang ditemui dari teks/relasi) → test di Task 6.
5. Nomor urut di halaman 2 dengan total 120: baris pertama bernomor 70, bukan 51 atau 1 → test di Task 4 dan Task 6.

---

### Task 1: Migrasi izin baca semua staf

**Files:**
- Create: `supabase/migrations/202612030001_buku_tamu_baca_semua_staf.sql`
- Create: `supabase/migrations/202612030001_buku_tamu_baca_semua_staf.test.ts`
- Modify: `docs/MIGRATIONS.md` (entri baru, judul "BELUM DITERAPKAN")

**Interfaces:**
- Produces: policy `buku_tamu_staff_select` = `FOR SELECT TO authenticated USING (public.sesi_valid() AND public.peran_saya() IN ('admin', 'front_office', 'petugas'))`. INSERT/UPDATE/DELETE tidak berubah.

- [ ] **Step 0: Buat branch** `git switch -c fitur/buku-tamu-seperti-buku main`; pastikan `git status` hanya membawa berkas lokal lama yang tidak di-stage.

- [ ] **Step 1: Tulis test kontrak** (pola `202611160003_buku_tamu_ekspor.test.ts`, impor `mengandungKontrolTransaksi`):

```ts
it('policy baca buku_tamu mencakup petugas, tetap sesi_valid', () => {
  expect(sql).toContain('DROP POLICY IF EXISTS buku_tamu_staff_select ON public.buku_tamu');
  expect(sql).toMatch(/CREATE POLICY buku_tamu_staff_select ON public\.buku_tamu FOR SELECT TO authenticated\s+USING \(public\.sesi_valid\(\) AND public\.peran_saya\(\) IN \('admin', 'front_office', 'petugas'\)\)/);
});
it('hanya menyentuh policy SELECT; aditif dan tanpa kontrol transaksi', () => {
  expect(sql).not.toMatch(/buku_tamu_staff_insert|buku_tamu_admin_update|buku_tamu_admin_delete/);
  expect(sql).not.toMatch(/DROP (?:TABLE|COLUMN)|TRUNCATE|DELETE FROM|ALTER TABLE/i);
  expect(mengandungKontrolTransaksi(sql)).toBe(false);
});
```

- [ ] **Step 2: Jalankan, harus gagal** — `npx vitest run --pool=vmForks supabase/migrations/202612030001_buku_tamu_baca_semua_staf.test.ts` → FAIL (berkas SQL belum ada).
- [ ] **Step 3: Tulis SQL** dengan komentar kepala Indonesia (alasan: Buku Tamu dibaca semua staf, keputusan pemilik 2026-12-03; tulis tetap Admin + FO). Tambah entri `docs/MIGRATIONS.md`.
- [ ] **Step 4: Jalankan lagi** → PASS.
- [ ] **Step 5: Commit** `feat(buku-tamu): migrasi izin baca buku tamu untuk semua staf`.

---

### Task 2: Aturan isian bersama dan POST

**Files:**
- Create: `src/lib/buku-tamu/aturan.ts`, `src/lib/buku-tamu/aturan.test.ts`
- Modify: `src/app/api/admin/buku-tamu/route.ts` (skema `body`, POST, hapus `PATCH` + skema `keluar`)
- Modify: `src/app/api/admin/buku-tamu/buku-tamu.validasi.test.ts`, `src/app/api/admin/buku-tamu/buku-tamu.g6.test.ts` (hapus test PATCH)

**Interfaces:**
- Produces (`aturan.ts`, murni, aman untuk klien):
  - `SARAN_BERTEMU: readonly string[]` (lima nilai di Global Constraints, urutan sama)
  - `periksaBertemu(raw: string): string | undefined` → `'Tulis siapa yang ingin ditemui (minimal 2 karakter).'` bila `raw.trim().length < 2`
  - `periksaKeperluan(raw: string): string | undefined` → `'Tulis tujuan/keperluan tamu (minimal 2 karakter).'` bila `raw.trim().length < 2`
- Produces (API): POST menerima `{ nama, instansi?, no_hp?, bertemu?, tujuan?, waktu_masuk? }` (strict). `menemui_petugas_id` ditolak 400. Galat isian di `details.{nama,instansi,no_hp,bertemu,tujuan}`; `error` = galat pertama dengan urutan itu. Insert tidak lagi mengirim `menemui_petugas_id`. Route tidak lagi mengekspor `PATCH`.

- [ ] **Step 1: Tulis test**
  - `aturan.test.ts`: `expect(SARAN_BERTEMU).toEqual(['Kepala Dinas','Sekretaris Dinas','Kasubbag Umum Kepegawaian','Penanaman Modal','Perizinan'])`; `periksaBertemu(' a ')` = pesan di atas; `periksaBertemu('Perizinan - Pak Budi')` undefined; `periksaKeperluan('')` = pesan; `periksaKeperluan('Konsultasi')` undefined.
  - `buku-tamu.validasi.test.ts`: (a) tanpa `tujuan` → 400, `details.tujuan` = `['Tulis tujuan/keperluan tamu (minimal 2 karakter).']`, insert tidak dipanggil; (b) `bertemu: 'x'` → 400, `details.bertemu` berisi pesan `periksaBertemu`; (c) badan berisi `menemui_petugas_id` → 400; (d) badan lengkap `bertemu: 'Perizinan - Pak Budi', tujuan: 'Konsultasi izin'` → 201, payload insert `toMatchObject({ menemui_siapa: 'Perizinan - Pak Budi', keperluan: 'Konsultasi izin' })` dan `not.toHaveProperty('menemui_petugas_id')`. Ganti test "POST meneruskan petugas yang ditemui…" dengan (d). Data uji lain yang sudah ada ditambah `tujuan`.
  - `buku-tamu.g6.test.ts`: hapus dua test PATCH; tambahkan `expect('PATCH' in await import('./route')).toBe(false)`.
- [ ] **Step 2: Jalankan ketiga berkas test** → FAIL.
- [ ] **Step 3: Implementasi** `aturan.ts`; di route: `bertemu` dan `tujuan` jadi `z.string().max(200|500).optional()` lalu diperiksa `periksaBertemu`/`periksaKeperluan` di peta `galat` bersama nama/instansi/HP; `keperluan: b.tujuan.trim()`; hapus cabang `23503`.
- [ ] **Step 4: Jalankan lagi** → PASS.
- [ ] **Step 5: Commit** `feat(buku-tamu): tujuan/keperluan wajib, bertemu siapa teks bebas, hapus catat keluar API`.

---

### Task 3: Daftar dan ekspor untuk semua staf

**Files:**
- Modify: `src/lib/buku-tamu/server.ts`, `src/lib/buku-tamu/export.ts`
- Modify: `src/app/api/admin/buku-tamu/route.ts` (GET), `src/app/api/admin/buku-tamu/export/route.ts`
- Test: `src/app/api/admin/buku-tamu/buku-tamu.g6.test.ts`, `src/lib/buku-tamu/server.test.ts`

**Interfaces:**
- Produces (`server.ts`):
  - `guardBacaTamu()` — seperti `guardTamu` tetapi menerima `admin`, `front_office`, `petugas`. `guardTamu` tetap Admin + FO (POST dan ekspor).
  - `tanggalTamu(q: FilterTamu): { dari: string; sampai: string } | null` — `null` bila `dari` dan `sampai` kosong.
  - `queryTamu` / `queryEksporTamu`: refine = `dari` dan `sampai` diisi berpasangan (atau keduanya kosong) dan `sampai >= dari`; batas `MAKS_RENTANG_HARI` dihapus.
  - `kueriTamu`: `gte`/`lte` hanya bila `tanggalTamu` bukan null; `or` = `nama,asal,menemui_siapa,keperluan` `.ilike`, sanitasi karakter tetap.
  - `lengkapiPencatat(rows: BarisTamu[]): Promise<BarisTamu[]>` — baris dengan `dicatat_oleh` tetapi tanpa `pencatat?.nama` diisi dari `getServiceClient().from('petugas').select('id, nama').in('id', ids)`; client null/galat = baris dikembalikan apa adanya. Dipanggil GET sebelum `petaTamu`.
- Produces (`export.ts`): kolom `['No.', 'Waktu masuk (WIB)', 'Nama', 'Asal', 'HP', 'Tujuan/Keperluan', 'Bertemu siapa', 'Dicatat oleh']`; `No.` baris ke-`i` = `rows.length - i`. Catatan terpotong: `'Data terpotong pada 50.000 baris. Persempit rentang tanggal atau pencarian.'`
- Produces (ekspor route): nama berkas `buku-tamu-${dari}-sd-${sampai}.${format}` atau `buku-tamu-semua.${format}`; detail audit `{ dari: r?.dari ?? null, sampai: r?.sampai ?? null, pencarian, total_rows, truncated }`.

- [ ] **Step 1: Tulis test** di `buku-tamu.g6.test.ts`:
  - GET tanpa tanggal → 200, tidak ada panggilan `gte`/`lte`.
  - `it.each` invalid diganti: `?dari=2026-02-30`, `?dari=2026-11-16&sampai=2026-11-01`, `?dari=2026-11-01` (tanpa sampai), `?sampai=2026-11-01` → 400; `?dari=2020-01-01&sampai=2026-11-16` → 200.
  - `q=Maju` → argumen `or` memuat `keperluan.ilike.%Maju%`; `q=x),nama.eq.y` → argumen `or` tidak memuat `nama.eq`.
  - Ganti test "petugas dan anonim ditolak": petugas GET → 200, ekspor → 403, POST → 403; anonim ekspor → 401.
  - Petugas GET dengan `pencatat: null` dan `getServiceClient` yang membalas `petugas` `[{ id: 'p1', nama: 'FO Satu' }]` → `items[0].dicatat_nama === 'FO Satu'`; service client null → 200 dengan `dicatat_nama === null`.
  - Ekspor XLSX: baris 1 = kolom baru di atas; baris 2 memuat `1` dan `"'+6281234567890"`.
  - Ekspor tanpa tanggal: `Content-Disposition` memuat `buku-tamu-semua.xlsx`; `JSON.stringify(mocks.insert.mock.calls[0][0])` memuat `"dari":null`.
- [ ] **Step 2: Jalankan** `buku-tamu.g6.test.ts` dan `src/lib/buku-tamu/server.test.ts` → yang baru FAIL.
- [ ] **Step 3: Implementasi** sesuai Interfaces; mock service client di test perlu `from('petugas')` selain `insert` audit.
- [ ] **Step 4: Jalankan lagi** → PASS (termasuk `buku-tamu.validasi.test.ts`).
- [ ] **Step 5: Commit** `feat(buku-tamu): daftar semua tamu untuk semua staf, cari keperluan, ekspor bernomor`.

---

### Task 4: Lapisan data klien dan logika murni

**Files:**
- Modify: `src/lib/data/buku-tamu.ts`, `src/lib/data/buku-tamu.test.ts`
- Modify: `src/app/admin/fo/registrasi/_logika/bukuTamu.ts`, `src/app/admin/fo/registrasi/_logika/bukuTamu.test.ts`

**Interfaces:**
- Produces (`lib/data/buku-tamu.ts`):
  - `FilterBukuTamu { dari: string; sampai: string; q: string }` — `dari`/`sampai` `''` = semua.
  - `paramFilter(f)` — `dari` dan `sampai` hanya dikirim bila keduanya terisi; `q` bila setelah trim tidak kosong.
  - `MasukanTamu { nama; instansi; no_hp; bertemu; tujuan: string }` (tanpa `menemui_petugas_id`).
  - `catatKeluar` dihapus.
  - `unduhBukuTamu` nama cadangan: `buku-tamu-${dari}-sd-${sampai}.${format}` atau `buku-tamu-semua.${format}`.
- Produces (`_logika/bukuTamu.ts`):
  - `galatRentang(dari, sampai)`: keduanya `''` → undefined; salah satu `''` → `'Pilih tanggal awal dan akhir.'`; terbalik → pesan lama; tanpa batas hari.
  - `adaFilter(f: FilterBukuTamu): boolean` = ada `dari`, `sampai`, atau `q`.
  - `ringkasanDaftar(total, f)`: tanpa tanggal → `` `${total} tamu tercatat` ``; bertanggal → `` `${total} tamu pada ${teksPeriode(...)}` ``; keduanya + `` ` dengan kata kunci "${q}"` `` bila ada q.
  - `nomorUrut(total: number, halaman: number /* 0-based */, batas: number, indeks: number): number` = `total - halaman * batas - indeks`.
  - `perluResetFilter(f: FilterBukuTamu, hariIni: string): boolean` = `q !== ''` atau rentang terisi yang tidak memuat `hariIni`.
  - Dihapus: `MAKS_HARI_RENTANG`, `jumlahHari`, `teksKeluar`, `petugasPilihan`, `perluResetKeHariIni`.

- [ ] **Step 1: Tulis test**: `paramFilter({ dari: '', sampai: '', q: '' }).toString() === ''`; `paramFilter({ dari: '2026-12-01', sampai: '2026-12-03', q: ' x ' }).toString() === 'dari=2026-12-01&sampai=2026-12-03&q=x'`; nama cadangan `buku-tamu-semua.csv`; `catatTamu` membawa `tujuan`. `ringkasanDaftar(3, { dari: '', sampai: '', q: '' }) === '3 tamu tercatat'`; dengan `q: 'Maju'` → `'3 tamu tercatat dengan kata kunci "Maju"'`; `nomorUrut(120, 0, 50, 0) === 120`, `nomorUrut(120, 1, 50, 0) === 70`, `nomorUrut(120, 2, 50, 19) === 1`; `galatRentang('', '')` undefined, `galatRentang('2026-12-01', '')` = `'Pilih tanggal awal dan akhir.'`, `galatRentang('2020-01-01', '2026-12-03')` undefined; `perluResetFilter` true untuk q terisi dan rentang kemarin, false untuk `{ '', '', '' }` dan rentang yang memuat hari ini. Hapus test fungsi yang dihapus.
- [ ] **Step 2: Jalankan kedua berkas** → FAIL.
- [ ] **Step 3: Implementasi** sesuai Interfaces.
- [ ] **Step 4: Jalankan lagi** → PASS. (`typecheck` boleh merah sampai Task 6; jangan perbaiki pemakai di task ini.)
- [ ] **Step 5: Commit** `refactor(buku-tamu): filter tanpa tanggal, nomor urut, hapus catat keluar di lapisan data`.

---

### Task 5: Formulir catat tamu

**Files:**
- Modify: `src/components/admin/bukutamu/TamuForm.tsx`, `src/components/admin/bukutamu/TamuForm.test.tsx`

**Interfaces:**
- Consumes: `SARAN_BERTEMU`, `periksaBertemu`, `periksaKeperluan` (Task 2).
- Produces: `TamuForm({ onSubmit }: { onSubmit: (data: TamuInput) => Promise<void> })`; `TamuInput = { nama; instansi; no_hp; bertemu; tujuan: string }`. Prop `petugas`, tipe `PilihanPetugas`, `<select id="tamuPetugas">`, dan pilihan "Lainnya" dihapus.

- [ ] **Step 1: Tulis test**: urutan label `Nama tamu`, `Instansi / asal`, `Nomor HP`, `Bertemu siapa`, `Tujuan/Keperluan`, semuanya `aria-required`; isian "Bertemu siapa" punya atribut `list` yang menunjuk `<datalist>` dengan `option` bernilai persis `SARAN_BERTEMU`; tidak ada `combobox`/`select`. Kirim kosong → galat `Tujuan/Keperluan` = pesan `periksaKeperluan` dan `onSubmit` tidak dipanggil. Kirim lengkap → `onSubmit` dipanggil dengan `{ nama: 'Budi Santoso', instansi: 'CV Maju', no_hp: '081234567890', bertemu: 'Perizinan - Pak Budi', tujuan: 'Konsultasi izin' }` (`toEqual`, nilai HP mengikuti bentuk kanonik yang dipakai test lama).
- [ ] **Step 2: Jalankan** `TamuForm.test.tsx` → FAIL.
- [ ] **Step 3: Implementasi**: `tujuan` masuk `Kunci`/`URUTAN`/`LABEL`; datalist `id="tamuBertemu-saran"` (pola datalist Asal di `components/fo/WalkinPanel.tsx`).
- [ ] **Step 4: Jalankan lagi** → PASS.
- [ ] **Step 5: Commit** `feat(buku-tamu): formulir bertemu siapa dengan saran dan tujuan/keperluan wajib`.

---

### Task 6: Panel Buku Tamu seperti buku, dengan mode lihat

**Files:**
- Modify: `src/app/admin/fo/registrasi/_bagian/PanelBukuTamu.tsx`, `TabelBukuTamu.tsx`, `FilterBukuTamu.tsx`, `src/app/admin/fo/registrasi/_hook/useBukuTamu.ts`
- Test: `src/app/admin/fo/registrasi/_bagian/PanelBukuTamu.test.tsx`

**Interfaces:**
- Consumes: Task 4 (`FilterBukuTamu`, `adaFilter`, `nomorUrut`, `ringkasanDaftar`, `perluResetFilter`, `galatRentang`), Task 5 (`TamuForm`).
- Produces:
  - `PanelBukuTamu({ modus = 'kelola' }: { modus?: 'kelola' | 'lihat' })` — `lihat` = tanpa formulir dan tanpa tombol unduh.
  - `useBukuTamu()` mulai dengan `dari = sampai = ''`; mengembalikan juga `semua()` (kosongkan tanggal dan pencarian, halaman 0); `catatKeluar`/`sedangKeluar` dihapus; sesudah `catat`, bila `perluResetFilter` → `semua()`.
  - `TabelBukuTamuProps { items: TamuBuku[]; memuat: boolean; adaFilter: boolean; nomorAwal: number }`; No. baris = `nomorAwal - indeks`, `nomorAwal = nomorUrut(total, page, batas, 0)`.
  - `FilterBukuTamuProps` menambah `onSemua: () => void`; tombol `Tampilkan semua` nonaktif bila tidak ada filter; placeholder `Nama, asal, yang ditemui, atau keperluan`.
  - Kolom tabel: `No.`, `Waktu masuk` (tanggal + jam WIB), `Nama` (+HP), `Asal`, `Tujuan/Keperluan`, `Bertemu siapa`, `Dicatat oleh`.
  - Teks catatan peran — kelola: `Admin dan Front Office mencatat tamu kantor di sini; ini terpisah dari antrean layanan. Semua staf dapat melihat buku tamu ini.`; lihat: `Buku tamu kantor yang dicatat Front Office dan Admin. Anda dapat melihat dan mencari, tidak mencatat.`
  - Keadaan kosong: tanpa filter `Belum ada tamu tercatat.`; dengan filter `Tidak ada tamu yang cocok dengan filter ini.`

- [ ] **Step 1: Tulis ulang test** (hapus mock `@/lib/data/referensi`, test pilihan petugas, dan blok `catat keluar`):
  - Bawaan: URL daftar tanpa `dari`/`sampai`; ringkasan `1 tamu tercatat`.
  - Header kolom persis daftar di atas; tidak ada tombol `Catat keluar` dan tidak ada header `Keluar`.
  - Total 120 lalu pindah ke halaman 2 → sel No. baris pertama `70`.
  - Tamu lama `tujuan: null`, `menemui_petugas_id: 'pa'`, `bertemu: 'Rina'` → sel keperluan `—`, sel bertemu `Rina`.
  - `Hari ini` → URL `dari=sampai=todayWIB()`; lalu `Tampilkan semua` → URL tanpa `dari` dan tanpa `q`.
  - Catat tamu: isi kelima isian (`Bertemu siapa` = `Perizinan - Pak Budi`, `Tujuan/Keperluan` = `Konsultasi izin`) → badan POST `toEqual` objek Task 5; daftar dimuat ulang.
  - `modus="lihat"`: tidak ada form `Catat tamu`, tidak ada tombol unduh, daftar tampil.
  - Test unduh yang ada disesuaikan: ekspor bawaan tanpa `dari`.
- [ ] **Step 2: Jalankan** `PanelBukuTamu.test.tsx` → FAIL.
- [ ] **Step 3: Implementasi** sesuai Interfaces (hapus `useReferensi`/`muatPetugasRingkas` dari panel).
- [ ] **Step 4: Jalankan** `PanelBukuTamu.test.tsx`, `src/components/fo/RegistrasiPengunjung.test.tsx`, lalu `npm run typecheck` → PASS / 0 error.
- [ ] **Step 5: Commit** `feat(buku-tamu): daftar bernomor seperti buku, filter semua/hari ini, mode lihat`.

---

### Task 7: Halaman Petugas dan menu

**Files:**
- Create: `src/app/petugas/buku-tamu/page.tsx`
- Modify: `src/lib/admin-nav.ts:112`, `src/lib/admin-nav.test.ts`

**Interfaces:**
- Consumes: `PanelBukuTamu` (Task 6).
- Produces: entri nav `{ label: 'Buku Tamu', href: '/admin/buku-tamu', hrefPetugas: '/petugas/buku-tamu', iconKey: 'bukuTamu', roles: ['admin', 'petugas', 'front_office'], group: 'antrean' }`. Halaman petugas hanya merakit: `PageHeader` (judul `Buku Tamu`, deskripsi `Daftar tamu kantor yang dicatat Front Office. Saring menurut tanggal atau cari nama, asal, yang ditemui, dan keperluan.`) + `<PanelBukuTamu modus="lihat" />` (bungkus isi mengikuti halaman `/petugas/*` lain dan `IsiHalaman`). Baca guide Next.js terkait halaman di `node_modules/next/dist/docs/` sebelum menulis.

- [ ] **Step 1: Tulis test** di `admin-nav.test.ts`: `ROLES_SEBELUM['/admin/buku-tamu']` jadi `[A, P, F]`; `canAccessAdminPath('petugas', '/admin/buku-tamu')` true; `PETUGAS_NAV.some(e => e.href === '/petugas/buku-tamu')` true; `canAccessAdminPath('petugas', '/admin/fo/registrasi')` tetap false. Bila `alihkanAreaPeran` diekspor dan diuji di berkas yang ada, tambahkan `alihkanAreaPeran('petugas', '/admin/buku-tamu') === '/petugas/buku-tamu'`.
- [ ] **Step 2: Jalankan** `src/lib/admin-nav.test.ts` dan `src/app/petugas/rute.test.ts` → FAIL.
- [ ] **Step 3: Implementasi** entri nav dan halaman.
- [ ] **Step 4: Jalankan lagi** → PASS.
- [ ] **Step 5: Commit** `feat(buku-tamu): menu dan halaman Buku Tamu untuk Petugas Layanan (lihat saja)`.

---

### Task 8: Dokumen dan gerbang penuh

**Files:**
- Modify: `docs/STATUS.md` (bagian "Tambahan 2026-12-03: Buku Tamu seperti buku", 3–5 baris, sebut migrasi `202612030001` BELUM DITERAPKAN), `docs/fase/peta-kode-rinci.md` (baris Buku Tamu: rute petugas, tanpa catat keluar), `src/test/anggaran-kode.json` bila angka turun.

- [ ] **Step 1:** Perbarui dokumen.
- [ ] **Step 2:** `npm run verify:baseline` → lint 0 warning, typecheck 0 error, semua test PASS, build sukses. Bila `anggaran-kode` turun, perbarui JSON lalu ulangi.
- [ ] **Step 3:** `git diff main --stat` dibaca; pastikan tidak ada `.env*`, secret, atau baris atribusi.
- [ ] **Step 4: Commit** `docs(buku-tamu): status dan peta kode Buku Tamu seperti buku`.

Setelah rencana selesai (di luar task): penerapan migrasi `202612030001` ke produksi hanya oleh PM setelah pemilik menyetujui host tujuan dan daftar migrasi. Sebelum itu, Petugas yang membuka menu Buku Tamu mendapat daftar kosong (RLS), bukan galat.
