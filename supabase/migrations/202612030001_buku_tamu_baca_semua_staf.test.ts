// @vitest-environment node
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { mengandungKontrolTransaksi } from '../../scripts/lib/sql-txn.mjs';
const path = 'supabase/migrations/202612030001_buku_tamu_baca_semua_staf.sql';
const sql = existsSync(path) ? readFileSync(path, 'utf8') : '';

describe('kontrak Buku Tamu dibaca semua staf', () => {
  it('policy baca buku_tamu mencakup petugas, tetap sesi_valid', () => {
    expect(sql).toContain('DROP POLICY IF EXISTS buku_tamu_staff_select ON public.buku_tamu');
    expect(sql).toMatch(
      /CREATE POLICY buku_tamu_staff_select ON public\.buku_tamu FOR SELECT TO authenticated\s+USING \(public\.sesi_valid\(\) AND public\.peran_saya\(\) IN \('admin', 'front_office', 'petugas'\)\)/,
    );
  });
  it('hanya menyentuh policy SELECT; aditif dan tanpa kontrol transaksi', () => {
    expect(sql).not.toMatch(/buku_tamu_staff_insert|buku_tamu_admin_update|buku_tamu_admin_delete/);
    expect(sql).not.toMatch(/DROP (?:TABLE|COLUMN)|TRUNCATE|DELETE FROM|ALTER TABLE/i);
    expect(mengandungKontrolTransaksi(sql)).toBe(false);
  });
});
