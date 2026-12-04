'use client';

// State, efek, dan aksi Buku Tamu: daftar ber-filter (tanggal opsional + pencarian), halaman, catat tamu.
// Bawaan tanpa tanggal = semua tamu (seperti buku). Tanpa JSX. Jawaban basi dibuang lewat nomor permintaan.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useToast } from '@/components/Toast';
import {
  catatTamu,
  LIMIT_BUKU_TAMU,
  muatBukuTamu,
  type FilterBukuTamu,
  type MasukanTamu,
  type TamuBuku,
} from '@/lib/data/buku-tamu';
import { todayWIB } from '@/lib/time';
import { galatRentang, perluResetFilter } from '../_logika/bukuTamu';

const JEDA_CARI_MS = 300;

export function useBukuTamu() {
  const { toast } = useToast();
  const [items, setItems] = useState<TamuBuku[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [dari, setDari] = useState('');
  const [sampai, setSampai] = useState('');
  const [cari, setCari] = useState('');
  const [q, setQ] = useState('');
  const [memuat, setMemuat] = useState(true);
  const [galatMuat, setGalatMuat] = useState('');
  const permintaan = useRef(0);

  const galatTanggal = galatRentang(dari, sampai);
  const filter: FilterBukuTamu = { dari, sampai, q };

  const muat = useCallback(async (p: number, f: FilterBukuTamu) => {
    const no = ++permintaan.current;
    setMemuat(true);
    const hasil = await muatBukuTamu(f, p + 1);
    if (no !== permintaan.current) return; // jawaban basi dibuang
    if (hasil.error !== null) setGalatMuat(hasil.error);
    else {
      setItems(hasil.data.items);
      setTotal(hasil.data.total);
      setGalatMuat('');
    }
    setMemuat(false);
  }, []);

  useEffect(() => {
    if (galatRentang(dari, sampai)) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void muat(page, { dari, sampai, q });
  }, [muat, page, dari, sampai, q]);

  // Pencarian ditunda sebentar supaya tidak memuat ulang di tiap ketukan.
  useEffect(() => {
    const t = setTimeout(() => {
      setQ((lama) => {
        const baru = cari.trim();
        if (baru !== lama) setPage(0);
        return baru;
      });
    }, JEDA_CARI_MS);
    return () => clearTimeout(t);
  }, [cari]);

  const ubahRentang = useCallback((r: { dari: string; sampai: string }) => {
    setDari(r.dari);
    setSampai(r.sampai);
    setPage(0);
  }, []);

  const aturFilter = useCallback((d: string, s: string) => {
    setDari(d);
    setSampai(s);
    setCari('');
    setQ('');
    setPage(0);
  }, []);
  const hariIni = useCallback(() => aturFilter(todayWIB(), todayWIB()), [aturFilter]);
  const semua = useCallback(() => aturFilter('', ''), [aturFilter]);

  /** Melempar Error(pesan) bila gagal agar formulir menampilkannya di tempat. */
  const catat = useCallback(async (masukan: MasukanTamu) => {
    const hasil = await catatTamu(masukan);
    if (hasil.error !== null) throw new Error(hasil.error);
    toast('Tamu dicatat.', 'success');
    // Tamu baru bertanggal hari ini: pastikan terlihat di daftar.
    if (perluResetFilter({ dari, sampai, q }, todayWIB())) { semua(); return; }
    if (page === 0) await muat(0, { dari, sampai, q });
    else setPage(0);
  }, [toast, dari, sampai, q, page, semua, muat]);

  return {
    items, total, page, setPage, dari, sampai, cari, setCari, q, memuat, galatMuat, galatTanggal,
    filter, ubahRentang, hariIni, semua, catat,
    muatUlang: () => void muat(page, { dari, sampai, q }),
    batas: LIMIT_BUKU_TAMU,
  };
}
