'use client';

import { BookOpen, Search } from 'lucide-react';
import StatusKosong from '@/components/ui/StatusKosong';
import Tabel, { type KolomTabel } from '@/components/ui/Tabel';
import type { TamuBuku } from '@/lib/data/buku-tamu';
import { hpTampil, jamWIB, tanggalMasuk } from '../_logika/bukuTamu';
import styles from './bukuTamu.module.css';

export interface TabelBukuTamuProps {
  items: TamuBuku[];
  memuat: boolean;
  /** Ada filter tanggal atau kata kunci: menentukan teks dan ikon keadaan kosong. */
  adaFilter: boolean;
  /** Nomor urut baris pertama (terbaru); baris berikutnya berkurang satu. */
  nomorAwal: number;
}

// Daftar tamu seperti buku: No., waktu masuk, nama (+HP), asal, tujuan/keperluan, bertemu siapa, pencatat.
export default function TabelBukuTamu({ items, memuat, adaFilter, nomorAwal }: TabelBukuTamuProps) {
  const kolom: KolomTabel<TamuBuku>[] = [
    { kunci: 'no', judul: 'No.', render: (_t, i) => nomorAwal - i },
    {
      kunci: 'masuk',
      judul: 'Waktu masuk',
      render: (t) => (
        <span className={styles.waktu}>
          {tanggalMasuk(t)}
          <span className={styles.sub}>{jamWIB(t.waktu_masuk)}</span>
        </span>
      ),
    },
    {
      kunci: 'nama',
      judul: 'Nama',
      judulBaris: true,
      render: (t) => (
        <>
          {t.nama}
          <span className={styles.sub}>{hpTampil(t.no_hp)}</span>
        </>
      ),
    },
    { kunci: 'asal', judul: 'Asal', render: (t) => t.instansi ?? '—' },
    {
      kunci: 'keperluan',
      judul: 'Tujuan/Keperluan',
      render: (t) => <span className={styles.keperluan} title={t.tujuan ?? undefined}>{t.tujuan || '—'}</span>,
    },
    { kunci: 'menemui', judul: 'Bertemu siapa', render: (t) => t.bertemu || '—' },
    { kunci: 'pencatat', judul: 'Dicatat oleh', render: (t) => t.dicatat_nama ?? '—' },
  ];

  return (
    <Tabel
      kolom={kolom}
      baris={items}
      kunciBaris={(t) => t.id}
      caption="Daftar tamu kantor"
      memuat={memuat}
      kosong={
        <StatusKosong
          ikon={adaFilter ? Search : BookOpen}
          judul={adaFilter ? 'Tidak ada tamu yang cocok dengan filter ini.' : 'Belum ada tamu tercatat.'}
        />
      }
    />
  );
}
