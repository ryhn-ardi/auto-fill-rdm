import * as XLSX from 'xlsx';
import type { EkstraPredikat, EkstraSiswaRow } from '../types/rdm';

export const EKSTRA_STORAGE_KEY = 'rdm_web_ekstra_state_v1';

export const PREDIKAT_MAP: Record<EkstraPredikat, string> = {
  A: 'A-Baik Sekali',
  B: 'B-Baik',
  C: 'C-Cukup Baik',
  D: 'D-Kurang Baik',
};

export const normEkstraText = (str: unknown): string =>
  String(str ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();

export function normalisasiKelasEkstra(rawKelas: string): string {
  let kls = normEkstraText(rawKelas);
  kls = kls
    .replace(/^7([\s\-_./]*)/, 'VII.')
    .replace(/^8([\s\-_./]*)/, 'VIII.')
    .replace(/^9([\s\-_./]*)/, 'IX.');
  kls = kls.replace(/^(IX|IV|V?I{1,3})[\s\-_./]+([A-Z0-9]+)$/, '$1.$2');
  return kls;
}

export function ekstrakRomawi(kelasStr: string): string {
  const match = normalisasiKelasEkstra(kelasStr).match(
    /^(IX|IV|V?I{1,3})(?:[^A-Z0-9]|$)/i,
  );
  if (!match) {
    throw new Error(
      `Format kelas harus diawali romawi (contoh: VIII.B), terbaca: "${kelasStr}"`,
    );
  }
  return match[1].toUpperCase();
}

export function normalisasiNilaiEkstra(rawNilai: string): EkstraPredikat | null {
  const val = normEkstraText(rawNilai);
  if (val === 'A' || val === 'B' || val === 'C' || val === 'D') return val;
  if (val.startsWith('A-') || val.startsWith('A ')) return 'A';
  if (val.startsWith('B-') || val.startsWith('B ')) return 'B';
  if (val.startsWith('C-') || val.startsWith('C ')) return 'C';
  if (val.startsWith('D-') || val.startsWith('D ')) return 'D';
  return null;
}

export function parseEkstraExcelBuffer(arrayBuffer: ArrayBuffer): {
  parsed: EkstraSiswaRow[];
  skipped: string[];
} {
  const workbook = XLSX.read(arrayBuffer, { type: 'array' });
  const sheetName = workbook.SheetNames.includes('Data_Siswa')
    ? 'Data_Siswa'
    : workbook.SheetNames[0];

  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
  });

  let headerIdx = -1;
  let colNama = -1;
  let colKelas = -1;
  let colNilai = -1;

  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const rowNorm = rows[i].map((cell) => normEkstraText(cell));
    const idxNama = rowNorm.findIndex(
      (c) =>
        c === 'NAMA' ||
        c === 'NAMA SISWA' ||
        c === 'NAMA LENGKAP SISWA',
    );
    const idxKelas = rowNorm.findIndex(
      (c) => c === 'KELAS' || c === 'ROMBEL',
    );
    const idxNilai = rowNorm.findIndex(
      (c) => c === 'NILAI' || c === 'PREDIKAT',
    );

    const uniqueCols = new Set([idxNama, idxKelas, idxNilai]);
    if (
      idxNama !== -1 &&
      idxKelas !== -1 &&
      idxNilai !== -1 &&
      uniqueCols.size === 3
    ) {
      headerIdx = i;
      colNama = idxNama;
      colKelas = idxKelas;
      colNilai = idxNilai;
      break;
    }
  }

  if (headerIdx === -1) {
    throw new Error(
      'Header kolom "Nama Lengkap Siswa", "Kelas", dan "Nilai" tidak ditemukan.',
    );
  }

  const parsed: EkstraSiswaRow[] = [];
  const skipped: string[] = [];

  for (let r = headerIdx + 1; r < rows.length; r++) {
    const row = rows[r];
    const nama = String(row[colNama] || '')
      .replace(/\s+/g, ' ')
      .trim()
      .toUpperCase();
    const kelasRaw = String(row[colKelas] || '').trim();
    const nilaiRaw = String(row[colNilai] || '').trim();

    if (!nama && !kelasRaw && !nilaiRaw) continue;

    const nilai = normalisasiNilaiEkstra(nilaiRaw);
    if (!nama || !kelasRaw || !nilai) {
      skipped.push(`Baris ${r + 1}`);
      continue;
    }

    const kelas = normalisasiKelasEkstra(kelasRaw);
    ekstrakRomawi(kelas);

    parsed.push({ nama, kelas, nilai });
  }

  if (parsed.length === 0) {
    throw new Error('Tidak ada data siswa valid yang siap di-import.');
  }

  return { parsed, skipped };
}

export function downloadEkstraTemplateExcel(): void {
  const wb = XLSX.utils.book_new();
  const wsData = [
    ['TEMPLATE DATA PESERTA & NILAI EKSTRAKURIKULER (RDM)'],
    [
      'Petunjuk: Isi Nama Lengkap Siswa sesuai RDM, Kelas (contoh: VIII.B), dan Nilai (A / B / C / D).',
    ],
    [],
    ['No', 'Nama Lengkap Siswa', 'Kelas', 'Nilai'],
    [1, 'CONTOH NAMA SISWA', 'VIII.B', 'A'],
  ];
  const ws = XLSX.utils.aoa_to_sheet(wsData);
  ws['!cols'] = [{ wch: 6 }, { wch: 38 }, { wch: 14 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Data_Siswa');
  XLSX.writeFile(wb, 'Template_Ekstrakurikuler_RDM.xlsx');
}

export function exportEkstraExcel(siswaList: EkstraSiswaRow[]): void {
  const wb = XLSX.utils.book_new();
  const rows = siswaList.map((s, idx) => [idx + 1, s.nama, s.kelas, s.nilai]);
  const wsData = [
    ['DATA PESERTA & NILAI EKSTRAKURIKULER (RDM)'],
    ['Siap dimuat melalui tombol "Muat Excel" pada panel Tampermonkey di RDM.'],
    [],
    ['No', 'Nama Lengkap Siswa', 'Kelas', 'Nilai'],
    ...rows,
  ];
  const ws = XLSX.utils.aoa_to_sheet(wsData);
  ws['!cols'] = [{ wch: 6 }, { wch: 38 }, { wch: 14 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Data_Siswa');
  XLSX.writeFile(wb, 'Data_Ekstrakurikuler_RDM.xlsx');
}

export const EKSTRA_USERSCRIPT_CODE = `// ==UserScript==
// @name         RDM Auto Input Ekstrakurikuler (Excel)
// @namespace    http://tampermonkey.net/
// @version      3.6
// @description  Auto-input peserta & nilai ekstrakurikuler dari file Excel langsung di panel web RDM (pasang sekali seperti v3.6)
// @match        https://rdm.mtsnsatukotakediri.sch.id/*
// @require      https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    const DATA_KEY = 'RDM_EKSTRA_EXCEL_DATA';
    const FILE_KEY = 'RDM_EKSTRA_EXCEL_FILE';
    const STATE_KEY = 'RDM_EKSTRA_STATUS';
    const MINIMIZED_KEY = 'RDM_EKSTRA_PANEL_MINIMIZED';

    let isRunning = false;
    let shouldStop = false;
    let keepAliveAudioCtx = null;
    let keepAliveOsc = null;
    let keepAliveGain = null;
    let sleepWorker;
    let sleepSeq = 0;
    const sleepResolvers = new Map();

    function startBackgroundKeepAlive() {
        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;
            if (!keepAliveAudioCtx || keepAliveAudioCtx.state === 'closed') {
                keepAliveAudioCtx = new AudioCtx();
            }
            if (keepAliveAudioCtx.state === 'suspended') {
                keepAliveAudioCtx.resume().catch(() => {});
            }
            if (!keepAliveOsc) {
                keepAliveOsc = keepAliveAudioCtx.createOscillator();
                keepAliveGain = keepAliveAudioCtx.createGain();
                keepAliveGain.gain.value = 0.00001;
                keepAliveOsc.frequency.value = 1;
                keepAliveOsc.connect(keepAliveGain);
                keepAliveGain.connect(keepAliveAudioCtx.destination);
                keepAliveOsc.start();
            }
        } catch (_) {}
    }

    function stopBackgroundKeepAlive() {
        try {
            if (keepAliveOsc) {
                keepAliveOsc.stop();
                keepAliveOsc.disconnect();
                keepAliveOsc = null;
            }
            if (keepAliveGain) {
                keepAliveGain.disconnect();
                keepAliveGain = null;
            }
            if (keepAliveAudioCtx && keepAliveAudioCtx.state !== 'closed') {
                keepAliveAudioCtx.close().catch(() => {});
                keepAliveAudioCtx = null;
            }
        } catch (_) {}
    }

    function ensureSleepWorker() {
        if (sleepWorker !== undefined) return sleepWorker;
        try {
            const code = \`
                self.onmessage = function(e) {
                    const id = e.data.id;
                    const ms = e.data.ms;
                    setTimeout(function() { self.postMessage(id); }, ms);
                };
            \`;
            const blob = new Blob([code], { type: 'application/javascript' });
            const url = URL.createObjectURL(blob);
            const w = new Worker(url);
            w.onmessage = (e) => {
                const cb = sleepResolvers.get(e.data);
                if (cb) {
                    sleepResolvers.delete(e.data);
                    cb();
                }
            };
            w.onerror = () => {
                sleepWorker = null;
                for (const [id, cb] of sleepResolvers.entries()) {
                    sleepResolvers.delete(id);
                    cb();
                }
            };
            URL.revokeObjectURL(url);
            sleepWorker = w;
        } catch (_) {
            sleepWorker = null;
        }
        return sleepWorker;
    }

    const sleep = (ms) => new Promise((resolve) => {
        const w = ensureSleepWorker();
        if (!w) {
            setTimeout(resolve, ms);
            return;
        }
        const id = ++sleepSeq;
        let done = false;
        const finish = () => {
            if (done) return;
            done = true;
            sleepResolvers.delete(id);
            resolve();
        };
        sleepResolvers.set(id, finish);
        try {
            w.postMessage({ id, ms });
            setTimeout(finish, ms + 2500);
        } catch (_) {
            sleepResolvers.delete(id);
            setTimeout(resolve, ms);
        }
    });
    const norm = (str) => String(str ?? '').replace(/\\s+/g, ' ').trim().toUpperCase();

    function normalisasiKelas(rawKelas) {
        let kls = norm(rawKelas);
        kls = kls
            .replace(/^7([\\s\\-_./]*)/, 'VII.')
            .replace(/^8([\\s\\-_./]*)/, 'VIII.')
            .replace(/^9([\\s\\-_./]*)/, 'IX.');
        kls = kls.replace(/^(IX|IV|V?I{1,3})[\\s\\-_./]+([A-Z0-9]+)$/, '$1.$2');
        return kls;
    }

    function ekstrakRomawi(kelasStr) {
        const match = normalisasiKelas(kelasStr).match(/^(IX|IV|V?I{1,3})(?:[^A-Z0-9]|$)/i);
        if (!match) {
            throw new Error(\`Format kelas harus diawali romawi (contoh: VIII.B), terbaca: "\${kelasStr}"\`);
        }
        return match[1].toUpperCase();
    }

    function normalisasiNilai(rawNilai) {
        const val = norm(rawNilai);
        if (['A', 'B', 'C', 'D'].includes(val)) return val;
        if (val.startsWith('A-') || val.startsWith('A ')) return 'A';
        if (val.startsWith('B-') || val.startsWith('B ')) return 'B';
        if (val.startsWith('C-') || val.startsWith('C ')) return 'C';
        if (val.startsWith('D-') || val.startsWith('D ')) return 'D';
        return null;
    }

    function getLoadedSiswa() {
        try {
            const raw = sessionStorage.getItem(DATA_KEY);
            if (!raw) return [];
            const parsed = JSON.parse(raw);
            return Array.isArray(parsed) ? parsed : [];
        } catch (_) {
            return [];
        }
    }

    function parseExcelWorkbook(workbook) {
        const sheetName = workbook.SheetNames.includes('Data_Siswa')
            ? 'Data_Siswa'
            : workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        if (!sheet) throw new Error('Sheet Excel tidak ditemukan');

        const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
        let headerIdx = -1;
        let colNama = -1;
        let colKelas = -1;
        let colNilai = -1;

        for (let i = 0; i < Math.min(rows.length, 15); i++) {
            const rowNorm = rows[i].map((cell) => norm(cell));
            const idxNama = rowNorm.findIndex((c) => c === 'NAMA' || c === 'NAMA SISWA' || c === 'NAMA LENGKAP SISWA');
            const idxKelas = rowNorm.findIndex((c) => c === 'KELAS' || c === 'ROMBEL');
            const idxNilai = rowNorm.findIndex((c) => c === 'NILAI' || c === 'PREDIKAT');

            const uniqueCols = new Set([idxNama, idxKelas, idxNilai]);
            if (idxNama !== -1 && idxKelas !== -1 && idxNilai !== -1 && uniqueCols.size === 3) {
                headerIdx = i;
                colNama = idxNama;
                colKelas = idxKelas;
                colNilai = idxNilai;
                break;
            }
        }

        if (headerIdx === -1) {
            throw new Error('Header "Nama Lengkap Siswa", "Kelas", dan "Nilai" tidak ditemukan');
        }

        const parsed = [];
        let skippedCount = 0;

        for (let r = headerIdx + 1; r < rows.length; r++) {
            const row = rows[r];
            const nama = String(row[colNama] || '').replace(/\\s+/g, ' ').trim().toUpperCase();
            const kelasRaw = String(row[colKelas] || '').trim();
            const nilaiRaw = String(row[colNilai] || '').trim();

            if (!nama && !kelasRaw && !nilaiRaw) continue;

            const nilai = normalisasiNilai(nilaiRaw);
            if (!nama || !kelasRaw || !nilai) {
                skippedCount++;
                continue;
            }

            const kelas = normalisasiKelas(kelasRaw);
            ekstrakRomawi(kelas);
            parsed.push({ nama, kelas, nilai });
        }

        if (parsed.length === 0) {
            throw new Error('Tidak ada data siswa valid di file Excel');
        }

        return { parsed, skippedCount };
    }

    async function waitFor(fn, timeout = 15000, interval = 250) {
        const start = Date.now();
        while (Date.now() - start < timeout) {
            if (shouldStop) throw new Error('Dibatalkan oleh pengguna');
            const res = fn();
            if (res) return res;
            await sleep(interval);
        }
        throw new Error('Timeout menunggu elemen RDM.');
    }

    async function tungguLoadingRDM() {
        await sleep(400);
        await waitFor(() => !document.querySelector('.blockUI.blockOverlay'), 20000, 250);
        for (let i = 0; i < 6; i++) {
            if (shouldStop) return;
            const okBtn = document.querySelector('.swal2-container .swal2-confirm');
            if (okBtn && okBtn.offsetParent !== null) {
                okBtn.click();
                await sleep(400);
                break;
            }
            await sleep(200);
        }
    }

    function getActiveModal() {
        return Array.from(document.querySelectorAll('.modal')).find(
            (m) => m.classList.contains('in') || m.classList.contains('show') || getComputedStyle(m).display !== 'none'
        );
    }

    function getMainTable() {
        const form = document.querySelector('form[ng-submit="simpanExtra()"]');
        return form ? form.querySelector('table') : null;
    }

    function setAngularSelect(selectEl, targetText) {
        if (!selectEl) return false;
        const target = norm(targetText);
        const opts = Array.from(selectEl.options).filter(
            (o) => o.value !== '' && !o.value.includes('?') && norm(o.textContent) !== '-PILIH-'
        );
        let found = opts.find((o) => norm(o.textContent) === target || norm(o.value).endsWith(':' + target));
        if (!found) {
            found = opts.find((o) => norm(o.textContent).startsWith(target + '-') || norm(o.textContent).startsWith(target + ' -'));
        }
        if (!found) return false;

        selectEl.selectedIndex = found.index;
        selectEl.value = found.value;
        selectEl.dispatchEvent(new Event('change', { bubbles: true }));
        if (window.jQuery) window.jQuery(selectEl).val(found.value).trigger('change');
        if (window.angular) {
            try {
                const ngEl = window.angular.element(selectEl);
                ngEl.triggerHandler('change');
                const scope = ngEl.scope();
                if (scope && !scope.$$phase) scope.$apply();
            } catch (e) {}
        }
        return selectEl.value === found.value;
    }

    function filterTabelModal(modal, keyword) {
        const table = modal.querySelector('table');
        const input = modal.querySelector('.dataTables_filter input, input[type="search"]');
        if (input) {
            input.value = keyword;
            input.dispatchEvent(new Event('input', { bubbles: true }));
            input.dispatchEvent(new Event('keyup', { bubbles: true }));
        }
        if (window.jQuery && table && window.jQuery.fn.DataTable && window.jQuery.fn.DataTable.isDataTable(table)) {
            try { window.jQuery(table).DataTable().search(keyword).draw(false); } catch (e) {}
        }
    }

    function centangBarisModal(tr) {
        const cb = tr.querySelector('input[type="checkbox"]');
        if (!cb) return false;
        if (!cb.checked) cb.click();
        if (window.angular) {
            try {
                const ngEl = window.angular.element(cb);
                const ngModel = ngEl.controller('ngModel');
                const scope = ngEl.scope();
                if (ngModel && ngModel.$viewValue !== 1) { ngModel.$setViewValue(1); ngModel.$render(); }
                if (scope && scope.tr) scope.tr.select = 1;
                if (scope && !scope.$$phase) scope.$apply();
            } catch (e) {}
        }
        return cb.checked === true;
    }

    async function jalankanAutoEkstra(dataSiswa, updateStatus) {
        if (!location.hash.includes('#!/ekstra/')) {
            updateStatus('Buka menu Ekstrakurikuler di RDM terlebih dahulu!');
            return false;
        }
        if (!dataSiswa || dataSiswa.length === 0) {
            updateStatus('Muat file Excel terlebih dahulu!');
            return false;
        }

        const grupKelas = {};
        for (const s of dataSiswa) {
            const k = norm(s.kelas);
            if (!grupKelas[k]) grupKelas[k] = [];
            grupKelas[k].push(s);
        }

        const kelasKeys = Object.keys(grupKelas);
        for (let i = 0; i < kelasKeys.length; i++) {
            if (shouldStop) throw new Error('Dibatalkan oleh pengguna');

            const namaKelas = kelasKeys[i];
            const list = grupKelas[namaKelas];
            const romawi = ekstrakRomawi(namaKelas);
            const tag = \`[\${i + 1}/\${kelasKeys.length} | \${namaKelas}]\`;

            updateStatus(\`\${tag} Memilih tingkat & kelas...\`);
            const selTingkat = await waitFor(() => document.querySelector('select[ng-model="selectData.tingkat_id"]'));
            setAngularSelect(selTingkat, romawi);
            await sleep(500);

            const selKelas = await waitFor(() => document.querySelector('select[ng-model="selectData.kelas_id"]'));
            await waitFor(() => Array.from(selKelas.options).some((o) => norm(o.textContent) === namaKelas));
            setAngularSelect(selKelas, namaKelas);
            await tungguLoadingRDM();

            if (shouldStop) throw new Error('Dibatalkan oleh pengguna');

            const mainTbl = getMainTable();
            const existingRows = mainTbl ? Array.from(mainTbl.querySelectorAll('tbody tr')).map((r) => norm(r.textContent)) : [];
            const perluTambah = list.filter((s) => !existingRows.some((txt) => txt.includes(norm(s.nama))));

            if (perluTambah.length > 0) {
                updateStatus(\`\${tag} Menambah \${perluTambah.length} siswa baru...\`);
                const btnTambah = await waitFor(() => document.querySelector('button[ng-click="tambahsiswapilihan()"]'));
                btnTambah.click();

                const modal = await waitFor(() => {
                    const m = getActiveModal();
                    if (!m) return null;
                    const rows = m.querySelectorAll('tbody tr');
                    return rows.length > 0 && !rows[0].querySelector('.dataTables_empty') ? m : null;
                });
                await sleep(400);

                let checked = 0;
                for (const s of perluTambah) {
                    if (shouldStop) throw new Error('Dibatalkan oleh pengguna');
                    filterTabelModal(modal, s.nama);
                    await sleep(300);
                    const tr = Array.from(modal.querySelectorAll('tbody tr')).find(
                        (r) => !r.querySelector('.dataTables_empty') && norm(r.textContent).includes(norm(s.nama))
                    );
                    if (tr && centangBarisModal(tr)) checked++;
                    await sleep(200);
                }
                filterTabelModal(modal, '');
                await sleep(300);

                if (checked > 0) {
                    const btnSave = modal.querySelector('button[type="submit"]');
                    btnSave.click();
                    await waitFor(() => !getActiveModal());
                    await tungguLoadingRDM();
                    await sleep(700);
                }
            }

            updateStatus(\`\${tag} Mengisi predikat nilai...\`);
            const tblReady = await waitFor(() => {
                const t = getMainTable();
                if (!t) return null;
                const rows = Array.from(t.querySelectorAll('tbody tr'));
                return list.some((s) => rows.some((r) => norm(r.textContent).includes(norm(s.nama)))) ? t : null;
            });

            const rows = Array.from(tblReady.querySelectorAll('tbody tr'));
            let graded = 0;
            for (const s of list) {
                const tr = rows.find((r) => norm(r.textContent).includes(norm(s.nama)));
                if (!tr) continue;
                const sel = tr.querySelector('select');
                if (sel && setAngularSelect(sel, s.nilai)) graded++;
            }

            if (graded > 0) {
                updateStatus(\`\${tag} Menyimpan (\${graded} siswa)...\`);
                const form = document.querySelector('form[ng-submit="simpanExtra()"]');
                const btnSimpan = form?.querySelector('.card-footer button[type="submit"]') ||
                    Array.from(form?.querySelectorAll('button[type="submit"]') || []).pop();
                if (btnSimpan) {
                    btnSimpan.scrollIntoView({ block: 'center' });
                    await sleep(350);
                    btnSimpan.click();
                    await tungguLoadingRDM();
                }
            }
        }

        return true;
    }

    function initPanel() {
        if (document.getElementById('rdm-ekstra-panel')) return;

        const panel = document.createElement('div');
        panel.id = 'rdm-ekstra-panel';
        panel.style.cssText = 'position:fixed;bottom:16px;right:344px;z-index:99998;background:#1e293b;color:#fff;padding:10px 12px;border-radius:8px;box-shadow:0 4px 12px rgba(0,0,0,0.35);font-family:sans-serif;font-size:12px;width:276px;';
        panel.innerHTML = \`
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                <span style="font-weight:bold;">🏅 RDM Ekstra v3.6</span>
                <div style="display:flex;gap:4px;">
                    <button id="rdm-eks-stop" title="Hentikan & Reset" style="background:#475569;color:#fff;border:none;padding:3px 7px;border-radius:4px;cursor:pointer;font-size:11px;">⏹ Reset</button>
                    <button id="rdm-eks-toggle" title="Kecilkan / Buka Panel" style="background:#334155;color:#cbd5e1;border:none;padding:3px 7px;border-radius:4px;cursor:pointer;font-size:11px;">—</button>
                </div>
            </div>
            <div id="rdm-eks-body" style="margin-top:7px;">
                <div id="rdm-eks-status" style="margin-bottom:6px;color:#cbd5e1;min-height:16px;font-size:11.5px;">Status: Siap</div>
                <div id="rdm-eks-info" style="font-size:11px;color:#93c5fd;margin-bottom:7px;">Belum ada file Excel dimuat</div>
                <input type="file" id="rdm-eks-file" accept=".xlsx,.xls,.csv" style="display:none;" />
                <div style="display:flex;gap:6px;">
                    <button id="rdm-eks-btn-excel" style="flex:1;background:#0d9488;color:#fff;border:none;padding:6px 8px;border-radius:4px;cursor:pointer;font-weight:bold;font-size:11.5px;">📂 Muat Excel</button>
                    <button id="rdm-eks-btn-start" style="flex:1;background:#16a34a;color:#fff;border:none;padding:6px 8px;border-radius:4px;cursor:pointer;font-weight:bold;font-size:11.5px;">▶ Mulai Input</button>
                </div>
            </div>
        \`;
        document.body.appendChild(panel);

        const bodyEl = document.getElementById('rdm-eks-body');
        const toggleBtn = document.getElementById('rdm-eks-toggle');
        const statusEl = document.getElementById('rdm-eks-status');
        const infoEl = document.getElementById('rdm-eks-info');
        const fileInput = document.getElementById('rdm-eks-file');
        const btnExcel = document.getElementById('rdm-eks-btn-excel');
        const btnStart = document.getElementById('rdm-eks-btn-start');
        const btnStop = document.getElementById('rdm-eks-stop');

        function updateStatus(msg) {
            if (statusEl) statusEl.innerText = msg;
        }

        function updateExcelInfo() {
            const list = getLoadedSiswa();
            const fileName = sessionStorage.getItem(FILE_KEY) || '';
            if (list.length === 0) {
                infoEl.innerText = 'Belum ada file Excel dimuat';
                infoEl.style.color = '#93c5fd';
            } else {
                const kelasCount = new Set(list.map((s) => s.kelas)).size;
                infoEl.innerText = \`Excel: \${list.length} siswa | \${kelasCount} kelas\${fileName ? ' (' + fileName + ')' : ''}\`;
                infoEl.style.color = '#86efac';
            }
        }

        function applyMinimizedState() {
            const isMin = sessionStorage.getItem(MINIMIZED_KEY) === '1';
            bodyEl.style.display = isMin ? 'none' : 'block';
            toggleBtn.innerText = isMin ? '+' : '—';
        }

        toggleBtn.onclick = () => {
            const nextMin = sessionStorage.getItem(MINIMIZED_KEY) === '1' ? '0' : '1';
            sessionStorage.setItem(MINIMIZED_KEY, nextMin);
            applyMinimizedState();
        };

        btnExcel.onclick = () => {
            if (typeof XLSX === 'undefined') {
                updateStatus('Error: Library Excel belum termuat');
                return;
            }
            fileInput.value = '';
            fileInput.click();
        };

        fileInput.onchange = (e) => {
            const file = e.target.files?.[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = (evt) => {
                try {
                    const data = new Uint8Array(evt.target.result);
                    const workbook = XLSX.read(data, { type: 'array' });
                    const { parsed, skippedCount } = parseExcelWorkbook(workbook);

                    sessionStorage.setItem(DATA_KEY, JSON.stringify(parsed));
                    sessionStorage.setItem(FILE_KEY, file.name);
                    sessionStorage.setItem(STATE_KEY, 'IDLE');
                    updateExcelInfo();
                    updateStatus(
                        skippedCount > 0
                            ? \`Muat \${parsed.length} siswa (\${skippedCount} dilewati)\`
                            : \`Berhasil muat: \${file.name}\`
                    );
                } catch (err) {
                    console.error('[RDM Ekstra Excel Error]', err);
                    updateStatus(\`Gagal baca Excel: \${err.message}\`);
                }
            };
            reader.readAsArrayBuffer(file);
        };

        btnStart.onclick = async () => {
            if (isRunning) return;
            const list = getLoadedSiswa();
            if (list.length === 0) {
                updateStatus('Muat file Excel terlebih dahulu!');
                return;
            }

            isRunning = true;
            shouldStop = false;
            btnStart.disabled = true;
            btnExcel.disabled = true;
            sessionStorage.setItem(STATE_KEY, 'RUNNING');
            startBackgroundKeepAlive();

            try {
                const ok = await jalankanAutoEkstra(list, updateStatus);
                if (ok) {
                    sessionStorage.setItem(STATE_KEY, 'DONE');
                    updateStatus('Status: Semua kelas ekstrakurikuler selesai ✔');
                } else {
                    sessionStorage.setItem(STATE_KEY, 'IDLE');
                }
            } catch (err) {
                sessionStorage.setItem(STATE_KEY, 'IDLE');
                updateStatus(shouldStop ? 'Status: Dihentikan oleh pengguna' : \`Error: \${err.message}\`);
            } finally {
                stopBackgroundKeepAlive();
                isRunning = false;
                btnStart.disabled = false;
                btnExcel.disabled = false;
            }
        };

        btnStop.onclick = () => {
            if (isRunning) {
                shouldStop = true;
                updateStatus('Menghentikan proses...');
            } else {
                sessionStorage.setItem(STATE_KEY, 'IDLE');
                updateStatus('Status: Siap');
            }
        };

        applyMinimizedState();
        updateExcelInfo();
        const savedState = sessionStorage.getItem(STATE_KEY);
        if (savedState === 'DONE') updateStatus('Status: Semua kelas ekstrakurikuler selesai ✔');
    }

    setTimeout(initPanel, 800);
})();`;
