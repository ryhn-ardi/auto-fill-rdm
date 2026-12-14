import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  Code2,
  ExternalLink,
  FileSpreadsheet,
  HelpCircle,
  Scale,
} from 'lucide-react';
import { BobotSimulatorTab } from './components/BobotSimulatorTab';
import { EkstrakurikulerTab } from './components/EkstrakurikulerTab';
import { ExcelGeneratorTab } from './components/ExcelGeneratorTab';
import { GuideTab } from './components/GuideTab';
import { ScriptTab } from './components/ScriptTab';
import type { SasRow, SiswaRow, TabId, ToastItem, TplmRow } from './types/rdm';
import {
  DEFAULT_SAS_ROWS,
  DEFAULT_SISWA_ROWS,
  DEFAULT_TPLM_ROWS,
} from './utils/excelHelper';

const STORAGE_KEYS = {
  tplm: 'rdm_hub_tplm_rows_v36',
  sas: 'rdm_hub_sas_rows_v36',
  siswa: 'rdm_hub_siswa_rows_v36',
} as const;

function loadStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T) : fallback;
  } catch {
    return fallback;
  }
}

const NAV_ITEMS: { id: TabId; label: string; icon: typeof Code2 }[] = [
  { id: 'script', label: 'Script v3.6', icon: Code2 },
  { id: 'excel', label: 'Template Excel', icon: FileSpreadsheet },
  { id: 'ekstra', label: 'Ekstrakurikuler', icon: Award },
  { id: 'bobot', label: 'Simulator Bobot', icon: Scale },
  { id: 'guide', label: 'Panduan', icon: HelpCircle },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('script');
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const [tplmRows, setTplmRows] = useState<TplmRow[]>(() =>
    loadStoredJson<TplmRow[]>(STORAGE_KEYS.tplm, DEFAULT_TPLM_ROWS),
  );
  const [sasRows, setSasRows] = useState<SasRow[]>(() =>
    loadStoredJson<SasRow[]>(STORAGE_KEYS.sas, DEFAULT_SAS_ROWS),
  );
  const [siswaRows, setSiswaRows] = useState<SiswaRow[]>(() =>
    loadStoredJson<SiswaRow[]>(STORAGE_KEYS.siswa, DEFAULT_SISWA_ROWS),
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.tplm, JSON.stringify(tplmRows));
    } catch {
      // ignore quota errors
    }
  }, [tplmRows]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.sas, JSON.stringify(sasRows));
    } catch {
      // ignore quota errors
    }
  }, [sasRows]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.siswa, JSON.stringify(siswaRows));
    } catch {
      // ignore quota errors
    }
  }, [siswaRows]);

  const notify = useCallback(
    (message: string, type: 'success' | 'error' = 'success') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, message, type }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3200);
    },
    [],
  );

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Toast Notifications */}
      <div
        aria-live="polite"
        className="fixed top-5 right-5 z-50 flex flex-col gap-2 pointer-events-none max-w-sm"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto px-4 py-3 rounded-lg shadow-lg border text-xs font-semibold flex items-center gap-2 ${
              toast.type === 'error'
                ? 'bg-rose-600 text-white border-rose-500'
                : 'bg-slate-900 text-white border-slate-700'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-100" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            )}
            <span>{toast.message}</span>
          </div>
        ))}
      </div>

      {/* Top Bar Contract: 3 Zones (Wordmark — Nav Links — Primary Action) */}
      <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('script')}
            className="text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer text-left"
          >
            RDM Automation Hub
          </button>

          <nav
            aria-label="Navigasi Utama"
            className="flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`px-3 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors flex items-center gap-1.5 cursor-pointer ${
                    isActive
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <a
            href="https://rdm.mtsnsatukotakediri.sch.id/"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold border border-slate-700 transition-colors whitespace-nowrap shrink-0"
          >
            <span>Buka Portal RDM</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {activeTab === 'script' && <ScriptTab onNotify={notify} />}
        {activeTab === 'excel' && (
          <ExcelGeneratorTab
            tplmRows={tplmRows}
            setTplmRows={setTplmRows}
            sasRows={sasRows}
            setSasRows={setSasRows}
            siswaRows={siswaRows}
            setSiswaRows={setSiswaRows}
            onNotify={notify}
          />
        )}
        {activeTab === 'ekstra' && <EkstrakurikulerTab onNotify={notify} />}
        {activeTab === 'bobot' && <BobotSimulatorTab />}
        {activeTab === 'guide' && <GuideTab />}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-4 px-4 text-center text-xs text-slate-500">
        RDM Automation Hub v3.6 · Alat Bantu Administrasi Nilai Guru MTsN 1 Kota Kediri
      </footer>
    </div>
  );
}
