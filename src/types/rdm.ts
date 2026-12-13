export type TabId = 'script' | 'excel' | 'bobot' | 'guide';

export interface TplmRow {
  Dropdown_Ke: number | string;
  Aksi: 'Input' | 'Hapus';
  Nama_Kelas: string;
  TP_LM_Ke: string;
  Ringkasan_Materi: string;
  KKTP: number | string;
}

export interface SasRow {
  Dropdown_Ke: number | string;
  Nama_Kelas: string;
  Input_SAS: 'Ya' | 'Tidak';
  KKTP: number | string;
}

export interface SiswaRow {
  Dropdown_Ke: number | string;
  Nama_Kelas: string;
  No_Urut: number | string;
  NISN: string;
  Nama_Siswa: string;
  TP_1: string;
  TP_2: string;
  TP_3: string;
  TP_4: string;
  SAS: string;
  extraScores?: Record<string, string>;
}

export interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'error';
}
