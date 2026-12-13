import * as XLSX from 'xlsx';
import type { SasRow, SiswaRow, TplmRow } from '../types/rdm';

export const ALL_VII = [
  'VII.A',
  'VII.B',
  'VII.C',
  'VII.D',
  'VII.E',
  'VII.F',
  'VII.G',
  'VII.H',
  'VII.I',
  'VII.J',
  'VII.K',
  'VII.L',
];

export const ALL_VIII = [
  'VIII.A',
  'VIII.B',
  'VIII.C',
  'VIII.D',
  'VIII.E',
  'VIII.F',
  'VIII.G',
  'VIII.H',
  'VIII.I',
  'VIII.J',
  'VIII.K',
  'VIII.L',
];

export const DEFAULT_TPLM_ROWS: TplmRow[] = [
  {
    Dropdown_Ke: 1,
    Aksi: 'Input',
    Nama_Kelas: 'VII.A, VII.B, VII.C',
    TP_LM_Ke: '1',
    Ringkasan_Materi: 'Berpikir Komputasional',
    KKTP: '78',
  },
  {
    Dropdown_Ke: 1,
    Aksi: 'Input',
    Nama_Kelas: 'VII.A, VII.B, VII.C',
    TP_LM_Ke: '2',
    Ringkasan_Materi: 'Teknologi Informasi dan Komunikasi',
    KKTP: '78',
  },
];

export const DEFAULT_SAS_ROWS: SasRow[] = [
  {
    Dropdown_Ke: 1,
    Nama_Kelas: 'VII.A, VII.B, VII.C',
    Input_SAS: 'Ya',
    KKTP: '78',
  },
];

export const DEFAULT_SISWA_ROWS: SiswaRow[] = [
  {
    Dropdown_Ke: 1,
    Nama_Kelas: 'VII.A',
    No_Urut: 1,
    NISN: '0123456789',
    Nama_Siswa: 'Contoh Siswa 1',
    TP_1: '85',
    TP_2: '88',
    TP_3: '',
    TP_4: '',
    SAS: '87',
  },
  {
    Dropdown_Ke: 1,
    Nama_Kelas: 'VII.A',
    No_Urut: 2,
    NISN: '0123456790',
    Nama_Siswa: 'Contoh Siswa 2',
    TP_1: '90',
    TP_2: '92',
    TP_3: '',
    TP_4: '',
    SAS: '91',
  },
];

export function normClassSimple(str: string): string {
  return String(str || '')
    .toUpperCase()
    .replace(/^VIII\b/, '8')
    .replace(/^VII\b/, '7')
    .replace(/[^A-Z0-9]/g, '');
}

export function parsePastedRows(
  rawText: string,
  defaultDd: number,
  defaultKelas: string,
): SiswaRow[] {
  const lines = rawText
    .split(/\r?\n/)
    .filter((line) => line.trim() !== '');
  const parsed: SiswaRow[] = [];

  lines.forEach((line) => {
    const cols = line.split('\t').map((c) => c.trim());
    if (cols.length === 0) return;

    const joinedLower = cols.join(' ').toLowerCase();
    if (
      joinedLower.includes('nama_siswa') ||
      joinedLower.includes('nama siswa') ||
      joinedLower.includes('nisn')
    ) {
      return;
    }

    const isFullTenCols =
      cols.length >= 9 ||
      (cols.length >= 6 && /^(VII|VIII|IX|7|8|9)/i.test(cols[1] || ''));

    if (isFullTenCols) {
      parsed.push({
        Dropdown_Ke: parseInt(cols[0], 10) || defaultDd,
        Nama_Kelas: cols[1] || defaultKelas,
        No_Urut: parseInt(cols[2], 10) || parsed.length + 1,
        NISN: cols[3] || '',
        Nama_Siswa: cols[4] || '',
        TP_1: cols[5] ?? '',
        TP_2: cols[6] ?? '',
        TP_3: cols[7] ?? '',
        TP_4: cols[8] ?? '',
        SAS: cols[9] ?? '',
      });
    } else {
      parsed.push({
        Dropdown_Ke: defaultDd,
        Nama_Kelas: defaultKelas,
        No_Urut: parseInt(cols[0], 10) || parsed.length + 1,
        NISN: cols[1] || '',
        Nama_Siswa: cols[2] || '',
        TP_1: cols[3] ?? '',
        TP_2: cols[4] ?? '',
        TP_3: cols[5] ?? '',
        TP_4: cols[6] ?? '',
        SAS: cols[7] ?? '',
      });
    }
  });

  return parsed;
}

export function importExcelBuffer(buffer: ArrayBuffer): {
  tplmRows?: TplmRow[];
  sasRows?: SasRow[];
  siswaRows?: SiswaRow[];
} {
  const data = new Uint8Array(buffer);
  const wb = XLSX.read(data, { type: 'array' });
  const result: {
    tplmRows?: TplmRow[];
    sasRows?: SasRow[];
    siswaRows?: SiswaRow[];
  } = {};

  const wsTp = wb.Sheets['Setting_TPLM'] || wb.Sheets[wb.SheetNames[0]];
  if (wsTp) {
    const rawTp = XLSX.utils.sheet_to_json<Record<string, unknown>>(wsTp, {
      defval: '',
    });
    if (rawTp.length > 0) {
      result.tplmRows = rawTp.map((r) => ({
        Dropdown_Ke: Number(r.Dropdown_Ke) || 1,
        Aksi:
          String(r.Aksi || 'Input').toUpperCase() === 'HAPUS'
            ? 'Hapus'
            : 'Input',
        Nama_Kelas: String(r.Nama_Kelas || ''),
        TP_LM_Ke: String(r.TP_LM_Ke || ''),
        Ringkasan_Materi: String(r.Ringkasan_Materi || ''),
        KKTP: String(r.KKTP || '78'),
      }));
    }
  }

  const wsSas = wb.Sheets['Setting_SAS'];
  if (wsSas) {
    const rawSas = XLSX.utils.sheet_to_json<Record<string, unknown>>(wsSas, {
      defval: '',
    });
    result.sasRows = rawSas.map((r) => ({
      Dropdown_Ke: Number(r.Dropdown_Ke) || 1,
      Nama_Kelas: String(r.Nama_Kelas || ''),
      Input_SAS:
        String(r.Input_SAS || 'Ya').toLowerCase() === 'tidak' ? 'Tidak' : 'Ya',
      KKTP: String(r.KKTP || '78'),
    }));
  }

  const wsSiswa = wb.Sheets['Nilai_Siswa'];
  if (wsSiswa) {
    const rawSiswa = XLSX.utils.sheet_to_json<Record<string, unknown>>(wsSiswa, {
      defval: '',
    });
    result.siswaRows = rawSiswa.map((r, i) => {
      const extraScores: Record<string, string> = {};
      Object.keys(r).forEach((col) => {
        const match = col.match(/^TP[_\s-]*(\d+)$/i);
        if (match && Number(match[1]) > 4) {
          extraScores[`TP_${match[1]}`] = String(r[col] ?? '');
        }
      });

      return {
        Dropdown_Ke: Number(r.Dropdown_Ke) || 1,
        Nama_Kelas: String(r.Nama_Kelas || ''),
        No_Urut: Number(r.No_Urut) || i + 1,
        NISN: String(r.NISN || ''),
        Nama_Siswa: String(r.Nama_Siswa || ''),
        TP_1: r.TP_1 !== undefined ? String(r.TP_1) : '',
        TP_2: r.TP_2 !== undefined ? String(r.TP_2) : '',
        TP_3: r.TP_3 !== undefined ? String(r.TP_3) : '',
        TP_4: r.TP_4 !== undefined ? String(r.TP_4) : '',
        SAS: r.SAS !== undefined ? String(r.SAS) : '',
        ...(Object.keys(extraScores).length > 0 ? { extraScores } : {}),
      };
    });
  }

  return result;
}

function toNumericIfPossible(val: string): number | string {
  const trimmed = String(val ?? '').trim();
  if (trimmed === '') return '';
  const num = Number(trimmed);
  return Number.isNaN(num) ? trimmed : num;
}

export function exportTemplateExcel(
  tplmRows: TplmRow[],
  sasRows: SasRow[],
  siswaRows: SiswaRow[],
): void {
  const wb = XLSX.utils.book_new();

  const dataTp = tplmRows.map((r) => ({
    Dropdown_Ke: Number(r.Dropdown_Ke) || 1,
    Aksi: r.Aksi || 'Input',
    Nama_Kelas: String(r.Nama_Kelas || '').trim(),
    TP_LM_Ke: String(r.TP_LM_Ke || '').trim(),
    Ringkasan_Materi: String(r.Ringkasan_Materi || '').trim(),
    KKTP: Number(r.KKTP) || 78,
  }));

  const wsTp = XLSX.utils.json_to_sheet(
    dataTp.length
      ? dataTp
      : [
          {
            Dropdown_Ke: 1,
            Aksi: 'Input',
            Nama_Kelas: 'VII.A',
            TP_LM_Ke: '1',
            Ringkasan_Materi: 'Materi 1',
            KKTP: 78,
          },
        ],
  );
  wsTp['!cols'] = [
    { wch: 13 },
    { wch: 10 },
    { wch: 24 },
    { wch: 12 },
    { wch: 38 },
    { wch: 10 },
  ];
  XLSX.utils.book_append_sheet(wb, wsTp, 'Setting_TPLM');

  const dataSas = sasRows.map((r) => ({
    Dropdown_Ke: Number(r.Dropdown_Ke) || 1,
    Nama_Kelas: String(r.Nama_Kelas || '').trim(),
    Input_SAS: r.Input_SAS || 'Ya',
    KKTP: Number(r.KKTP) || 78,
  }));

  const wsSas = XLSX.utils.json_to_sheet(
    dataSas.length
      ? dataSas
      : [{ Dropdown_Ke: 1, Nama_Kelas: 'VII.A', Input_SAS: 'Ya', KKTP: 78 }],
  );
  wsSas['!cols'] = [{ wch: 13 }, { wch: 26 }, { wch: 13 }, { wch: 10 }];
  XLSX.utils.book_append_sheet(wb, wsSas, 'Setting_SAS');

  const dataSiswa = siswaRows.map((r, idx) => {
    const base: Record<string, string | number> = {
      Dropdown_Ke: Number(r.Dropdown_Ke) || 1,
      Nama_Kelas: String(r.Nama_Kelas || '').trim(),
      No_Urut: Number(r.No_Urut) || idx + 1,
      NISN: String(r.NISN || '').trim(),
      Nama_Siswa: String(r.Nama_Siswa || '').trim(),
      TP_1: toNumericIfPossible(r.TP_1),
      TP_2: toNumericIfPossible(r.TP_2),
      TP_3: toNumericIfPossible(r.TP_3),
      TP_4: toNumericIfPossible(r.TP_4),
    };
    if (r.extraScores) {
      Object.entries(r.extraScores).forEach(([k, v]) => {
        base[k] = toNumericIfPossible(v);
      });
    }
    base.SAS = toNumericIfPossible(r.SAS);
    return base;
  });

  const wsSiswa = XLSX.utils.json_to_sheet(
    dataSiswa.length
      ? dataSiswa
      : [
          {
            Dropdown_Ke: 1,
            Nama_Kelas: 'VII.A',
            No_Urut: 1,
            NISN: '',
            Nama_Siswa: '',
            TP_1: '',
            TP_2: '',
            TP_3: '',
            TP_4: '',
            SAS: '',
          },
        ],
  );
  wsSiswa['!cols'] = [
    { wch: 13 },
    { wch: 13 },
    { wch: 10 },
    { wch: 16 },
    { wch: 28 },
    { wch: 9 },
    { wch: 9 },
    { wch: 9 },
    { wch: 9 },
    { wch: 9 },
  ];
  XLSX.utils.book_append_sheet(wb, wsSiswa, 'Nilai_Siswa');

  const panduanData = [
    {
      Bagian: 'RDM Automation v3.6',
      Keterangan:
        'Template murni menggunakan nilai per siswa pada sheet Nilai_Siswa (tanpa Nilai_Default).',
    },
    {
      Bagian: 'Sheet Setting_TPLM',
      Keterangan:
        'Isi Dropdown_Ke, Aksi (Input/Hapus), Nama_Kelas (pisahkan koma untuk banyak kelas), TP_LM_Ke, Ringkasan_Materi, dan KKTP.',
    },
    {
      Bagian: 'Sheet Setting_SAS',
      Keterangan:
        'Isi Dropdown_Ke, Nama_Kelas, Input_SAS (Ya/Tidak), dan KKTP.',
    },
    {
      Bagian: 'Sheet Nilai_Siswa',
      Keterangan:
        'Pencocokan otomatis berdasarkan NISN -> Nama_Siswa -> No_Urut. Anda bisa menambah kolom TP_5, TP_6, dst.',
    },
    {
      Bagian: 'Nilai Kosong',
      Keterangan:
        'Jika nilai siswa pada kolom TP/SAS dikosongkan, skrip otomatis mengisi angka 0 di RDM.',
    },
  ];
  const wsPanduan = XLSX.utils.json_to_sheet(panduanData);
  wsPanduan['!cols'] = [{ wch: 24 }, { wch: 95 }];
  XLSX.utils.book_append_sheet(wb, wsPanduan, 'Panduan');

  XLSX.writeFile(wb, 'Template_RDM_Auto.xlsx');
}
