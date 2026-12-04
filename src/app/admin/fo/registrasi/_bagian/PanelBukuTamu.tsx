'use client';

// Buku Tamu kantor: tab di Registrasi Pengunjung (Admin + FO: catat, lihat, unduh) dan halaman Petugas Layanan
// (`modus="lihat"`: lihat dan cari saja). Daftar seperti buku: semua tamu bernomor, terbaru di atas.
// Hanya merakit hook dan bagian; tanpa query langsung.
import CatatanKeadaan from '@/components/ui/CatatanKeadaan';
import Galat from '@/components/ui/Galat';
import Kartu from '@/components/ui/Kartu';
import RoleNote from '@/components/admin/RoleNote';
import TamuForm from '@/components/admin/bukutamu/TamuForm';
import Pagination from '@/components/Pagination';
import { adaFilter, nomorUrut, ringkasanDaftar } from '../_logika/bukuTamu';
import { useBukuTamu } from '../_hook/useBukuTamu';
import { useUnduhBukuTamu } from '../_hook/useUnduhBukuTamu';
import FilterBukuTamu from './FilterBukuTamu';
import TabelBukuTamu from './TabelBukuTamu';
import UnduhBukuTamu, { CatatanUnduh } from './UnduhBukuTamu';
import styles from './bukuTamu.module.css';

export default function PanelBukuTamu({ modus = 'kelola' }: { modus?: 'kelola' | 'lihat' }) {
  const b = useBukuTamu();
  const unduh = useUnduhBukuTamu(b.filter);
  const kelola = modus === 'kelola';
  const tampilDaftar = !b.galatTanggal && !b.galatMuat;

  return (
    <div className={styles.isi}>
      <RoleNote>
        {kelola
          ? 'Admin dan Front Office mencatat tamu kantor di sini; ini terpisah dari antrean layanan. Semua staf dapat melihat buku tamu ini.'
          : 'Buku tamu kantor yang dicatat Front Office dan Admin. Anda dapat melihat dan mencari, tidak mencatat.'}
      </RoleNote>
      {kelola && <Kartu as="div"><TamuForm onSubmit={b.catat} /></Kartu>}
      <Kartu judul="Daftar tamu" className={styles.daftar}>
        <FilterBukuTamu
          dari={b.dari}
          sampai={b.sampai}
          cari={b.cari}
          q={b.q}
          onRentang={b.ubahRentang}
          onCari={b.setCari}
          onHariIni={b.hariIni}
          onSemua={b.semua}
        />
        {b.galatTanggal && <p className="form-error" role="alert">{b.galatTanggal}</p>}
        <div className={styles.bilahAtas}>
          {tampilDaftar && !b.memuat ? (
            <p className={styles.ringkas} role="status">{ringkasanDaftar(b.total, b.filter)}</p>
          ) : <span />}
          {kelola && <UnduhBukuTamu sedang={unduh.sedang} nonaktif={!!b.galatTanggal} onUnduh={unduh.unduh} />}
        </div>
        {kelola && <CatatanUnduh galat={unduh.galat} peringatan={unduh.peringatan} />}
        {b.galatTanggal ? (
          <CatatanKeadaan jenis="info">Ubah tanggal untuk menampilkan daftar tamu.</CatatanKeadaan>
        ) : b.galatMuat && !b.memuat ? (
          <Galat pesan={b.galatMuat} onRetry={b.muatUlang} />
        ) : (
          <TabelBukuTamu
            items={b.items}
            memuat={b.memuat}
            adaFilter={adaFilter(b.filter)}
            nomorAwal={nomorUrut(b.total, b.page, b.batas, 0)}
          />
        )}
        {tampilDaftar && !b.memuat && b.items.length > 0 && (
          <Pagination page={b.page} pageSize={b.batas} total={b.total} onPageChange={b.setPage} />
        )}
      </Kartu>
    </div>
  );
}
