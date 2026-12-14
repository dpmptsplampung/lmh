import { describe, expect, it } from 'vitest';
import * as logika from './bukuTamu';
import { adaFilter, galatRentang, hpTampil, nomorUrut, perluResetFilter, pesanTerpotong, ringkasanDaftar } from './bukuTamu';

const SEMUA = { dari: '', sampai: '', q: '' };

describe('rentang', () => {
  it('galatRentang: tanpa tanggal = semua (valid); satu ujung kosong; terbalik; tanpa batas lama hari', () => {
    expect(galatRentang('', '')).toBeUndefined();
    expect(galatRentang('2026-12-01', '')).toBe('Pilih tanggal awal dan akhir.');
    expect(galatRentang('', '2026-10-08')).toBe('Pilih tanggal awal dan akhir.');
    expect(galatRentang('2026-10-09', '2026-10-08')).toMatch(/tidak boleh sebelum/);
    expect(galatRentang('2020-01-01', '2026-12-03')).toBeUndefined();
    expect(galatRentang('2026-10-08', '2026-10-08')).toBeUndefined();
  });

  it('adaFilter: tanggal atau kata kunci', () => {
    expect(adaFilter(SEMUA)).toBe(false);
    expect(adaFilter({ ...SEMUA, q: 'x' })).toBe(true);
    expect(adaFilter({ dari: '2026-12-01', sampai: '2026-12-01', q: '' })).toBe(true);
  });
});

describe('nomorUrut', () => {
  it('tamu terlama = 1; baris teratas halaman = total - halaman * batas', () => {
    expect(nomorUrut(120, 0, 50, 0)).toBe(120);
    expect(nomorUrut(120, 1, 50, 0)).toBe(70);
    expect(nomorUrut(120, 2, 50, 19)).toBe(1);
  });
});

describe('tampilan', () => {
  it('hpTampil: E.164 -> 0812-3456-7890; kosong -> tanda strip', () => {
    expect(hpTampil('+6281234567890')).toBe('0812-3456-7890');
    expect(hpTampil(null)).toBe('—');
  });

  it('ringkasanDaftar tanpa tanggal: jumlah tercatat, dengan kata kunci bila ada', () => {
    expect(ringkasanDaftar(3, SEMUA)).toBe('3 tamu tercatat');
    expect(ringkasanDaftar(3, { ...SEMUA, q: 'Maju' })).toBe('3 tamu tercatat dengan kata kunci "Maju"');
  });

  it('ringkasanDaftar menyebut periode dan kata kunci', () => {
    expect(ringkasanDaftar(3, { dari: '2026-10-08', sampai: '2026-10-08', q: '' })).toBe('3 tamu pada 8 Oktober 2026');
    expect(ringkasanDaftar(1, { dari: '2026-10-01', sampai: '2026-10-08', q: 'Dinas' })).toBe(
      '1 tamu pada 1 Oktober 2026 sampai 8 Oktober 2026 dengan kata kunci "Dinas"',
    );
  });

  it('pesanTerpotong menyebut batas baris', () => {
    expect(pesanTerpotong()).toMatch(/50\.000 baris/);
  });
});

describe('perluResetFilter', () => {
  const f = (dari: string, sampai: string, q = '') => ({ dari, sampai, q });
  it('tamu baru tidak terlihat bila ada pencarian atau rentang tidak memuat hari ini', () => {
    expect(perluResetFilter(SEMUA, '2026-10-08')).toBe(false);
    expect(perluResetFilter(f('2026-10-08', '2026-10-08'), '2026-10-08')).toBe(false);
    expect(perluResetFilter(f('2026-10-01', '2026-10-31'), '2026-10-08')).toBe(false);
    expect(perluResetFilter(f('2026-10-01', '2026-10-07'), '2026-10-08')).toBe(true);
    expect(perluResetFilter(f('2026-10-09', '2026-10-10'), '2026-10-08')).toBe(true);
    expect(perluResetFilter(f('', '', 'x'), '2026-10-08')).toBe(true);
  });
});

describe('fungsi lama dihapus', () => {
  it('tidak ada lagi catat keluar, pilihan petugas, dan batas hari', () => {
    for (const nama of ['teksKeluar', 'petugasPilihan', 'perluResetKeHariIni', 'jumlahHari', 'MAKS_HARI_RENTANG']) {
      expect(nama in logika, nama).toBe(false);
    }
  });
});
