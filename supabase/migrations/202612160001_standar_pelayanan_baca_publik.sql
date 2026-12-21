-- 202612160001_standar_pelayanan_baca_publik.sql
-- Halaman publik /standar-pelayanan gagal dimuat bagi pengunjung tanpa akun:
-- "42501 permission denied for function get_my_role".
--
-- standar_admin_write (FOR ALL, peran public) ikut dievaluasi saat anon membaca,
-- padahal anon tidak boleh menjalankan get_my_role(). Policy tulis admin cukup
-- berlaku untuk authenticated. Baca publik (standar_public_read) tidak diubah.
--
-- layanan_kontak punya pola yang sama, tetapi SENGAJA tidak disentuh: tabel itu
-- berisi email penerima notifikasi, jadi membukanya perlu keputusan tersendiri.

ALTER POLICY standar_admin_write ON public.standar_pelayanan TO authenticated;
