import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  Maximize2,
  Minimize2,
  Plus,
  Search,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import type { EkstraPredikat, EkstraSiswaRow } from '../types/rdm';
import {
  EKSTRA_STORAGE_KEY,
  EKSTRA_USERSCRIPT_CODE,
  PREDIKAT_MAP,
  downloadEkstraTemplateExcel,
  ekstrakRomawi,
  exportEkstraExcel,
  normEkstraText,
  normalisasiKelasEkstra,
  parseEkstraExcelBuffer,
} from '../utils/ekstraHelper';

interface EkstrakurikulerTabProps {
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

interface AlertState {
  message: string;
  type: 'success' | 'warning' | 'error';
}

function loadInitialEkstraRows(): EkstraSiswaRow[] {
  try {
    const raw = localStorage.getItem(EKSTRA_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as EkstraSiswaRow[]) : [];
  } catch {
    return [];
  }
}

export function EkstrakurikulerTab({ onNotify }: EkstrakurikulerTabProps) {
  const [siswaList, setSiswaList] = useState<EkstraSiswaRow[]>(loadInitialEkstraRows);
  const [fileName, setFileName] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [alertState, setAlertState] = useState<AlertState | null>(null);

  const [inNama, setInNama] = useState('');
  const [inKelas, setInKelas] = useState('');
  const [inNilai, setInNilai] = useState<EkstraPredikat>('A');

  const [filterKelas, setFilterKelas] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [copiedScript, setCopiedScript] = useState(false);
  const [expandedScript, setExpandedScript] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scriptLineCount = EKSTRA_USERSCRIPT_CODE.split('\n').length;

  useEffect(() => {
    try {
      localStorage.setItem(EKSTRA_STORAGE_KEY, JSON.stringify(siswaList));
    } catch {
      // ignore storage errors
    }
  }, [siswaList]);

  const sortedClasses = useMemo(() => {
    return Array.from(new Set(siswaList.map((s) => s.kelas))).sort();
  }, [siswaList]);

  useEffect(() => {
    if (filterKelas !== 'ALL' && !sortedClasses.includes(filterKelas)) {
      setFilterKelas('ALL');
    }
  }, [filterKelas, sortedClasses]);

  const stats = useMemo(() => {
    return {
      total: siswaList.length,
      kelas: sortedClasses.length,
      a: siswaList.filter((s) => s.nilai === 'A').length,
      b: siswaList.filter((s) => s.nilai === 'B').length,
      c: siswaList.filter((s) => s.nilai === 'C').length,
      d: siswaList.filter((s) => s.nilai === 'D').length,
    };
  }, [siswaList, sortedClasses]);

  const filteredRows = useMemo(() => {
    const keyword = normEkstraText(searchQuery);
    return siswaList
      .map((item, originalIndex) => ({ ...item, originalIndex }))
      .filter((item) => {
        const matchKls = filterKelas === 'ALL' || item.kelas === filterKelas;
        const matchTxt =
          !keyword ||
          normEkstraText(item.nama).includes(keyword) ||
          item.kelas.includes(keyword);
        return matchKls && matchTxt;
      });
  }, [siswaList, filterKelas, searchQuery]);

  const handleCopyScript = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(EKSTRA_USERSCRIPT_CODE);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = EKSTRA_USERSCRIPT_CODE;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopiedScript(true);
      onNotify('Kode UserScript Ekstrakurikuler berhasil disalin ke clipboard.');
      window.setTimeout(() => setCopiedScript(false), 2200);
    } catch {
      onNotify('Gagal menyalin otomatis. Silakan blok kode secara manual.', 'error');
    }
  };

  const handleDownloadScript = () => {
    try {
      const blob = new Blob([EKSTRA_USERSCRIPT_CODE], {
        type: 'text/javascript;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'RDM_Ekstra_Auto_v3.6.user.js';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onNotify('File RDM_Ekstra_Auto_v3.6.user.js berhasil diunduh.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan';
      onNotify(`Gagal mengunduh file script: ${msg}`, 'error');
    }
  };

  const handleFileUpload = async (file: File) => {
    try {
      const buffer = await file.arrayBuffer();
      const { parsed, skipped } = parseEkstraExcelBuffer(buffer);
      setSiswaList(parsed);
      setFileName(file.name);
      if (skipped.length > 0) {
        setAlertState({
          message: `Berhasil memuat ${parsed.length} siswa (${skipped.length} baris belum lengkap dilewati).`,
          type: 'warning',
        });
      } else {
        setAlertState({
          message: `Berhasil memuat ${parsed.length} siswa dari "${file.name}".`,
          type: 'success',
        });
      }
      onNotify(`Berhasil memuat ${parsed.length} data siswa ekstrakurikuler.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Format tidak valid';
      setAlertState({
        message: `Gagal membaca Excel: ${msg}`,
        type: 'error',
      });
      onNotify(`Gagal membaca Excel: ${msg}`, 'error');
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const nama = normEkstraText(inNama);
      const kelas = normalisasiKelasEkstra(inKelas);
      if (!nama) {
        throw new Error('Nama lengkap siswa wajib diisi.');
      }
      ekstrakRomawi(kelas);

      setSiswaList((prev) => [...prev, { nama, kelas, nilai: inNilai }]);
      setInNama('');
      setAlertState({
        message: `Siswa "${nama}" (${kelas}) ditambahkan.`,
        type: 'success',
      });
      onNotify(`Siswa "${nama}" ditambahkan.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Input tidak valid';
      setAlertState({ message: msg, type: 'error' });
      onNotify(msg, 'error');
    }
  };

  const handleExportReadyExcel = () => {
    if (siswaList.length === 0) {
      onNotify('Tambahkan atau muat minimal 1 siswa terlebih dahulu.', 'error');
      return;
    }
    exportEkstraExcel(siswaList);
    onNotify('Data_Ekstrakurikuler_RDM.xlsx siap dimuat ke panel Tampermonkey di RDM.');
  };

  return (
    <div className="space-y-8">
      {/* Banner & Cara Kerja Sekali Pasang (seperti v3.6) */}
      <section className="rounded-xl bg-slate-900 text-white p-6 sm:p-8 border border-slate-800 space-y-6">
        <div className="max-w-3xl space-y-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
            <span className="font-semibold text-teal-400">Modul Terpisah Ekstrakurikuler</span>
            <span aria-hidden="true">·</span>
            <span>Sistem Sama Seperti Script v3.6</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-indigo-300">rdm.mtsnsatukotakediri.sch.id</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-balance">
            Auto-Input Ekstrakurikuler Sekali Pasang di Tampermonkey
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
            Script Tampermonkey cukup dipasang <strong>1 kali saja</strong> dan tidak perlu diubah
            lagi. Saat Anda membuka RDM, panel <strong>RDM Ekstra v3.6</strong> akan muncul dengan
            tombol <strong>Muat Excel</strong> dan <strong>Mulai Input</strong> langsung di halaman
            RDM — terpisah dan tidak mengganggu panel nilai harian/SAS.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-6 border-t border-slate-800">
          <div className="space-y-1.5">
            <p className="text-xs font-bold text-teal-400">Langkah 1</p>
            <h2 className="font-semibold text-sm text-white">Pasang Script Ekstra 1 Kali</h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Salin atau unduh <code className="font-mono text-teal-300">RDM_Ekstra_Auto_v3.6.user.js</code>{' '}
              di bawah lalu pasang ke Tampermonkey. Tidak perlu mengedit ulang script saat ganti data siswa.
            </p>
          </div>
          <div className="space-y-1.5">
            <p className="text-xs font-bold text-teal-400">Langkah 2</p>
            <h2 className="font-semibold text-sm text-white">Buka Menu Ekstrakurikuler RDM</h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Login ke portal RDM dan masuk ke salah satu kegiatan ekstrakurikuler (
              <code className="font-mono text-slate-200">#!/ekstra/</code>). Panel{' '}
              <strong>RDM Ekstra v3.6</strong> muncul di pojok kanan bawah di samping panel v3.6.
            </p>
          </div>
          <div className="space-y-1.5">
            <p className="text-xs font-bold text-emerald-400">Langkah 3</p>
            <h2 className="font-semibold text-sm text-white">Klik Muat Excel di Web RDM</h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Pilih file <code className="font-mono text-emerald-300">.xlsx</code> langsung dari
              tombol <strong>Muat Excel</strong> di panel RDM, lalu klik <strong>Mulai Input</strong>{' '}
              untuk menambah peserta dan menyimpan nilai otomatis.
            </p>
          </div>
        </div>
      </section>

      {/* Code Viewer: Script Tampermonkey Statis (Install-Once) */}
      <section className="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
        <div className="px-4 sm:px-6 py-3.5 bg-slate-950 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3 text-xs text-slate-300">
            <span className="font-mono font-semibold text-white">RDM_Ekstra_Auto_v3.6.user.js</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="font-mono tabular-nums text-slate-400">{scriptLineCount} baris</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-teal-400 font-medium">Sekali pasang</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setExpandedScript((prev) => !prev)}
              className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {expandedScript ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span>Ringkas Tampilan</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Perluas Kode</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleCopyScript}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedScript ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Salin Kode Script</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownloadScript}
              className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh RDM_Ekstra_Auto_v3.6.user.js</span>
            </button>
          </div>
        </div>

        <pre
          className={`p-4 sm:p-6 text-xs font-mono text-slate-200 overflow-x-auto overflow-y-auto leading-relaxed selection:bg-teal-500 selection:text-white ${
            expandedScript ? 'max-h-[75vh]' : 'max-h-[400px]'
          }`}
        >
          {EKSTRA_USERSCRIPT_CODE}
        </pre>
      </section>

      {/* Persiapan & Editor File Excel Ekstrakurikuler */}
      <section className="space-y-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              Persiapan &amp; Cek File Excel Ekstrakurikuler (.xlsx)
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Unduh template kosong atau cek/edit daftar siswa di bawah sebelum dimuat lewat tombol{' '}
              <strong>Muat Excel</strong> pada panel Tampermonkey di RDM.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                downloadEkstraTemplateExcel();
                onNotify('Template_Ekstrakurikuler_RDM.xlsx berhasil diunduh.');
              }}
              className="px-4 py-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-xs sm:text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Download Template Kosong</span>
            </button>
            <button
              type="button"
              onClick={handleExportReadyExcel}
              className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download Excel Hasil Edit (.xlsx)</span>
            </button>
          </div>
        </div>

        {/* Upload & Manual Add */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">
                  1. Upload / Cek File Excel Siswa
                </h3>
                {fileName && (
                  <span className="text-xs font-medium text-teal-700 font-mono">
                    File: {fileName}
                  </span>
                )}
              </div>

              <div
                role="button"
                tabIndex={0}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) handleFileUpload(file);
                }}
                className={`border-2 border-dashed rounded-xl p-6 text-center transition-colors cursor-pointer ${
                  dragActive
                    ? 'border-teal-600 bg-teal-50'
                    : 'border-slate-300 bg-slate-50/60 hover:border-teal-500'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFileUpload(file);
                    e.target.value = '';
                  }}
                />
                <div className="mx-auto w-11 h-11 rounded-lg bg-teal-100 text-teal-700 flex items-center justify-center mb-3">
                  <UploadCloud className="w-6 h-6" />
                </div>
                <p className="text-sm font-semibold text-slate-800">
                  Klik untuk pilih file Excel atau seret ke sini
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Mendukung kolom: <span className="font-semibold text-slate-700">Nama Lengkap Siswa</span>,{' '}
                  <span className="font-semibold text-slate-700">Kelas</span> (VII.A–IX.K), dan{' '}
                  <span className="font-semibold text-slate-700">Nilai</span> (A/B/C/D)
                </p>
              </div>
            </div>

            {alertState && (
              <div
                className={`px-3.5 py-2.5 rounded-lg text-xs font-medium border ${
                  alertState.type === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : alertState.type === 'warning'
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-rose-50 text-rose-800 border-rose-200'
                }`}
              >
                {alertState.message}
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 mb-3">
                Tambah Siswa Manual
              </h3>
              <form id="ekstra-manual-form" onSubmit={handleManualSubmit} className="space-y-3">
                <div>
                  <label
                    htmlFor="ekstra-in-nama"
                    className="block text-xs font-semibold text-slate-600 mb-1"
                  >
                    Nama Lengkap Siswa (Sesuai RDM)
                  </label>
                  <input
                    id="ekstra-in-nama"
                    type="text"
                    required
                    value={inNama}
                    onChange={(e) => setInNama(e.target.value)}
                    placeholder="Contoh: AHMAD FAUZI"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500 uppercase"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="ekstra-in-kelas"
                      className="block text-xs font-semibold text-slate-600 mb-1"
                    >
                      Kelas
                    </label>
                    <input
                      id="ekstra-in-kelas"
                      type="text"
                      required
                      value={inKelas}
                      onChange={(e) => setInKelas(e.target.value)}
                      placeholder="VIII.B"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500 uppercase"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ekstra-in-nilai"
                      className="block text-xs font-semibold text-slate-600 mb-1"
                    >
                      Nilai
                    </label>
                    <select
                      id="ekstra-in-nilai"
                      value={inNilai}
                      onChange={(e) => setInNilai(e.target.value as EkstraPredikat)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                    >
                      <option value="A">A - Baik Sekali</option>
                      <option value="B">B - Baik</option>
                      <option value="C">C - Cukup Baik</option>
                      <option value="D">D - Kurang Baik</option>
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambahkan ke Daftar</span>
                </button>
              </form>
            </div>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="bg-white rounded-xl border border-slate-200 grid grid-cols-2 sm:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
          <div className="p-4">
            <p className="text-xs text-slate-500">Total Siswa</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5 tabular-nums">{stats.total}</p>
          </div>
          <div className="p-4">
            <p className="text-xs text-slate-500">Jumlah Kelas</p>
            <p className="text-xl font-bold text-teal-700 mt-0.5 tabular-nums">{stats.kelas}</p>
          </div>
          <div className="p-4">
            <p className="text-xs text-slate-500">Predikat A</p>
            <p className="text-xl font-bold text-emerald-600 mt-0.5 tabular-nums">{stats.a}</p>
          </div>
          <div className="p-4">
            <p className="text-xs text-slate-500">Predikat B</p>
            <p className="text-xl font-bold text-indigo-600 mt-0.5 tabular-nums">{stats.b}</p>
          </div>
          <div className="p-4">
            <p className="text-xs text-slate-500">Predikat C</p>
            <p className="text-xl font-bold text-amber-600 mt-0.5 tabular-nums">{stats.c}</p>
          </div>
          <div className="p-4">
            <p className="text-xs text-slate-500">Predikat D</p>
            <p className="text-xl font-bold text-rose-600 mt-0.5 tabular-nums">{stats.d}</p>
          </div>
        </div>

        {/* Preview & Edit Table */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                2. Preview &amp; Edit Data Peserta
              </h3>
              <p className="text-xs text-slate-500">
                Ubah predikat nilai atau hapus baris lalu unduh ulang Excel untuk dimuat di panel RDM.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter berdasarkan kelas"
                value={filterKelas}
                onChange={(e) => setFilterKelas(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="ALL">Semua Kelas ({sortedClasses.length})</option>
                {sortedClasses.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama siswa..."
                  className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  if (siswaList.length === 0) return;
                  setSiswaList([]);
                  setFileName('');
                  setAlertState({
                    message: 'Semua data siswa ekstrakurikuler telah dikosongkan.',
                    type: 'warning',
                  });
                }}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors cursor-pointer"
              >
                Kosongkan
              </button>
            </div>
          </div>

          <div className="overflow-x-auto max-h-96">
            <table className="w-full text-left border-collapse min-w-[640px]">
              <thead className="bg-slate-100 text-slate-700 text-xs font-semibold border-b border-slate-200 sticky top-0 z-10">
                <tr>
                  <th className="py-2.5 px-4 w-14 text-center">No</th>
                  <th className="py-2.5 px-4">Nama Lengkap Siswa</th>
                  <th className="py-2.5 px-4 w-28 text-center">Kelas</th>
                  <th className="py-2.5 px-4 w-48 text-center">Predikat RDM</th>
                  <th className="py-2.5 px-4 w-20 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500 text-xs">
                      {siswaList.length === 0
                        ? 'Belum ada data siswa. Silakan upload template Excel atau tambah manual.'
                        : 'Tidak ada data siswa yang cocok dengan filter.'}
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((s, idx) => (
                    <tr key={`${s.nama}-${s.originalIndex}`} className="hover:bg-slate-50 transition-colors">
                      <td className="py-2.5 px-4 text-center text-slate-500 text-xs tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-900">{s.nama}</td>
                      <td className="py-2.5 px-4 text-center">
                        <span className="font-mono text-xs font-semibold text-slate-700">
                          {s.kelas}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-center">
                        <select
                          aria-label={`Predikat ${s.nama}`}
                          value={s.nilai}
                          onChange={(e) => {
                            const nextVal = e.target.value as EkstraPredikat;
                            setSiswaList((prev) =>
                              prev.map((item, i) =>
                                i === s.originalIndex ? { ...item, nilai: nextVal } : item,
                              ),
                            );
                          }}
                          className="px-2.5 py-1 text-xs font-semibold rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                        >
                          {(Object.keys(PREDIKAT_MAP) as EkstraPredikat[]).map((grade) => (
                            <option key={grade} value={grade}>
                              {PREDIKAT_MAP[grade]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5 px-4 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            setSiswaList((prev) =>
                              prev.filter((_, i) => i !== s.originalIndex),
                            )
                          }
                          aria-label={`Hapus ${s.nama}`}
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
        </div>
      </section>
    </div>
  );
}
