# Buku Tamu seperti buku — rancangan singkat

Tanggal: 2026-12-03. Status: disetujui pemilik.

## Maksud

Buku Tamu kantor harus terasa seperti buku tamu fisik: semua tamu tercatat dan langsung terlihat, bisa disaring, dan bisa dibaca seluruh staf. Pencatatan keluar tidak diperlukan. "Bertemu siapa" berisi orang/jabatan di dinas, bukan daftar akun petugas LMH.

## Keputusan pemilik

- Catat keluar dihapus dari layar dan ekspor. Kolom `waktu_keluar` di DB dan RPC `buku_tamu_catat_keluar` dibiarkan (data lama), hanya tidak dipakai UI.
- Daftar dibuka tanpa filter tanggal: semua tamu, terbaru di atas, ada kolom **No.**, 50 per halaman dengan tombol halaman.
- Filter: rentang tanggal (opsional) + kata kunci.
- Semua staf melihat: Admin, Front Office, dan Petugas Layanan; nomor HP utuh untuk semua.
- "Bertemu siapa" = isian teks wajib, diketik manual, dengan saran: Kepala Dinas, Sekretaris Dinas, Kasubbag Umum Kepegawaian, Penanaman Modal, Perizinan. Tanpa pilihan petugas LMH, tanpa kolom DB baru.
- Label "Tujuan" → **"Tujuan/Keperluan"**, wajib diisi.

## Pendekatan yang ditimbang

- A. Kolom jabatan baru (`menemui_jabatan`, 6 pilihan) + nama terpisah: filter tepat, tapi pilihan kaku.
- B. Teks gabungan "Perizinan — Budi" di `menemui_siapa`: filter rapuh.
- C. Daftar jabatan diatur Admin di tabel sendiri: paling luwes, kerja paling banyak.
- **Dipilih pemilik:** teks bebas dengan saran (bukan A/B/C). Alasan: pilihan berjenjang terlalu kaku untuk meja FO; saran cukup mempercepat ketik. Konsekuensi: tanpa kolom baru, filter "bertemu" lewat kata kunci.

## Rancangan

**Formulir** (`components/admin/bukutamu/TamuForm.tsx`, Admin + FO)
- Nama, Instansi/asal, Nomor HP: tetap.
- Bertemu siapa: `<input>` + `<datalist>` (pola sama dengan saran Asal di `components/fo/WalkinPanel.tsx`), minimal 2 karakter. Prop `petugas`/`menemui_petugas_id` dihapus dari formulir, hook, dan lapisan data.
- Tujuan/Keperluan: wajib (formulir + validasi API POST; batas 500 karakter tetap).

**Daftar** (tab Buku Tamu di `/admin/fo/registrasi` dan halaman baru petugas)
- Bawaan tanpa tanggal = semua tamu; urutan `waktu_masuk DESC, id DESC`.
- Kolom: No., Waktu masuk (tanggal + jam WIB), Nama (+HP), Asal, Tujuan/Keperluan, Bertemu siapa, Dicatat oleh.
- No. dihitung dari tamu terlama dalam hasil ber-filter = 1, sehingga baris teratas bernomor `total - offset`, dan nomor tidak bergeser saat tamu baru masuk (selama filter sama).
- Filter: rentang tanggal (kosong keduanya = semua; bila diisi, dari dan sampai berpasangan), kata kunci mencari nama, asal, yang ditemui, dan keperluan. Tombol pintasan "Hari ini" dan "Tampilkan semua".
- Batas rentang 366 hari dihapus (semua data memang boleh tampil). Paginasi 50 dan batas ekspor 50.000 baris tetap.

**Ekspor** (Admin + FO saja): mengikuti filter; tanpa filter = semua. Kolom "Waktu keluar" dihapus; tambah kolom No.

**Akses**
- Admin dan FO: catat, lihat, unduh (seperti sekarang).
- Petugas Layanan: lihat saja lewat menu baru "Buku Tamu" `/petugas/buku-tamu` (entri `admin-nav.ts` diberi `petugas` + `hrefPetugas`). GET API mengizinkan petugas; POST, PATCH, dan ekspor tetap Admin + FO.

**Database**: satu migrasi forward baru (+ test kontrak) yang memperluas policy `buku_tamu_staff_select` ke `petugas` (tetap `sesi_valid()`). Tanpa kolom baru, tanpa mengubah data lama. Penerapan ke produksi menunggu persetujuan pemilik setelah host dan nama migrasi ditampilkan.

## Bukan cakupan

- Edit/hapus entri lewat layar, notifikasi ke yang ditemui, isi mandiri oleh tamu, retensi data buku tamu.
- Mengubah atau menghapus data lama (`waktu_keluar`, `menemui_petugas_id`).

## Diserahkan ke pembuat

- Bentuk persis komponen halaman petugas (pakai ulang bagian `_bagian`/`_hook` tab Buku Tamu dalam mode baca-saja).
- Teks kosong/ringkasan daftar untuk mode "semua" dan "rentang".
- Cara menghitung No. di klien dari `total`, `page`, dan indeks baris.
