import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { ALL_VII, ALL_VIII, normClassSimple } from '../utils/excelHelper';

interface KelasPickerModalProps {
  open: boolean;
  initialValue: string;
  onClose: () => void;
  onApply: (joinedClasses: string) => void;
}

export function KelasPickerModal({
  open,
  initialValue,
  onClose,
  onApply,
}: KelasPickerModalProps) {
  const [selected, setSelected] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!open) return;
    const existingNorms = new Set(
      String(initialValue || '')
        .split(/[,;]+/)
        .map(normClassSimple)
        .filter(Boolean),
    );
    const next = new Set<string>();
    [...ALL_VII, ...ALL_VIII].forEach((label) => {
      if (existingNorms.has(normClassSimple(label))) {
        next.add(label);
      }
    });
    setSelected(next);
  }, [open, initialValue]);

  if (!open) return null;

  const toggleSingle = (kelas: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(kelas)) next.delete(kelas);
      else next.add(kelas);
      return next;
    });
  };

  const toggleGroup = (list: string[]) => {
    setSelected((prev) => {
      const next = new Set(prev);
      const allSelected = list.every((k) => next.has(k));
      list.forEach((k) => {
        if (allSelected) next.delete(k);
        else next.add(k);
      });
      return next;
    });
  };

  const handleApply = () => {
    const ordered = [...ALL_VII, ...ALL_VIII].filter((k) => selected.has(k));
    onApply(ordered.join(', '));
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kelas-picker-title"
    >
      <div className="bg-white rounded-xl border border-slate-200 w-full max-w-lg overflow-hidden shadow-2xl">
        <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between">
          <h3 id="kelas-picker-title" className="font-bold text-sm">
            Pilih Cepat Kelas (VII.A–VII.L &amp; VIII.A–VIII.L)
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pemilih kelas"
            className="text-slate-400 hover:text-white rounded-lg p-1 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => toggleGroup(ALL_VII)}
              className="px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-semibold hover:bg-indigo-100 transition-colors cursor-pointer"
            >
              Pilih/Batal VII.A–VII.L
            </button>
            <button
              type="button"
              onClick={() => toggleGroup(ALL_VIII)}
              className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold hover:bg-emerald-100 transition-colors cursor-pointer"
            >
              Pilih/Batal VIII.A–VIII.L
            </button>
            <button
              type="button"
              onClick={() => setSelected(new Set())}
              className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200 transition-colors cursor-pointer"
            >
              Reset
            </button>
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-600 mb-1.5">Kelas VII</p>
            <div className="grid grid-cols-6 gap-1.5">
              {ALL_VII.map((k) => {
                const active = selected.has(k);
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => toggleSingle(k)}
                    className={`py-2 px-1 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {k}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-600 mb-1.5">Kelas VIII</p>
            <div className="grid grid-cols-6 gap-1.5">
              {ALL_VIII.map((k) => {
                const active = selected.has(k);
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => toggleSingle(k)}
                    className={`py-2 px-1 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {k}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-200">
            <span className="text-xs text-slate-500 tabular-nums">
              {selected.size} kelas dipilih
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleApply}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Terapkan Kelas Terpilih
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
