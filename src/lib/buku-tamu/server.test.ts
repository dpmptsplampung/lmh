// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
const mocks = vi.hoisted(() => ({ getServiceClient: vi.fn(), logServerEvent: vi.fn() }));
vi.mock('@/lib/akun/server', () => ({ json: vi.fn(), requireStaf: vi.fn(), getServiceClient: mocks.getServiceClient }));
vi.mock('@/lib/observability/logger', () => ({ logServerEvent: mocks.logServerEvent }));
import { lengkapiPencatat, semuaTamu, type BarisTamu } from './server';

function sumber(total: number, cap: number) {
  const ranges: number[][] = [];
  const client = { from: () => {
    let start = 0, end = 0;
    const b: unknown = new Proxy({}, { get(_t, k: string) {
      if (k === 'then') return (resolve: (v: unknown) => void) => resolve({
        data: Array.from({ length: Math.max(0, Math.min(total - start, cap, end - start + 1)) }, (_, i) => ({ id: String(start + i) })), error: null, count: total,
      });
      return (...args: unknown[]) => {
        if (k === 'range') { start = Number(args[0]); end = Number(args[1]); ranges.push([start, end]); }
        return b;
      };
    } });
    return b;
  } } as unknown as SupabaseClient;
  return { client, ranges };
}
describe('Buku Tamu ekspor seluruh halaman', () => {
  it('melewati cap server 500 tanpa baris hilang; tepat batas bukan truncated', async () => {
    const { client } = sumber(2300, 500);
    const hasil = await semuaTamu(client, {}, 2300);
    expect(hasil.rows.map(r => r.id)).toEqual(Array.from({ length: 2300 }, (_, i) => String(i)));
    expect(hasil.truncated).toBe(false);
    expect(hasil.total).toBe(2300);
  });
  it('lebih dari batas dipotong, diberi tanda, dan total dihitung dari semua tamu', async () => {
    const { client } = sumber(2301, 500);
    const hasil = await semuaTamu(client, {}, 2300);
    expect(hasil.rows).toHaveLength(2300);
    expect(hasil.truncated).toBe(true);
    expect(hasil.total).toBe(2301);
  });
});

const tamu = (id: string, dicatat_oleh: string | null, nama?: string): BarisTamu => ({
  id, nama: 'Tamu', asal: null, no_hp: null, menemui_siapa: 'Perizinan', keperluan: 'Konsultasi',
  waktu_masuk: '2026-12-01T02:00:00Z', waktu_keluar: null, menemui_petugas_id: null, dicatat_oleh,
  pencatat: nama ? { nama } : null,
});
function layanan(hasil: { data: unknown; error: unknown }) {
  const inFn = vi.fn().mockResolvedValue(hasil);
  mocks.getServiceClient.mockReturnValue({ from: () => ({ select: () => ({ in: inFn }) }) });
  return inFn;
}
describe('lengkapiPencatat', () => {
  beforeEach(() => vi.clearAllMocks());
  it('tidak memanggil service client bila semua nama pencatat sudah terbaca', async () => {
    const rows = [tamu('1', 'p1', 'FO Satu'), tamu('2', null)];
    expect(await lengkapiPencatat(rows)).toBe(rows);
    expect(mocks.getServiceClient).not.toHaveBeenCalled();
  });
  it('id pencatat yang sama diambil sekali, lalu nama dilengkapi', async () => {
    const inFn = layanan({ data: [{ id: 'p1', nama: 'FO Satu' }], error: null });
    const hasil = await lengkapiPencatat([tamu('1', 'p1'), tamu('2', 'p1'), tamu('3', 'p2', 'Admin')]);
    expect(inFn).toHaveBeenCalledWith('id', ['p1']);
    expect(hasil.map((r) => r.pencatat?.nama)).toEqual(['FO Satu', 'FO Satu', 'Admin']);
  });
  it('galat lookup dicatat ke log, baris dikembalikan apa adanya', async () => {
    layanan({ data: null, error: { message: 'gagal' } });
    const rows = [tamu('1', 'p1')];
    expect(await lengkapiPencatat(rows)).toBe(rows);
    expect(mocks.logServerEvent).toHaveBeenCalledWith('warn', expect.objectContaining({ operation: 'buku_tamu.pencatat.lookup_gagal' }));
  });
  it('service client tidak tersedia juga dicatat ke log', async () => {
    mocks.getServiceClient.mockReturnValue(null);
    const rows = [tamu('1', 'p1')];
    expect(await lengkapiPencatat(rows)).toBe(rows);
    expect(mocks.logServerEvent).toHaveBeenCalledWith('warn', expect.objectContaining({ operation: 'buku_tamu.pencatat.lookup_gagal' }));
  });
});
