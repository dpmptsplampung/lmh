// Aturan isian Buku Tamu yang dipakai BERSAMA formulir klien dan API (pesan galat identik). Murni: tanpa I/O.

/** Saran isian "Bertemu siapa" (keputusan pemilik 2026-12-03). Hanya saran: petugas FO boleh mengetik apa saja. */
export const SARAN_BERTEMU: readonly string[] = [
  'Kepala Dinas',
  'Sekretaris Dinas',
  'Kasubbag Umum Kepegawaian',
  'Penanaman Modal',
  'Perizinan',
];

export function periksaBertemu(raw: string): string | undefined {
  return raw.trim().length < 2 ? 'Tulis siapa yang ingin ditemui (minimal 2 karakter).' : undefined;
}

export function periksaKeperluan(raw: string): string | undefined {
  return raw.trim().length < 2 ? 'Tulis tujuan/keperluan tamu (minimal 2 karakter).' : undefined;
}
