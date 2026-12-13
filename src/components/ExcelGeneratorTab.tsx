import { useRef, useState } from 'react';
import {
  ClipboardPaste,
  Download,
  FileUp,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import type { SasRow, SiswaRow, TplmRow } from '../types/rdm';
import {
  DEFAULT_SAS_ROWS,
  DEFAULT_SISWA_ROWS,
  DEFAULT_TPLM_ROWS,
  exportTemplateExcel,
  importExcelBuffer,
} from '../utils/excelHelper';
import { KelasPickerModal } from './KelasPickerModal';
import { PasteModal } from './PasteModal';

interface ExcelGeneratorTabProps {
  tplmRows: TplmRow[];
  setTplmRows: React.Dispatch<React.SetStateAction<TplmRow[]>>;
  sasRows: SasRow[];
  setSasRows: React.Dispatch<React.SetStateAction<SasRow[]>>;
  siswaRows: SiswaRow[];
  setSiswaRows: React.Dispatch<React.SetStateAction<SiswaRow[]>>;
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

export function ExcelGeneratorTab({
  tplmRows,
  setTplmRows,
  sasRows,
  setSasRows,
  siswaRows,
  setSiswaRows,
  onNotify,
}: ExcelGeneratorTabProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [pickerState, setPickerState] = useState<{
    open: boolean;
    type: 'tplm' | 'sas';
    idx: number;
  }>({ open: false, type: 'tplm', idx: 0 });

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buffer = await file.arrayBuffer();
      const imported = importExcelBuffer(buffer);
      if (imported.tplmRows) setTplmRows(imported.tplmRows);
      if (imported.sasRows) setSasRows(imported.sasRows);
      if (imported.siswaRows) setSiswaRows(imported.siswaRows);
      onNotify(`Berhasil memuat data dari ${file.name}.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Format tidak valid';
      onNotify(`Gagal membaca file Excel: ${msg}`, 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleDownloadExcel = () => {
    try {
      exportTemplateExcel(tplmRows, sasRows, siswaRows);
      onNotify('Template_RDM_Auto.xlsx (4 sheet) berhasil diunduh.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal ekspor';
      onNotify(`Gagal membuat file Excel: ${msg}`, 'error');
    }
  };

  const handleResetDefaults = () => {
    setTplmRows(DEFAULT_TPLM_ROWS);
    setSasRows(DEFAULT_SAS_ROWS);
    setSiswaRows(DEFAULT_SISWA_ROWS);
    setSearchQuery('');
    onNotify('Data template dikembalikan ke contoh awal.');
  };

  const addTplmRow = () => {
    const nextTp = String(tplmRows.length + 1);
    setTplmRows((prev) => [
      ...prev,
      {
        Dropdown_Ke: 1,
        Aksi: 'Input',
        Nama_Kelas: 'VII.A, VII.B, VII.C',
        TP_LM_Ke: nextTp,
        Ringkasan_Materi: `Materi Sumatif ${nextTp}`,
        KKTP: '78',
      },
    ]);
  };

  const addSasRow = () => {
    setSasRows((prev) => [
      ...prev,
      {
        Dropdown_Ke: 1,
        Nama_Kelas: 'VII.A, VII.B, VII.C',
        Input_SAS: 'Ya',
        KKTP: '78',
      },
    ]);
  };

  const addSiswaRow = () => {
    setSiswaRows((prev) => {
      const last = prev[prev.length - 1];
      return [
        ...prev,
        {
          Dropdown_Ke: last ? last.Dropdown_Ke : 1,
          Nama_Kelas: last ? last.Nama_Kelas : 'VII.A',
          No_Urut: prev.length + 1,
          NISN: '',
          Nama_Siswa: '',
          TP_1: '',
          TP_2: '',
          TP_3: '',
          TP_4: '',
          SAS: '',
        },
      ];
    });
  };

  const filteredSiswa = siswaRows
    .map((row, originalIdx) => ({ row, originalIdx }))
    .filter(({ row }) => {
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        row.Nama_Siswa.toLowerCase().includes(q) ||
        row.NISN.toLowerCase().includes(q) ||
        row.Nama_Kelas.toLowerCase().includes(q)
      );
    });

  const pickerInitialValue =
    pickerState.type === 'tplm'
      ? tplmRows[pickerState.idx]?.Nama_Kelas || ''
      : sasRows[pickerState.idx]?.Nama_Kelas || '';

  return (
    <div className="space-y-6">
      {/* Header Toolbar Generator Excel */}
      <section className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-semibold text-emerald-700">Murni Nilai_Siswa</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{tplmRows.length} baris TP/LM</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{sasRows.length} baris SAS</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{siswaRows.length} siswa</span>
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">
            Generator Template Excel (.xlsx)
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            Susun konfigurasi <code className="font-mono text-indigo-700">Setting_TPLM</code>,{' '}
            <code className="font-mono text-indigo-700">Setting_SAS</code>, dan daftar nilai siswa
            tanpa kolom <em>Nilai_Default</em>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls"
            className="hidden"
            onChange={handleImportFile}
          />
          <button
            type="button"
            onClick={handleResetDefaults}
            className="px-3.5 py-2.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Contoh</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-xs sm:text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <FileUp className="w-4 h-4" />
            <span>Import .xlsx Lama</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadExcel}
            className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download Template_RDM_Auto.xlsx</span>
          </button>
        </div>
      </section>

      {/* Sub-bagian 1: Setting_TPLM */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="font-bold text-sm sm:text-base text-slate-900">
              Sub-bagian 1: Sheet <span className="font-mono text-indigo-700">Setting_TPLM</span>
            </h2>
            <p className="text-xs text-slate-500">
              Atur materi TP/LM dan KKTP per kelas atau kelompok kelas (pisahkan dengan koma).
            </p>
          </div>
          <button
            type="button"
            onClick={addTplmRow}
            className="self-start sm:self-auto px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Baris TP/LM</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="bg-slate-100/80 text-slate-700 text-xs font-semibold border-b border-slate-200">
                <th className="py-2.5 px-3 w-24">Dropdown_Ke</th>
                <th className="py-2.5 px-3 w-28">Aksi</th>
                <th className="py-2.5 px-3 w-60">Nama_Kelas</th>
                <th className="py-2.5 px-3 w-28">TP_LM_Ke</th>
                <th className="py-2.5 px-3">Ringkasan_Materi</th>
                <th className="py-2.5 px-3 w-24">KKTP</th>
                <th className="py-2.5 px-3 w-14 text-center">Hapus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {tplmRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-500">
                    Belum ada baris Setting_TPLM. Klik &ldquo;Tambah Baris TP/LM&rdquo;.
                  </td>
                </tr>
              ) : (
                tplmRows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/80 transition-colors">
                    <td className="p-2">
                      <input
                        type="number"
                        min={1}
                        aria-label={`Dropdown_Ke baris ${idx + 1}`}
                        value={row.Dropdown_Ke}
                        onChange={(e) =>
                          setTplmRows((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, Dropdown_Ke: e.target.value } : item,
                            ),
                          )
                        }
                        className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-center font-semibold tabular-nums focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      />
                    </td>
                    <td className="p-2">
                      <select
                        aria-label={`Aksi baris ${idx + 1}`}
                        value={row.Aksi}
                        onChange={(e) =>
                          setTplmRows((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, Aksi: e.target.value as 'Input' | 'Hapus' }
                                : item,
                            ),
                          )
                        }
                        className={`w-full rounded-lg border border-slate-300 px-2 py-1.5 bg-white font-semibold focus:ring-2 focus:ring-indigo-500 focus:outline-none ${
                          row.Aksi === 'Hapus' ? 'text-rose-600' : 'text-emerald-700'
                        }`}
                      >
                        <option value="Input">Input</option>
                        <option value="Hapus">Hapus</option>
                      </select>
                    </td>
                    <td className="p-2">
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          aria-label={`Nama_Kelas TP/LM baris ${idx + 1}`}
                          value={row.Nama_Kelas}
                          onChange={(e) =>
                            setTplmRows((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, Nama_Kelas: e.target.value } : item,
                              ),
                            )
                          }
                          placeholder="VII.A, VII.B"
                          className="w-full rounded-lg border border-slate-300 px-2 py-1.5 font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setPickerState({ open: true, type: 'tplm', idx })}
                          className="shrink-0 px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-semibold text-[11px] cursor-pointer"
                        >
                          Pilih
                        </button>
                      </div>
                    </td>
                    <td className="p-2">
                      <input
                        type="text"
                        aria-label={`TP_LM_Ke baris ${idx + 1}`}
                        value={row.TP_LM_Ke}
                        onChange={(e) =>
                          setTplmRows((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, TP_LM_Ke: e.target.value } : item,
                            ),
                          )
                        }
                        placeholder="1 atau 1, 2"
                        className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-center font-semibold tabular-nums focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="text"
                        aria-label={`Ringkasan_Materi baris ${idx + 1}`}
                        value={row.Ringkasan_Materi}
                        onChange={(e) =>
                          setTplmRows((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, Ringkasan_Materi: e.target.value } : item,
                            ),
                          )
                        }
                        placeholder="Ringkasan materi TP/LM"
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        aria-label={`KKTP TP/LM baris ${idx + 1}`}
                        value={row.KKTP}
                        onChange={(e) =>
                          setTplmRows((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, KKTP: e.target.value } : item,
                            ),
                          )
                        }
                        className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-center font-semibold tabular-nums focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      />
                    </td>
                    <td className="p-2 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          setTplmRows((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label={`Hapus baris TP/LM ${idx + 1}`}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4 mx-auto" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Sub-bagian 2: Setting_SAS */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="font-bold text-sm sm:text-base text-slate-900">
              Sub-bagian 2: Sheet <span className="font-mono text-emerald-700">Setting_SAS</span>
            </h2>
            <p className="text-xs text-slate-500">
              Aktifkan input otomatis Sumatif Akhir Semester (SAS) dan tentukan KKTP.
            </p>
          </div>
          <button
            type="button"
            onClick={addSasRow}
            className="self-start sm:self-auto px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Baris SAS</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[620px]">
            <thead>
              <tr className="bg-slate-100/80 text-slate-700 text-xs font-semibold border-b border-slate-200">
                <th className="py-2.5 px-3 w-28">Dropdown_Ke</th>
                <th className="py-2.5 px-3">Nama_Kelas</th>
                <th className="py-2.5 px-3 w-36">Input_SAS</th>
                <th className="py-2.5 px-3 w-28">KKTP</th>
                <th className="py-2.5 px-3 w-14 text-center">Hapus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {sasRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-500">
                    Belum ada baris Setting_SAS. Klik &ldquo;Tambah Baris SAS&rdquo;.
                  </td>
                </tr>
              ) : (
                sasRows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/80 transition-colors">
                    <td className="p-2">
                      <input
                        type="number"
                        min={1}
                        aria-label={`Dropdown_Ke SAS baris ${idx + 1}`}
                        value={row.Dropdown_Ke}
                        onChange={(e) =>
                          setSasRows((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, Dropdown_Ke: e.target.value } : item,
                            ),
                          )
                        }
                        className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-center font-semibold tabular-nums focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                      />
                    </td>
                    <td className="p-2">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          aria-label={`Nama_Kelas SAS baris ${idx + 1}`}
                          value={row.Nama_Kelas}
                          onChange={(e) =>
                            setSasRows((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, Nama_Kelas: e.target.value } : item,
                              ),
                            )
                          }
                          placeholder="VII.A, VII.B, VII.C"
                          className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setPickerState({ open: true, type: 'sas', idx })}
                          className="shrink-0 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-semibold text-[11px] cursor-pointer"
                        >
                          Pilih
                        </button>
                      </div>
                    </td>
                    <td className="p-2">
                      <select
                        aria-label={`Input_SAS baris ${idx + 1}`}
                        value={row.Input_SAS}
                        onChange={(e) =>
                          setSasRows((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, Input_SAS: e.target.value as 'Ya' | 'Tidak' }
                                : item,
                            ),
                          )
                        }
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                      >
                        <option value="Ya">Ya</option>
                        <option value="Tidak">Tidak</option>
                      </select>
                    </td>
                    <td className="p-2">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        aria-label={`KKTP SAS baris ${idx + 1}`}
                        value={row.KKTP}
                        onChange={(e) =>
                          setSasRows((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, KKTP: e.target.value } : item,
                            ),
                          )
                        }
                        className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-center font-semibold tabular-nums focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                      />
                    </td>
                    <td className="p-2 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          setSasRows((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label={`Hapus baris SAS ${idx + 1}`}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4 mx-auto" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Sub-bagian 3: Nilai_Siswa */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <h2 className="font-bold text-sm sm:text-base text-slate-900">
                Sub-bagian 3: Sheet <span className="font-mono text-amber-700">Nilai_Siswa</span>
              </h2>
              <span className="text-xs text-slate-500 tabular-nums">
                · {siswaRows.length} siswa
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Sumber utama nilai tiap siswa. Anda dapat menyalin langsung tabel dari Excel/Google Sheets.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari siswa / NISN / kelas..."
                className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs w-48 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <button
              type="button"
              onClick={() => setPasteOpen(true)}
              className="px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              <span>Paste dari Excel / Sheets</span>
            </button>
            <button
              type="button"
              onClick={addSiswaRow}
              className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Siswa</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSiswaRows([]);
                onNotify('Tabel Nilai_Siswa dikosongkan.');
              }}
              className="px-3 py-2 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              Kosongkan
            </button>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[460px]">
          <table className="w-full text-left border-collapse min-w-[960px]">
            <thead className="sticky top-0 z-10">
              <tr className="bg-slate-100 text-slate-700 text-xs font-semibold border-b border-slate-200">
                <th className="py-2.5 px-2.5 w-20">DD_Ke</th>
                <th className="py-2.5 px-2.5 w-24">Kelas</th>
                <th className="py-2.5 px-2.5 w-20">No_Urut</th>
                <th className="py-2.5 px-2.5 w-32">NISN</th>
                <th className="py-2.5 px-2.5 min-w-[180px]">Nama_Siswa</th>
                <th className="py-2.5 px-2 w-20 text-center">TP_1</th>
                <th className="py-2.5 px-2 w-20 text-center">TP_2</th>
                <th className="py-2.5 px-2 w-20 text-center">TP_3</th>
                <th className="py-2.5 px-2 w-20 text-center">TP_4</th>
                <th className="py-2.5 px-2 w-20 text-center bg-emerald-50 text-emerald-800">SAS</th>
                <th className="py-2.5 px-2.5 w-12 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {filteredSiswa.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-8 text-center text-slate-500">
                    {siswaRows.length === 0 ? (
                      <>
                        Belum ada data siswa. Klik <strong>Paste dari Excel / Sheets</strong> atau{' '}
                        <strong>Tambah Siswa</strong>.
                      </>
                    ) : (
                      'Tidak ada siswa yang cocok dengan kata kunci pencarian.'
                    )}
                  </td>
                </tr>
              ) : (
                filteredSiswa.map(({ row, originalIdx }) => (
                  <tr key={originalIdx} className="hover:bg-slate-50 transition-colors">
                    <td className="p-1.5">
                      <input
                        type="number"
                        min={1}
                        aria-label={`Dropdown siswa ${originalIdx + 1}`}
                        value={row.Dropdown_Ke}
                        onChange={(e) =>
                          setSiswaRows((prev) =>
                            prev.map((item, i) =>
                              i === originalIdx ? { ...item, Dropdown_Ke: e.target.value } : item,
                            ),
                          )
                        }
                        className="w-full rounded-lg border border-slate-200 px-1.5 py-1.5 text-center font-semibold tabular-nums focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="text"
                        aria-label={`Kelas siswa ${originalIdx + 1}`}
                        value={row.Nama_Kelas}
                        onChange={(e) =>
                          setSiswaRows((prev) =>
                            prev.map((item, i) =>
                              i === originalIdx ? { ...item, Nama_Kelas: e.target.value } : item,
                            ),
                          )
                        }
                        className="w-full rounded-lg border border-slate-200 px-2 py-1.5 font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="number"
                        min={1}
                        aria-label={`No Urut siswa ${originalIdx + 1}`}
                        value={row.No_Urut}
                        onChange={(e) =>
                          setSiswaRows((prev) =>
                            prev.map((item, i) =>
                              i === originalIdx ? { ...item, No_Urut: e.target.value } : item,
                            ),
                          )
                        }
                        className="w-full rounded-lg border border-slate-200 px-1.5 py-1.5 text-center tabular-nums focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="text"
                        aria-label={`NISN siswa ${originalIdx + 1}`}
                        value={row.NISN}
                        onChange={(e) =>
                          setSiswaRows((prev) =>
                            prev.map((item, i) =>
                              i === originalIdx ? { ...item, NISN: e.target.value } : item,
                            ),
                          )
                        }
                        className="w-full rounded-lg border border-slate-200 px-2 py-1.5 font-mono tabular-nums focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="text"
                        aria-label={`Nama siswa ${originalIdx + 1}`}
                        value={row.Nama_Siswa}
                        onChange={(e) =>
                          setSiswaRows((prev) =>
                            prev.map((item, i) =>
                              i === originalIdx ? { ...item, Nama_Siswa: e.target.value } : item,
                            ),
                          )
                        }
                        className="w-full rounded-lg border border-slate-200 px-2 py-1.5 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      />
                    </td>
                    {(['TP_1', 'TP_2', 'TP_3', 'TP_4'] as const).map((tpField) => (
                      <td key={tpField} className="p-1.5">
                        <input
                          type="text"
                          aria-label={`${tpField} siswa ${originalIdx + 1}`}
                          value={row[tpField]}
                          onChange={(e) =>
                            setSiswaRows((prev) =>
                              prev.map((item, i) =>
                                i === originalIdx ? { ...item, [tpField]: e.target.value } : item,
                              ),
                            )
                          }
                          className="w-full rounded-lg border border-slate-200 px-1.5 py-1.5 text-center font-semibold tabular-nums focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                        />
                      </td>
                    ))}
                    <td className="p-1.5 bg-emerald-50/40">
                      <input
                        type="text"
                        aria-label={`SAS siswa ${originalIdx + 1}`}
                        value={row.SAS}
                        onChange={(e) =>
                          setSiswaRows((prev) =>
                            prev.map((item, i) =>
                              i === originalIdx ? { ...item, SAS: e.target.value } : item,
                            ),
                          )
                        }
                        className="w-full rounded-lg border border-emerald-200 bg-white px-1.5 py-1.5 text-center font-bold text-emerald-800 tabular-nums focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                      />
                    </td>
                    <td className="p-1.5 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          setSiswaRows((prev) => prev.filter((_, i) => i !== originalIdx))
                        }
                        aria-label={`Hapus siswa ${originalIdx + 1}`}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5 mx-auto" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <PasteModal
        open={pasteOpen}
        onClose={() => setPasteOpen(false)}
        onImportRows={(rows, mode) => {
          if (mode === 'replace') {
            setSiswaRows(rows);
          } else {
            setSiswaRows((prev) => [...prev, ...rows]);
          }
        }}
        onNotify={onNotify}
      />

      <KelasPickerModal
        open={pickerState.open}
        initialValue={pickerInitialValue}
        onClose={() => setPickerState((prev) => ({ ...prev, open: false }))}
        onApply={(joined) => {
          if (pickerState.type === 'tplm') {
            setTplmRows((prev) =>
              prev.map((item, i) =>
                i === pickerState.idx ? { ...item, Nama_Kelas: joined } : item,
              ),
            );
          } else {
            setSasRows((prev) =>
              prev.map((item, i) =>
                i === pickerState.idx ? { ...item, Nama_Kelas: joined } : item,
              ),
            );
          }
        }}
      />
    </div>
  );
}
