import { useState } from 'react';
import { Check, X } from 'lucide-react';
import type { SiswaRow } from '../types/rdm';
import { parsePastedRows } from '../utils/excelHelper';

interface PasteModalProps {
  open: boolean;
  onClose: () => void;
  onImportRows: (rows: SiswaRow[], mode: 'append' | 'replace') => void;
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

export function PasteModal({
  open,
  onClose,
  onImportRows,
  onNotify,
}: PasteModalProps) {
  const [defaultDd, setDefaultDd] = useState(1);
  const [defaultKelas, setDefaultKelas] = useState('VII.A');
  const [mode, setMode] = useState<'append' | 'replace'>('append');
  const [rawText, setRawText] = useState('');

  if (!open) return null;

  const handleProcess = () => {
    const trimmed = rawText.trim();
    if (!trimmed) {
      onNotify('Tempel data sel dari Excel terlebih dahulu.', 'error');
      return;
    }

    const parsed = parsePastedRows(
      trimmed,
      defaultDd || 1,
      defaultKelas.trim() || 'VII.A',
    );

    if (parsed.length === 0) {
      onNotify('Tidak ada baris siswa valid yang terbaca.', 'error');
      return;
    }

    onImportRows(parsed, mode);
    setRawText('');
    onClose();
    onNotify(`Berhasil mengimpor ${parsed.length} baris siswa ke tabel.`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="paste-modal-title"
    >
      <div className="bg-white rounded-xl border border-slate-200 w-full max-w-2xl overflow-hidden shadow-2xl">
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
          <h3 id="paste-modal-title" className="font-bold text-sm sm:text-base">
            Paste Data Nilai dari Excel / Google Sheets
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="text-slate-400 hover:text-white rounded-lg p-1.5 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs text-slate-700 space-y-1.5">
            <p className="font-semibold text-slate-900">
              Urutan kolom yang didukung (dipisah Tab saat copy dari Excel/Sheets):
            </p>
            <p className="font-mono bg-white px-2.5 py-1.5 rounded border border-slate-200 text-indigo-700 overflow-x-auto whitespace-nowrap">
              Dropdown_Ke | Nama_Kelas | No_Urut | NISN | Nama_Siswa | TP_1 | TP_2 | TP_3 | TP_4 | SAS
            </p>
            <p className="text-slate-600">
              Tip: Jika Anda hanya copy 8 kolom (tanpa Dropdown_Ke &amp; Nama_Kelas), atur default kelas di bawah lalu tempel datanya.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="paste-default-dd"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Default Dropdown_Ke
              </label>
              <input
                id="paste-default-dd"
                type="number"
                min={1}
                value={defaultDd}
                onChange={(e) => setDefaultDd(Number(e.target.value) || 1)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label
                htmlFor="paste-default-kelas"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Default Nama_Kelas
              </label>
              <input
                id="paste-default-kelas"
                type="text"
                value={defaultKelas}
                onChange={(e) => setDefaultKelas(e.target.value)}
                placeholder="Contoh: VII.A"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label
                htmlFor="paste-mode"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Mode Impor
              </label>
              <select
                id="paste-mode"
                value={mode}
                onChange={(e) => setMode(e.target.value as 'append' | 'replace')}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="append">Tambahkan ke tabel</option>
                <option value="replace">Ganti seluruh baris tabel</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="paste-textarea"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Tempel (Ctrl+V) sel dari Excel di sini:
            </label>
            <textarea
              id="paste-textarea"
              rows={7}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              autoFocus
              placeholder={
                '1\tVII.A\t1\t0123456789\tAhmad Fauzi\t85\t88\t90\t86\t89\n1\tVII.A\t2\t0123456790\tAisyah Putri\t90\t92\t88\t91\t94'
              }
              className="w-full rounded-lg border border-slate-300 p-3 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-slate-50"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs sm:text-sm font-semibold hover:bg-slate-100 transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleProcess}
              className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Proses ke Tabel Nilai_Siswa</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
