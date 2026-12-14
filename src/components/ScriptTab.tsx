import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  Maximize2,
  Minimize2,
  Scale,
  Send,
  Trash2,
} from 'lucide-react';
import { USERSCRIPT_V36_CODE } from '../data/userscriptV36';

interface ScriptTabProps {
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

export function ScriptTab({ onNotify }: ScriptTabProps) {
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const lineCount = USERSCRIPT_V36_CODE.split('\n').length;

  const handleCopy = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(USERSCRIPT_V36_CODE);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = USERSCRIPT_V36_CODE;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopied(true);
      onNotify('Kode UserScript v3.6 berhasil disalin ke clipboard.');
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      onNotify('Gagal menyalin otomatis. Silakan blok kode secara manual.', 'error');
    }
  };

  const handleDownload = () => {
    try {
      const blob = new Blob([USERSCRIPT_V36_CODE], {
        type: 'text/javascript;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'RDM_Auto_v3.6.user.js';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onNotify('File RDM_Auto_v3.6.user.js berhasil diunduh.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan';
      onNotify(`Gagal mengunduh file script: ${msg}`, 'error');
    }
  };

  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <section className="rounded-xl bg-slate-900 text-white p-6 sm:p-8 border border-slate-800">
        <div className="max-w-3xl space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
            <span className="font-semibold text-emerald-400">Rilis Stabil v3.6</span>
            <span aria-hidden="true">·</span>
            <span>MTsN 1 Kota Kediri</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-indigo-300">rdm.mtsnsatukotakediri.sch.id</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-balance">
            Otomatisasi Input Nilai, Hapus Massal &amp; Bobot RDM v3.6
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
            Hemat waktu pengisian Rapor Digital Madrasah tanpa klik berulang. Dirancang khusus untuk
            mengimpor nilai langsung dari Excel, membersihkan kolom TP/LM yang keliru, serta
            menyeragamkan JTM dan bobot penilaian di seluruh kelas.
          </p>
        </div>

        {/* 4 Fitur Utama */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mt-8 pt-6 border-t border-slate-800">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-indigo-300">
              <FileSpreadsheet className="w-4 h-4 shrink-0" />
              <h2 className="font-semibold text-sm text-white">1. Auto-Input Sumatif &amp; SAS</h2>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Mengisi nilai harian (TP/LM) dan SAS murni dari sheet{' '}
              <code className="font-mono text-emerald-300">Nilai_Siswa</code> Excel tanpa nilai
              default, lengkap dengan materi dan KKTP.
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2 text-rose-300">
              <Trash2 className="w-4 h-4 shrink-0" />
              <h2 className="font-semibold text-sm text-white">2. Batch Delete Checklist 24 Kelas</h2>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Centang cepat kelas <span className="text-white font-semibold">7A–7L &amp; 8A–8L</span>{' '}
              dengan deteksi dropdown <code className="font-mono text-sky-300">AUTO</code> dan
              konfirmasi dialog otomatis.
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2 text-violet-300">
              <Scale className="w-4 h-4 shrink-0" />
              <h2 className="font-semibold text-sm text-white">3. Ubah JTM &amp; Bobot Massal</h2>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Atur <span className="text-white font-semibold">JTM/Minggu</span>,{' '}
              <span className="text-white font-semibold">Bobot Sumatif</span>, dan{' '}
              <span className="text-white font-semibold">Bobot SAS</span> untuk semua kelas sekaligus
              dalam sekali klik.
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2 text-emerald-300">
              <Send className="w-4 h-4 shrink-0" />
              <h2 className="font-semibold text-sm text-white">4. Kirim &amp; Batal Kirim Otomatis</h2>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Pindai beberapa dropdown mapel di sidebar, lalu jalankan{' '}
              <span className="text-white font-semibold">Kirim Nilai</span> atau{' '}
              <span className="text-white font-semibold">Batal Kirim</span> otomatis untuk
              memudahkan revisi nilai.
            </p>
          </div>
        </div>
      </section>

      {/* 3 Langkah Instalasi Tampermonkey */}
      <section className="rounded-xl bg-white border border-slate-200 p-6">
        <h2 className="text-base font-bold text-slate-900 mb-5">
          3 Langkah Instalasi Tampermonkey
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 divide-y md:divide-y-0 md:divide-x divide-slate-200">
          <div className="pt-4 md:pt-0 first:pt-0 space-y-1.5">
            <p className="text-xs font-bold text-indigo-600">Langkah 1</p>
            <h3 className="font-semibold text-sm text-slate-900">Install Ekstensi Tampermonkey</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Pasang ekstensi <strong>Tampermonkey</strong> di browser Google Chrome, Microsoft Edge,
              atau Brave Anda, lalu aktifkan <em>Developer Mode</em> pada pengaturan ekstensi
              browser jika diminta.
            </p>
          </div>

          <div className="pt-4 md:pt-0 md:pl-6 space-y-1.5">
            <p className="text-xs font-bold text-indigo-600">Langkah 2</p>
            <h3 className="font-semibold text-sm text-slate-900">Pasang Script RDM v3.6</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Klik <strong>Salin Kode Script</strong> di bawah (atau unduh{' '}
              <code className="font-mono text-indigo-700">.user.js</code>), buka dashboard
              Tampermonkey, buat script baru (+), tempel kode, lalu tekan{' '}
              <kbd className="px-1.5 py-0.5 bg-slate-100 border border-slate-300 rounded text-[11px] font-mono">
                Ctrl+S
              </kbd>
              .
            </p>
          </div>

          <div className="pt-4 md:pt-0 md:pl-6 space-y-1.5">
            <p className="text-xs font-bold text-emerald-600">Langkah 3</p>
            <h3 className="font-semibold text-sm text-slate-900">Muat Excel &amp; Jalankan di RDM</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Login ke <code className="font-mono text-slate-800">rdm.mtsnsatukotakediri.sch.id</code>
              . Panel melayang <strong>RDM Automation v3.6</strong> akan muncul di pojok kanan bawah
              siap digunakan.
            </p>
          </div>
        </div>
      </section>

      {/* Interactive Code Box */}
      <section className="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
        <div className="px-4 sm:px-6 py-3.5 bg-slate-950 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3 text-xs text-slate-300">
            <span className="font-mono font-semibold text-white">RDM_Auto_v3.6.user.js</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="font-mono tabular-nums text-slate-400">{lineCount} baris</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {expanded ? (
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
              onClick={handleCopy}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? (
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
              onClick={handleDownload}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh RDM_Auto_v3.6.user.js</span>
            </button>
          </div>
        </div>

        <pre
          className={`p-4 sm:p-6 text-xs font-mono text-slate-200 overflow-x-auto overflow-y-auto leading-relaxed selection:bg-indigo-500 selection:text-white ${
            expanded ? 'max-h-[75vh]' : 'max-h-[480px]'
          }`}
        >
          {USERSCRIPT_V36_CODE}
        </pre>
      </section>
    </div>
  );
}
