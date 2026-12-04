// Fungsi murni tab Buku Tamu (tanpa I/O, tanpa React): perapian tampilan, pemeriksaan rentang, dan teks.
import type { FilterBukuTamu, FormatUnduh, TamuBuku } from '@/lib/data/buku-tamu';
import { MAKS_BARIS_EKSPOR } from '@/lib/data/buku-tamu';
import { formatHpTampil, normalisasiHp } from '@/lib/fo/walkin';
import { formatTanggal, formatWaktu } from '@/lib/utils';

const TANGGAL_SINGKAT: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' };

/** Disimpan sebagai +62...; ditampilkan seperti di Front Office (0812-3456-7890). */
export const hpTampil = (hp: string | null): string => (hp ? formatHpTampil(normalisasiHp(hp)) : '—');

/** Pesan galat rentang bila tidak valid; undefined bila boleh dimuat. Tanpa tanggal = semua tamu (valid). */
export function galatRentang(dari: string, sampai: string): string | undefined {
  if (!dari && !sampai) return undefined;
  if (!dari || !sampai) return 'Pilih tanggal awal dan akhir.';
  if (dari > sampai) return 'Tanggal akhir tidak boleh sebelum tanggal awal.';
  return undefined;
}

/** Ada filter tanggal atau kata kunci (menentukan teks kosong dan tombol "Tampilkan semua"). */
export const adaFilter = (f: FilterBukuTamu): boolean => !!(f.dari || f.sampai || f.q);

/** Nomor urut seperti buku: tamu terlama dalam hasil = 1, jadi baris teratas (terbaru) bernomor terbesar. */
export const nomorUrut = (total: number, halaman: number, batas: number, indeks: number): number =>
  total - halaman * batas - indeks;

export const teksPeriode = (dari: string, sampai: string): string =>
  dari === sampai ? formatTanggal(dari) : `${formatTanggal(dari)} sampai ${formatTanggal(sampai)}`;

export function ringkasanDaftar(total: number, f: FilterBukuTamu): string {
  const periode = f.dari && f.sampai ? `pada ${teksPeriode(f.dari, f.sampai)}` : 'tercatat';
  return `${total} tamu ${periode}${f.q ? ` dengan kata kunci "${f.q}"` : ''}`;
}

export const tanggalMasuk = (t: TamuBuku): string => formatTanggal(t.waktu_masuk, TANGGAL_SINGKAT);
export const jamWIB = (iso: string): string => `${formatWaktu(iso)} WIB`;

/** Setelah mencatat tamu baru (waktu masuk = sekarang): filter harus memperlihatkannya, kalau tidak direset ke semua. */
export const perluResetFilter = (f: FilterBukuTamu, hariIni: string): boolean =>
  f.q !== '' || (!!f.dari && !!f.sampai && (f.dari > hariIni || f.sampai < hariIni));

export const labelFormat = (f: FormatUnduh): string => (f === 'xlsx' ? 'Excel (XLSX)' : 'CSV');

export const pesanTerpotong = (): string =>
  `Data terpotong ke ${new Intl.NumberFormat('id-ID').format(MAKS_BARIS_EKSPOR)} baris. Persempit rentang tanggal atau pencarian lalu unduh lagi.`;

export const pesanBerhasilUnduh = (f: FormatUnduh): string => `Berkas ${f === 'xlsx' ? 'Excel' : 'CSV'} berhasil diunduh`;
