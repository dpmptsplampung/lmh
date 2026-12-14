// Buku Tamu Petugas Layanan: lihat dan cari saja (mencatat dan mengunduh tetap Admin + Front Office).
import PageHeader from '@/components/layout/PageHeader';
import IsiHalaman from '@/components/layout/IsiHalaman';
import PanelBukuTamu from '@/app/admin/fo/registrasi/_bagian/PanelBukuTamu';
const DESKRIPSI = 'Daftar tamu kantor yang dicatat Front Office. Saring menurut tanggal atau cari nama, asal, yang ditemui, dan keperluan.';

export default function PetugasBukuTamuPage() {
  return (
    <>
      <PageHeader title="Buku Tamu" description={DESKRIPSI} />
      <IsiHalaman><PanelBukuTamu modus="lihat" /></IsiHalaman>
    </>
  );
}
