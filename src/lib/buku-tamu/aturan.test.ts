import { describe, expect, it } from 'vitest';
import { periksaBertemu, periksaKeperluan, SARAN_BERTEMU } from './aturan';

describe('aturan isian Buku Tamu', () => {
  it('saran "Bertemu siapa" persis sesuai keputusan pemilik, berurutan', () => {
    expect(SARAN_BERTEMU).toEqual(['Kepala Dinas', 'Sekretaris Dinas', 'Kasubbag Umum Kepegawaian', 'Penanaman Modal', 'Perizinan']);
  });

  it('periksaBertemu: kurang dari 2 karakter (setelah dipangkas) ditolak; teks bebas diterima', () => {
    expect(periksaBertemu(' a ')).toBe('Tulis siapa yang ingin ditemui (minimal 2 karakter).');
    expect(periksaBertemu('')).toBe('Tulis siapa yang ingin ditemui (minimal 2 karakter).');
    expect(periksaBertemu('Perizinan - Pak Budi')).toBeUndefined();
  });

  it('periksaKeperluan: wajib, minimal 2 karakter', () => {
    expect(periksaKeperluan('')).toBe('Tulis tujuan/keperluan tamu (minimal 2 karakter).');
    expect(periksaKeperluan('  x  ')).toBe('Tulis tujuan/keperluan tamu (minimal 2 karakter).');
    expect(periksaKeperluan('Konsultasi')).toBeUndefined();
  });
});
