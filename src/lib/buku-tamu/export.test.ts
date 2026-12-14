// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
vi.mock('@/lib/akun/server', () => ({ json: vi.fn(), requireStaf: vi.fn(), getServiceClient: vi.fn() }));
import { berkasTamu } from './export';
import type { BarisTamu } from './server';

const baris = (id: string): BarisTamu => ({
  id, nama: `Tamu ${id}`, asal: 'CV Maju', no_hp: '081234567890', menemui_siapa: 'Perizinan', keperluan: 'Konsultasi',
  waktu_masuk: '2026-12-01T02:00:00Z', waktu_keluar: null, menemui_petugas_id: null, dicatat_oleh: null,
});

describe('berkasTamu: nomor urut', () => {
  it('tanpa total: tamu terlama = 1, sama dengan jumlah baris', async () => {
    const csv = String(await berkasTamu([baris('b'), baris('a')], 'csv', 'admin', false)).split('\r\n');
    expect(csv[1].startsWith('2,')).toBe(true);
    expect(csv[2].startsWith('1,')).toBe(true);
  });
  it('ekspor terpotong memakai total semua tamu, sama dengan nomor di layar', async () => {
    const csv = String(await berkasTamu([baris('b'), baris('a')], 'csv', 'admin', true, 60_000)).split('\r\n');
    expect(csv[1].startsWith('60000,')).toBe(true);
    expect(csv[2].startsWith('59999,')).toBe(true);
  });
});
