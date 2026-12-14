import type ExcelJS from 'exceljs';
import { toCsv } from '@/lib/csv';
import { redactPii } from '@/lib/pii';
import { selAman } from '@/lib/rekap/excelTerpadu';
import { petaTamu, type BarisTamu } from './server';

const kolom = [
  { key: 'no', label: 'No.' }, { key: 'masuk', label: 'Waktu masuk (WIB)' },
  { key: 'nama', label: 'Nama' }, { key: 'asal', label: 'Asal' }, { key: 'hp', label: 'HP' },
  { key: 'keperluan', label: 'Tujuan/Keperluan' }, { key: 'menemui', label: 'Bertemu siapa' }, { key: 'pencatat', label: 'Dicatat oleh' },
];
const waktu = (v: string | null) => v ? new Date(v).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', hour12: false }) : '';
export async function berkasTamu(rows: BarisTamu[], format: 'xlsx' | 'csv', role: string, truncated: boolean, total = rows.length) {
  // Baris urut terbaru dulu; No. dihitung dari tamu terlama = 1 atas SEMUA tamu yang cocok (juga bila terpotong),
  // sama dengan layar.
  const data = rows.map((r, i) => {
    const t = petaTamu(r);
    const baris = { masuk: waktu(t.waktu_masuk), nama: t.nama, asal: t.instansi,
      hp: t.no_hp, keperluan: t.tujuan, menemui: t.bertemu, pencatat: t.dicatat_nama };
    const teks = Object.fromEntries(Object.entries(baris).map(([k, v]) => [k,
      role !== 'admin' && role !== 'front_office' && typeof v === 'string' ? redactPii(v) : v]));
    return { no: total - i, ...teks };
  });
  if (format === 'csv') return '\uFEFF' + toCsv(kolom, data);
  const { default: Excel } = await import('exceljs');
  const wb = new Excel.Workbook();
  wb.creator = 'DPMPTSP Lampung';
  const ws = wb.addWorksheet('Buku Tamu');
  ws.columns = kolom.map(k => ({ header: k.label, key: k.key, width: 24 }));
  ws.views = [{ state: 'frozen', ySplit: 1 }];
  ws.getRow(1).font = { bold: true };
  ws.getColumn('hp').numFmt = '@';
  for (const r of data) {
    ws.addRow(Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === 'number' ? v : selAman(v as string | null)])));
  }
  if (truncated) wb.addWorksheet('Keterangan').addRow(['Data terpotong pada 50.000 baris. Persempit rentang tanggal atau pencarian.']);
  return new Uint8Array(await wb.xlsx.writeBuffer() as ExcelJS.Buffer);
}
