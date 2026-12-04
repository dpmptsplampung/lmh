-- Buku Tamu dibaca semua staf (keputusan pemilik 2026-12-03): Admin, Front Office, dan Petugas Layanan boleh MELIHAT
-- seluruh buku tamu kantor (termasuk nomor HP). Menulis tetap Admin + Front Office (policy INSERT/UPDATE/DELETE dari
-- 202611160003 tidak disentuh). Prasyarat: 202611160003_buku_tamu_ekspor. Terapkan sebagai satu transaksi oleh runner.
DROP POLICY IF EXISTS buku_tamu_staff_select ON public.buku_tamu;
CREATE POLICY buku_tamu_staff_select ON public.buku_tamu FOR SELECT TO authenticated
  USING (public.sesi_valid() AND public.peran_saya() IN ('admin', 'front_office', 'petugas'));
