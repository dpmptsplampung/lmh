import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { getServiceClient, json, requireStaf } from '@/lib/akun/server';
import { logServerEvent } from '@/lib/observability/logger';
import { fetchAllPages } from '@/lib/rekap/exportAll';

export const KOLOM_TAMU = 'id, nama, asal, no_hp, menemui_siapa, keperluan, waktu_masuk, waktu_keluar, menemui_petugas_id, dicatat_oleh, pencatat:petugas!dicatat_oleh(nama), ditemui:petugas!menemui_petugas_id(nama)';
export type BarisTamu = {
  id: string; nama: string; asal: string | null; no_hp: string | null; menemui_siapa: string;
  keperluan: string | null; waktu_masuk: string; waktu_keluar: string | null; menemui_petugas_id: string | null;
  dicatat_oleh: string | null; pencatat?: { nama: string | null } | null; ditemui?: { nama: string | null } | null;
};
export const petaTamu = (r: BarisTamu) => ({
  id: r.id, nama: r.nama, instansi: r.asal, no_hp: r.no_hp, bertemu: r.ditemui?.nama ?? r.menemui_siapa,
  tujuan: r.keperluan, waktu_masuk: r.waktu_masuk, waktu_keluar: r.waktu_keluar,
  menemui_petugas_id: r.menemui_petugas_id, dicatat_oleh: r.dicatat_oleh, dicatat_nama: r.pencatat?.nama ?? null,
});
const rentang = {
  dari: z.iso.date().optional(), sampai: z.iso.date().optional(), q: z.string().trim().max(100).optional(),
};
// Tanggal opsional: kosong keduanya = semua tamu (buku tamu tampil seperti buku); bila diisi harus berpasangan.
const validRentang = (v: { dari?: string; sampai?: string }) =>
  !v.dari && !v.sampai ? true : !!v.dari && !!v.sampai && v.sampai >= v.dari;
const PESAN_RENTANG = 'Rentang tanggal tidak valid: isi tanggal awal dan akhir, akhir tidak sebelum awal';
export const queryTamu = z.object({ ...rentang,
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
}).strict().refine(validRentang, { message: PESAN_RENTANG, path: ['sampai'] });
export const queryEksporTamu = z.object({ ...rentang, format: z.enum(['xlsx', 'csv']).default('xlsx') })
  .strict().refine(validRentang, { message: PESAN_RENTANG, path: ['sampai'] });
export type FilterTamu = { dari?: string; sampai?: string; q?: string };
/** Rentang tanggal filter, atau null bila tanpa tanggal (semua tamu). */
export function tanggalTamu(q: FilterTamu): { dari: string; sampai: string } | null {
  return q.dari && q.sampai ? { dari: q.dari, sampai: q.sampai } : null;
}

async function guardPeran(peran: readonly string[]) {
  const g = await requireStaf();
  if ('res' in g) return g;
  if (!peran.includes(g.me.role)) return { res: json({ error: 'Forbidden' }, 403) };
  return g;
}

/** Mencatat dan mengunduh buku tamu: Admin dan Front Office. */
export const guardTamu = () => guardPeran(['admin', 'front_office']);

/** Membaca buku tamu: semua staf (Admin, Front Office, Petugas Layanan; keputusan pemilik 2026-12-03). */
export const guardBacaTamu = () => guardPeran(['admin', 'front_office', 'petugas']);

/** RLS klien pengguna menegakkan siapa yang boleh membaca; tanggal dan urutan identik pada daftar dan ekspor. */
export function kueriTamu(supabase: SupabaseClient, q: FilterTamu, hitung = false) {
  const r = tanggalTamu(q);
  let qb = supabase.from('buku_tamu').select(KOLOM_TAMU, hitung ? { count: 'exact' } : undefined);
  if (r) qb = qb.gte('waktu_masuk', `${r.dari}T00:00:00+07:00`).lte('waktu_masuk', `${r.sampai}T23:59:59.999999+07:00`);
  qb = qb.order('waktu_masuk', { ascending: false }).order('id', { ascending: false });
  if (q.q) {
    // Karakter khusus PostgREST/LIKE diganti `_` (wildcard satu huruf): tidak bisa menyisipkan filter, dan "PT. Maju"
    // tetap cocok dengan teks tersimpan "PT. Maju".
    const s = q.q.replace(/[%_,()\\".]/g, '_');
    qb = qb.or(`nama.ilike.%${s}%,asal.ilike.%${s}%,menemui_siapa.ilike.%${s}%,keperluan.ilike.%${s}%`);
  }
  return qb;
}

/**
 * Nama pencatat yang tertutup RLS (Petugas Layanan hanya boleh membaca baris `petugas` miliknya) dilengkapi lewat
 * service client: hanya kolom nama. Client tidak tersedia atau galat = baris dikembalikan apa adanya (kolom
 * "Dicatat oleh" kosong) dan dicatat ke log server.
 */
export async function lengkapiPencatat(rows: BarisTamu[]): Promise<BarisTamu[]> {
  const ids = [...new Set(rows.filter((r) => r.dicatat_oleh && !r.pencatat?.nama).map((r) => r.dicatat_oleh as string))];
  if (ids.length === 0) return rows;
  const service = getServiceClient();
  const { data, error } = service ? await service.from('petugas').select('id, nama').in('id', ids) : { data: null, error: 'service client tidak tersedia' };
  if (error || !data) {
    logServerEvent('warn', { operation: 'buku_tamu.pencatat.lookup_gagal', route: '/api/admin/buku-tamu', nId: ids.length, error });
    return rows;
  }
  const nama = new Map((data as { id: string; nama: string | null }[]).map((p) => [p.id, p.nama]));
  return rows.map((r) => (r.dicatat_oleh && !r.pencatat?.nama && nama.has(r.dicatat_oleh)
    ? { ...r, pencatat: { nama: nama.get(r.dicatat_oleh) ?? null } } : r));
}

/** `total` = jumlah semua tamu yang cocok (bila terpotong dihitung ulang), agar No. di berkas sama dengan layar. */
export async function semuaTamu(supabase: SupabaseClient, q: FilterTamu, maks = 50_000) {
  const hasil = await fetchAllPages<BarisTamu>(async (from, to) => {
    const { data, error } = await kueriTamu(supabase, q).range(from, to);
    return { data: data as unknown as BarisTamu[] | null, error };
  }, maks);
  if (!hasil.truncated) return { ...hasil, total: hasil.rows.length };
  const { count, error } = await kueriTamu(supabase, q, true).range(0, 0);
  if (error) throw error;
  return { ...hasil, total: count ?? hasil.rows.length };
}
