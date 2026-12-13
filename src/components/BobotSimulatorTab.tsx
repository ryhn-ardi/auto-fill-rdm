import { useState } from 'react';
import { Info } from 'lucide-react';

export function BobotSimulatorTab() {
  const [jtm, setJtm] = useState(2);
  const [bobotSumatif, setBobotSumatif] = useState(4);
  const [bobotSas, setBobotSas] = useState(3);
  const [tp1, setTp1] = useState('82');
  const [tp2, setTp2] = useState('86');
  const [tp3, setTp3] = useState('80');
  const [tp4, setTp4] = useState('88');
  const [sasScore, setSasScore] = useState('85');

  const totalBobot = bobotSumatif + bobotSas;
  const pctSum = totalBobot > 0 ? (bobotSumatif / totalBobot) * 100 : 0;
  const pctSas = totalBobot > 0 ? (bobotSas / totalBobot) * 100 : 0;

  const validTpValues = [tp1, tp2, tp3, tp4]
    .filter((v) => v.trim() !== '' && !Number.isNaN(Number(v)))
    .map(Number);

  const avgTp =
    validTpValues.length > 0
      ? validTpValues.reduce((sum, n) => sum + n, 0) / validTpValues.length
      : 0;
  const numericSas = Number(sasScore) || 0;

  const contribTp = totalBobot > 0 ? (avgTp * bobotSumatif) / totalBobot : 0;
  const contribSas = totalBobot > 0 ? (numericSas * bobotSas) / totalBobot : 0;
  const finalScore = contribTp + contribSas;

  const setPreset = (sumatif: number, sas: number) => {
    setBobotSumatif(sumatif);
    setBobotSas(sas);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Panel Input Parameter Bobot */}
      <section className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-6 flex flex-col justify-between space-y-6">
        <div className="space-y-5">
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              Simulator JTM, Bobot &amp; Nilai Akhir
            </h1>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              Simulasikan proporsi bobot Kurikulum Merdeka sebelum menerapkannya ke seluruh kelas
              lewat tab <strong>Ubah Bobot</strong> di RDM.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label
                htmlFor="sim-jtm"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                Jumlah Jam Tatap Muka (JTM / Minggu)
              </label>
              <div className="flex items-center gap-3">
                <input
                  id="sim-jtm"
                  type="number"
                  min={1}
                  max={20}
                  value={jtm}
                  onChange={(e) => setJtm(Number(e.target.value) || 0)}
                  className="w-24 rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold text-center tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <span className="text-xs text-slate-600">
                  JP per minggu (Contoh: Informatika = <strong className="text-slate-900">2</strong> JP)
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="sim-bobot-sumatif"
                  className="block text-xs font-bold text-indigo-700 mb-1.5"
                >
                  Bobot Sumatif (Harian)
                </label>
                <input
                  id="sim-bobot-sumatif"
                  type="number"
                  min={0}
                  max={100}
                  value={bobotSumatif}
                  onChange={(e) => setBobotSumatif(Number(e.target.value) || 0)}
                  className="w-full rounded-lg border border-indigo-200 bg-indigo-50/40 px-3 py-2.5 text-base font-bold text-indigo-900 text-center tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label
                  htmlFor="sim-bobot-sas"
                  className="block text-xs font-bold text-emerald-700 mb-1.5"
                >
                  Bobot SAS (Akhir Semester)
                </label>
                <input
                  id="sim-bobot-sas"
                  type="number"
                  min={0}
                  max={100}
                  value={bobotSas}
                  onChange={(e) => setBobotSas(Number(e.target.value) || 0)}
                  className="w-full rounded-lg border border-emerald-200 bg-emerald-50/40 px-3 py-2.5 text-base font-bold text-emerald-900 text-center tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            {/* Preset Cepat */}
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPreset(4, 3)}
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
              >
                Default (4 : 3)
              </button>
              <button
                type="button"
                onClick={() => setPreset(2, 1)}
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
              >
                2 : 1 (67% : 33%)
              </button>
              <button
                type="button"
                onClick={() => setPreset(60, 40)}
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
              >
                60% : 40%
              </button>
              <button
                type="button"
                onClick={() => setPreset(70, 30)}
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
              >
                70% : 30%
              </button>
            </div>
          </div>
        </div>

        {/* Visualisasi Progress Bar Persentase */}
        <div className="bg-slate-900 rounded-lg p-4 text-white space-y-3">
          <div className="flex items-center justify-between text-xs font-semibold tabular-nums">
            <span className="text-indigo-300">
              Sumatif: <strong className="text-white text-sm">{pctSum.toFixed(1)}%</strong>
            </span>
            <span className="text-emerald-300">
              SAS: <strong className="text-white text-sm">{pctSas.toFixed(1)}%</strong>
            </span>
          </div>
          <div className="w-full h-3.5 bg-slate-800 rounded-md overflow-hidden flex">
            <div
              style={{ width: `${pctSum}%` }}
              className="bg-indigo-500 h-full transition-all duration-200"
            />
            <div
              style={{ width: `${pctSas}%` }}
              className="bg-emerald-500 h-full transition-all duration-200"
            />
          </div>
          <p className="text-[11px] text-slate-300">
            Rumus RDM:{' '}
            <code className="font-mono text-slate-100">
              ((Rata2_TP × Bobot_Sumatif) + (Nilai_SAS × Bobot_SAS)) ÷ Total_Bobot
            </code>
          </p>
        </div>
      </section>

      {/* Panel Simulasi Perhitungan Nilai Rapor */}
      <section className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6 flex flex-col justify-between space-y-6">
        <div className="space-y-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Simulasi Perhitungan Nilai Akhir Rapor
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Masukkan contoh nilai TP dan SAS siswa untuk melihat hasil akhir RDM.
              </p>
            </div>
            <span className="text-xs font-semibold text-indigo-700 tabular-nums">
              Beban: {jtm} JTM / minggu
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { id: 'sim-tp1', label: 'Nilai TP 1', value: tp1, setter: setTp1 },
              { id: 'sim-tp2', label: 'Nilai TP 2', value: tp2, setter: setTp2 },
              { id: 'sim-tp3', label: 'Nilai TP 3', value: tp3, setter: setTp3 },
              { id: 'sim-tp4', label: 'Nilai TP 4', value: tp4, setter: setTp4 },
            ].map((field) => (
              <div key={field.id}>
                <label
                  htmlFor={field.id}
                  className="block text-[11px] font-semibold text-slate-600 mb-1"
                >
                  {field.label}
                </label>
                <input
                  id={field.id}
                  type="number"
                  min={0}
                  max={100}
                  value={field.value}
                  onChange={(e) => field.setter(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold text-center tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            ))}
            <div className="col-span-2 sm:col-span-1">
              <label
                htmlFor="sim-sas-score"
                className="block text-[11px] font-bold text-emerald-700 mb-1"
              >
                Nilai SAS
              </label>
              <input
                id="sim-sas-score"
                type="number"
                min={0}
                max={100}
                value={sasScore}
                onChange={(e) => setSasScore(e.target.value)}
                className="w-full rounded-lg border border-emerald-300 bg-emerald-50/50 px-3 py-2 text-sm font-bold text-emerald-900 text-center tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Hasil Kalkulasi */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-200">
            <div className="py-2">
              <p className="text-xs text-slate-500 font-medium">Rata-rata Sumatif (TP)</p>
              <p className="text-2xl font-bold text-indigo-700 mt-1 tabular-nums">
                {avgTp.toFixed(2)}
              </p>
              <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                Kontribusi: {contribTp.toFixed(2)} poin
              </p>
            </div>

            <div className="py-2 sm:border-l sm:border-slate-200 sm:pl-4">
              <p className="text-xs text-slate-500 font-medium">Nilai SAS</p>
              <p className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
                {numericSas.toFixed(2)}
              </p>
              <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                Kontribusi: {contribSas.toFixed(2)} poin
              </p>
            </div>

            <div className="rounded-lg bg-slate-900 text-white p-4">
              <p className="text-xs text-slate-300 font-medium">Nilai Akhir Rapor</p>
              <div className="flex items-baseline gap-2.5 mt-1 tabular-nums">
                <p className="text-3xl font-bold text-white">{finalScore.toFixed(2)}</p>
                <span className="text-xs text-emerald-300 font-semibold">
                  Bulat: {Math.round(finalScore)}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Siap cetak rapor RDM</p>
            </div>
          </div>
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3.5 text-xs text-amber-950 flex items-start gap-2.5">
          <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>Tips Multi-Mapel di Panel RDM:</strong> Jika Anda mengajar 2 dropdown mapel
            berbeda (misal Dropdown 1 = 2 JP dan Dropdown 2 = 3 JP), ketik{' '}
            <code className="font-mono bg-white px-1.5 py-0.5 rounded border border-amber-200">
              2, 3
            </code>{' '}
            pada kolom <strong>JTM / Minggu</strong> di panel RDM.
          </p>
        </div>
      </section>
    </div>
  );
}
