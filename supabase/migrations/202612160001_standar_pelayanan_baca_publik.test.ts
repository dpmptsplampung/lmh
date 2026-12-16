// @vitest-environment node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { MIGRATIONS_DIR, stripSqlComments } from './migration-test-utils';

const sql = stripSqlComments(readFileSync(join(MIGRATIONS_DIR, '202612160001_standar_pelayanan_baca_publik.sql'), 'utf8'));

it('policy tulis admin standar pelayanan hanya berlaku untuk authenticated', () => {
  expect(sql).toMatch(/ALTER POLICY standar_admin_write ON public\.standar_pelayanan TO authenticated;/);
});

it('tidak membuka tabel lain dan tidak melonggarkan hak apa pun', () => {
  expect(sql.match(/ALTER POLICY/g)).toHaveLength(1);
  expect(sql).not.toMatch(/\b(GRANT|DROP|CREATE|DISABLE)\b/);
  expect(sql).not.toContain('layanan_kontak');
});
