import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { json } from '@/lib/akun/server';
import { normalizeNoHp } from '@/lib/akun/login';
import { periksaBertemu, periksaKeperluan } from '@/lib/buku-tamu/aturan';
import { guardBacaTamu, guardTamu, KOLOM_TAMU, lengkapiPencatat, petaTamu, queryTamu, kueriTamu, type BarisTamu } from '@/lib/buku-tamu/server';
import { normalisasiAsal, normalisasiHp, normalisasiNama, periksaAsal, periksaHp, periksaNama } from '@/lib/fo/walkin';

export const dynamic = 'force-dynamic';

// Bentuk dasar saja; aturan isian memakai pemeriksa yang SAMA dengan formulir klien: nama, instansi, nomor HP dari
// walk-in Front Office (`lib/fo/walkin`), bertemu siapa dan tujuan/keperluan dari `lib/buku-tamu/aturan`.
const body = z
  .object({
    nama: z.string().max(200),
    instansi: z.string().max(200).optional(),
    no_hp: z.string().max(30).optional(),
    bertemu: z.string().max(200).optional(),
    tujuan: z.string().max(500).optional(),
    waktu_masuk: z.iso.datetime({ offset: true }).optional(),
  })
  .strict();

// Buku tamu kantor: dibaca semua staf (Admin, Front Office, Petugas Layanan); dicatat hanya Admin + Front Office.
// RLS menegakkan keduanya di DB.
export async function GET(request: NextRequest) {
  const g = await guardBacaTamu();
  if ('res' in g) return g.res;
  const parsed = queryTamu.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return json({ error: 'Invalid input', details: parsed.error.flatten().fieldErrors }, 400);
  const { page, limit } = parsed.data;
  const { data, count, error } = await kueriTamu(g.supabase, parsed.data, true).range((page - 1) * limit, page * limit - 1);
  if (error) return json({ error: 'Gagal memuat buku tamu' }, 500);
  const rows = await lengkapiPencatat((data ?? []) as unknown as BarisTamu[]);
  return json({ items: rows.map(petaTamu), total: count ?? 0, page, limit });
}

export async function POST(request: NextRequest) {
  const g = await guardTamu();
  if ('res' in g) return g.res;
  let raw: unknown;
  try { raw = await request.json(); } catch { return json({ error: 'Invalid JSON' }, 400); }
  const parsed = body.safeParse(raw);
  if (!parsed.success) return json({ error: 'Invalid input', details: parsed.error.flatten().fieldErrors }, 400);
  const b = parsed.data;

  const galat: Record<string, string[]> = {};
  const gNama = periksaNama(b.nama);
  if (gNama) galat.nama = [gNama];
  const gAsal = periksaAsal(b.instansi ?? '');
  if (gAsal) galat.instansi = [gAsal];
  const gHp = periksaHp(b.no_hp ?? '');
  if (gHp) galat.no_hp = [gHp];
  const gBertemu = periksaBertemu(b.bertemu ?? '');
  if (gBertemu) galat.bertemu = [gBertemu];
  const gTujuan = periksaKeperluan(b.tujuan ?? '');
  if (gTujuan) galat.tujuan = [gTujuan];
  if (Object.keys(galat).length > 0) {
    // `error` = pesan isian pertama (urutan formulir) agar klien yang hanya membaca `error` tetap menampilkan hal yang benar.
    const pertama = galat.nama?.[0] ?? galat.instansi?.[0] ?? galat.no_hp?.[0] ?? galat.bertemu?.[0] ?? galat.tujuan?.[0];
    return json({ error: pertama, details: galat }, 400);
  }
  // Disimpan sebagai E.164 (+62...), bentuk yang sudah dipakai data lama.
  const noHp = normalizeNoHp(normalisasiHp(b.no_hp ?? ''));
  if (!noHp) return json({ error: 'Format nomor HP tidak valid', details: { no_hp: ['Format nomor HP tidak valid'] } }, 400);
  let waktu = new Date();
  if (b.waktu_masuk) {
    waktu = new Date(b.waktu_masuk);
    const selisih = Date.now() - waktu.getTime();
    if (selisih < -5 * 60_000 || selisih > 48 * 3_600_000) {
      return json({ error: 'waktu_masuk harus dalam 48 jam terakhir dan tidak di masa depan' }, 400);
    }
  }

  const { data, error } = await g.supabase
    .from('buku_tamu')
    .insert({
      nama: normalisasiNama(b.nama),
      asal: normalisasiAsal(b.instansi ?? ''),
      no_hp: noHp,
      menemui_siapa: (b.bertemu ?? '').trim(),
      keperluan: (b.tujuan ?? '').trim(),
      waktu_masuk: waktu.toISOString(),
      dicatat_oleh: g.me.id,
    })
    .select(KOLOM_TAMU)
    .single();
  if (error || !data) {
    console.error('[admin/buku-tamu POST] gagal', error?.message);
    return json({ error: 'Gagal menyimpan tamu' }, 500);
  }
  return json({ tamu: petaTamu(data as unknown as BarisTamu) }, 201);
}
