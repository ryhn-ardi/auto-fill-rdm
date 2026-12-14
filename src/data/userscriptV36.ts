export const USERSCRIPT_V36_CODE = `// ==UserScript==
// @name         RDM Auto Input, Batch Delete & Bobot (Excel)
// @namespace    http://tampermonkey.net/
// @version      3.6
// @description  Auto-input Sumatif & SAS murni dari sheet Nilai_Siswa, batch delete 7A-8L, dan ubah JTM + bobot semua kelas
// @match        https://rdm.mtsnsatukotakediri.sch.id/*
// @require      https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    const STATE_KEY = 'RDM_AUTO_MULTI_STATUS';
    const MODE_KEY = 'RDM_AUTO_ACTIVE_MODE';
    const TAB_KEY = 'RDM_AUTO_ACTIVE_TAB';
    const CLASS_IDX_KEY = 'RDM_AUTO_CLASS_IDX';
    const EXCEL_DATA_KEY = 'RDM_AUTO_EXCEL_DATA';
    const BOBOT_PLAN_KEY = 'RDM_AUTO_BOBOT_PLAN';
    const BOBOT_CFG_KEY = 'RDM_AUTO_BOBOT_CFG';
    const KIRIM_PLAN_KEY = 'RDM_AUTO_KIRIM_PLAN';
    const KIRIM_CFG_KEY = 'RDM_AUTO_KIRIM_CFG';
    const DEL_CHECKED_KEY = 'RDM_AUTO_DEL_CHECKED';
    const DEL_CFG_KEY = 'RDM_AUTO_DEL_CFG';
    const SAS_DONE_KEY = 'RDM_AUTO_SAS_DONE';
    const SUMATIF_SCANNED_KEY = 'RDM_AUTO_SUMATIF_SCANNED';
    const DELETE_DONE_KEY = 'RDM_AUTO_DELETE_DONE';
    const MINIMIZED_KEY = 'RDM_AUTO_PANEL_MINIMIZED';

    const KELAS_7_LIST = ['7A', '7B', '7C', '7D', '7E', '7F', '7G', '7H', '7I', '7J', '7K', '7L'];
    const KELAS_8_LIST = ['8A', '8B', '8C', '8D', '8E', '8F', '8G', '8H', '8I', '8J', '8K', '8L'];

    let activePaket = null;
    let lastActionKey = '';
    let lastActionTime = 0;
    let lastPopupClickTime = 0;
    let lastRowCount = 0;
    let stableTicks = 0;
    let isProcessingForm = false;
    let justSubmittedForm = false;
    let lastSavedStage = null;
    let sasClickTime = 0;
    let activeSasSaveBtn = null;
    let bobotClickTime = 0;
    let activeBobotSaveBtn = null;
    let bobotReadyTicks = 0;
    let kirimClickTime = 0;
    let activeKirimBtn = null;
    let kirimReadyTicks = 0;
    let waitVerifyStart = 0;
    let postProcessWaitUntil = 0;
    let isSwitchingClass = false;
    let hashBeforeSwitch = '';
    let tableWaitStart = 0;
    let keepAliveAudioCtx = null;
    let keepAliveOsc = null;
    let keepAliveGain = null;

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

    function startWorkerInterval(fn, ms) {
        let fallbackTimer = null;
        let workerTicked = false;
        try {
            const code = \`setInterval(() => self.postMessage('tick'), \${ms});\`;
            const blob = new Blob([code], { type: 'application/javascript' });
            const url = URL.createObjectURL(blob);
            const worker = new Worker(url);
            worker.onmessage = () => {
                workerTicked = true;
                fn();
            };
            worker.onerror = () => {
                if (!fallbackTimer) fallbackTimer = setInterval(fn, ms);
                try { worker.terminate(); } catch (_) {}
            };
            setTimeout(() => {
                if (!workerTicked && !fallbackTimer) {
                    fallbackTimer = setInterval(fn, ms);
                }
            }, ms * 4);
            URL.revokeObjectURL(url);
            return worker;
        } catch (_) {
            fallbackTimer = setInterval(fn, ms);
            return null;
        }
    }

    const getState = () => sessionStorage.getItem(STATE_KEY) || 'IDLE';
    const setState = (val) => {
        sessionStorage.setItem(STATE_KEY, val);
        if (val === 'RUNNING') {
            startBackgroundKeepAlive();
        } else {
            stopBackgroundKeepAlive();
        }
        updatePanelUI();
    };

    const getActiveMode = () => sessionStorage.getItem(MODE_KEY) || 'PLAN';
    const setActiveMode = (val) => sessionStorage.setItem(MODE_KEY, val);

    const getActiveTab = () => sessionStorage.getItem(TAB_KEY) || 'NILAI';
    const setActiveTab = (val) => {
        sessionStorage.setItem(TAB_KEY, val);
        applyTabVisibility();
    };

    const origWindowConfirm = window.confirm;
    window.confirm = function (msg) {
        if (getState() === 'RUNNING') {
            return true;
        }
        return origWindowConfirm.apply(this, arguments);
    };

    function normalizeKelas(str) {
        return String(str || '')
            .toUpperCase()
            .replace(/^VIII\\b/, '8')
            .replace(/^VII\\b/, '7')
            .replace(/^IX\\b/, '9')
            .replace(/[^A-Z0-9]/g, '');
    }

    function formatDisplayKelas(norm) {
        if (/^7([A-Z])$/.test(norm)) return \`VII.\${norm.slice(1)}\`;
        if (/^8([A-Z])$/.test(norm)) return \`VIII.\${norm.slice(1)}\`;
        if (/^9([A-Z])$/.test(norm)) return \`IX.\${norm.slice(1)}\`;
        return norm;
    }

    function normalizeTpToken(val) {
        const s = String(val || '').trim().toUpperCase();
        if (s === 'SEMUA' || s === 'ALL' || s === '*') return 'SEMUA';
        return /^\\d+$/.test(s) ? String(parseInt(s, 10)) : String(val || '').trim();
    }

    function splitTokens(rawStr) {
        return String(rawStr || '')
            .split(/[,;]+/)
            .map(s => s.trim())
            .filter(Boolean);
    }

    function isTpSudahAda(daftarTersimpan, targetTp) {
        const target = normalizeTpToken(targetTp);
        return daftarTersimpan.some(item => normalizeTpToken(item) === target);
    }

    function getPlan() {
        try {
            const raw = sessionStorage.getItem(EXCEL_DATA_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch (_) {}
        return [];
    }

    function getBobotPlan() {
        try {
            const raw = sessionStorage.getItem(BOBOT_PLAN_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch (_) {}
        return [];
    }

    function getBobotConfig() {
        try {
            const raw = sessionStorage.getItem(BOBOT_CFG_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && parsed.sumatif !== undefined && parsed.sas !== undefined) {
                    return {
                        jtm: parsed.jtm !== undefined ? String(parsed.jtm) : '2',
                        sumatif: String(parsed.sumatif),
                        sas: String(parsed.sas),
                        target: String(parsed.target || 'SEMUA')
                    };
                }
            }
        } catch (_) {}
        return { jtm: '2', sumatif: '4', sas: '3', target: 'SEMUA' };
    }

    function getKirimPlan() {
        try {
            const raw = sessionStorage.getItem(KIRIM_PLAN_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch (_) {}
        return [];
    }

    function getKirimConfig() {
        try {
            const raw = sessionStorage.getItem(KIRIM_CFG_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed) {
                    return {
                        dropdowns: Array.isArray(parsed.dropdowns) ? parsed.dropdowns.map(Number).filter(n => !Number.isNaN(n)) : null,
                        target: String(parsed.target || 'SEMUA')
                    };
                }
            }
        } catch (_) {}
        return { dropdowns: null, target: 'SEMUA' };
    }

    function getSavedDelChecked() {
        try {
            const raw = sessionStorage.getItem(DEL_CHECKED_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) return parsed;
            }
        } catch (_) {}
        return ['7A', '7B', '7C'];
    }

    function getSavedDelConfig() {
        try {
            const raw = sessionStorage.getItem(DEL_CFG_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed) {
                    return {
                        dd: String(parsed.dd || 'AUTO'),
                        tp: String(parsed.tp || '1, 2')
                    };
                }
            }
        } catch (_) {}
        return { dd: 'AUTO', tp: '1, 2' };
    }

    function getJsonMap(key) {
        try {
            return JSON.parse(sessionStorage.getItem(key) || '{}');
        } catch (_) {
            return {};
        }
    }

    function setJsonMapFlag(key, mapKey) {
        const map = getJsonMap(key);
        map[mapKey] = true;
        sessionStorage.setItem(key, JSON.stringify(map));
    }

    const getCompletedSas = () => getJsonMap(SAS_DONE_KEY);
    const markSasCompleted = (classKey) => setJsonMapFlag(SAS_DONE_KEY, classKey);
    const getScannedSumatif = () => getJsonMap(SUMATIF_SCANNED_KEY);
    const markSumatifScanned = (classKey) => setJsonMapFlag(SUMATIF_SCANNED_KEY, classKey);
    const getCompletedDeletes = () => getJsonMap(DELETE_DONE_KEY);
    const markDeleteCompleted = (delKey) => setJsonMapFlag(DELETE_DONE_KEY, delKey);

    function clearProgressFlags() {
        sessionStorage.removeItem(SAS_DONE_KEY);
        sessionStorage.removeItem(SUMATIF_SCANNED_KEY);
        sessionStorage.removeItem(DELETE_DONE_KEY);
    }

    const getClassIdx = () => {
        const idx = parseInt(sessionStorage.getItem(CLASS_IDX_KEY) || '0', 10);
        return Number.isNaN(idx) ? 0 : idx;
    };
    const setClassIdx = (idx) => sessionStorage.setItem(CLASS_IDX_KEY, String(idx));

    function setNativeNgValue(el, val) {
        if (!el) return;
        const strVal = String(val);
        el.value = strVal;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
    }

    function smartClick(el, key, label) {
        if (!el) return false;
        const now = Date.now();
        if (lastActionKey === key && now - lastActionTime < 1200) return false;
        lastActionKey = key;
        lastActionTime = now;
        updateStatusText(label);
        el.click();
        return true;
    }

    function isElementVisible(el) {
        if (!el) return false;
        if (el.classList.contains('ng-hide')) return false;
        const style = getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden') return false;
        return el.getClientRects().length > 0;
    }

    function findPositiveDialogButton(rootEl) {
        const byClass = rootEl.querySelector('button.swal2-confirm, button.confirm');
        if (byClass && isElementVisible(byClass) && !byClass.disabled) return byClass;

        const buttons = Array.from(rootEl.querySelectorAll('button, a.btn, input[type="button"], input[type="submit"]'));
        return buttons.find(btn => {
            if (!isElementVisible(btn) || btn.disabled) return false;
            const txt = (btn.innerText || btn.value || '').replace(/\\s+/g, ' ').trim();
            if (/^(tidak|batal|no|cancel|tutup|close)\\b/i.test(txt)) return false;
            return /^(ya|yes|hapus|ok|lanjut|setuju|kirim)\\b/i.test(txt);
        }) || null;
    }

    function handleOverlayDanPopup() {
        const now = Date.now();

        const swalEl = document.querySelector('.swal2-container, .sweet-alert');
        if (isElementVisible(swalEl)) {
            const isToast = swalEl.classList.contains('swal2-toast-shown') || Boolean(swalEl.querySelector('.swal2-toast'));
            if (!isToast) {
                const text = (swalEl.innerText || '').toLowerCase();
                const isLoading = text.includes('harap bersabar') || text.includes('sedang memproses') || Boolean(swalEl.querySelector('.swal2-loading'));
                if (!isLoading) {
                    const confirmBtn = findPositiveDialogButton(swalEl);
                    if (confirmBtn && now - lastPopupClickTime > 600) {
                        lastPopupClickTime = now;
                        updateStatusText('Konfirmasi popup -> Klik Ya...');
                        confirmBtn.click();
                    }
                }
                return true;
            }
        }

        const dialogModals = Array.from(document.querySelectorAll('.modal.show, .modal.in, .bootbox.modal, [role="dialog"]'))
            .filter(m => isElementVisible(m) && !m.classList.contains('edit-modal') && !m.closest('#rdm-auto-panel'));

        for (const dlg of dialogModals) {
            const text = (dlg.innerText || '').toLowerCase();
            if (/yakin|hapus|konfirmasi|delete|menghapus|kirim|mengirim|batal/i.test(text)) {
                const confirmBtn = findPositiveDialogButton(dlg);
                if (confirmBtn && now - lastPopupClickTime > 600) {
                    lastPopupClickTime = now;
                    updateStatusText('Konfirmasi popup -> Klik Ya...');
                    confirmBtn.click();
                }
                return true;
            }
        }

        const visibleText = (document.body.innerText || '').toLowerCase();
        if (visibleText.includes('harap bersabar') || visibleText.includes('sedang memproses data')) {
            return true;
        }

        const blockOverlays = Array.from(document.querySelectorAll('.blockUI, .blockOverlay'));
        return blockOverlays.some(el => isElementVisible(el));
    }

    function scanAllSidebarClasses() {
        const dropdowns = Array.from(document.querySelectorAll('#sidebar .c-sidebar-nav-dropdown'));
        const classes = [];

        dropdowns.forEach((dd, idx) => {
            const links = Array.from(dd.querySelectorAll('a[ui-sref*="kelas.beranda"]'));
            if (links.length === 0) return;

            const toggle = dd.querySelector('.c-sidebar-nav-dropdown-toggle');
            const mapel = toggle ? toggle.innerText.replace(/\\s+/g, ' ').trim() : \`Dropdown \${idx + 1}\`;

            links.forEach(a => {
                const span = a.querySelector('span[ng-bind="kls.nama_kelas"]');
                const label = (span ? span.innerText : a.innerText).trim();
                if (!label) return;
                classes.push({
                    dropdown: idx + 1,
                    mapel,
                    label,
                    normKelas: normalizeKelas(label)
                });
            });
        });

        return classes;
    }

    function scanSidebarDropdowns() {
        const dropdowns = Array.from(document.querySelectorAll('#sidebar .c-sidebar-nav-dropdown'));
        const list = [];

        dropdowns.forEach((dd, idx) => {
            const links = Array.from(dd.querySelectorAll('a[ui-sref*="kelas.beranda"]'));
            if (links.length === 0) return;

            const toggle = dd.querySelector('.c-sidebar-nav-dropdown-toggle');
            const mapel = toggle ? toggle.innerText.replace(/\\s+/g, ' ').trim() : \`Dropdown \${idx + 1}\`;
            list.push({
                dropdown: idx + 1,
                mapel,
                classCount: links.length
            });
        });

        return list;
    }

    function findPenilaianActionState() {
        const candidates = Array.from(document.querySelectorAll('button, a.btn, input[type="button"], input[type="submit"]'))
            .filter(el => isElementVisible(el) && !el.closest('#rdm-auto-panel') && !el.closest('#rdm-ekstra-panel'));

        const hasPenilaianHeader = candidates.some(el => {
            const txt = (el.innerText || el.value || '').replace(/\\s+/g, ' ').trim();
            return /\\b(sumatif|sas|pas)\\b/i.test(txt);
        });

        const batalBtn = candidates.find(el => {
            if (el.disabled || el.classList.contains('disabled')) return false;
            const txt = (el.innerText || el.value || '').replace(/\\s+/g, ' ').trim();
            const ngClick = el.getAttribute('ng-click') || '';
            if (/\\bbatal\\s*kirim\\b/i.test(txt)) return true;
            return /batal/i.test(ngClick) && /kirim/i.test(ngClick + ' ' + txt);
        }) || null;

        const alreadySentBadge = Boolean(batalBtn) || candidates.some(el => {
            const txt = (el.innerText || el.value || '').replace(/\\s+/g, ' ').trim();
            return /\\bsudah\\s*(di)?kirim\\b|\\bterkirim\\b/i.test(txt);
        });

        const kirimBtn = candidates.find(el => {
            if (el.disabled || el.classList.contains('disabled')) return false;
            const txt = (el.innerText || el.value || '').replace(/\\s+/g, ' ').trim();
            if (/batal|cancel|sumatif|sas|pas|hapus|delete|excel|print|copy/i.test(txt)) return false;
            if (/^kirim(\\s+nilai)?$/i.test(txt)) return true;
            const ngClick = el.getAttribute('ng-click') || '';
            return /kirim/i.test(ngClick) && /\\bkirim\\b/i.test(txt);
        }) || null;

        return { hasPenilaianHeader, kirimBtn, batalBtn, alreadySentBadge };
    }

    function findSidebarClassLink(kelasObj) {
        const dropdowns = Array.from(document.querySelectorAll('#sidebar .c-sidebar-nav-dropdown'));
        const targetDropdown = dropdowns[kelasObj.dropdown - 1];
        if (!targetDropdown) return { targetDropdown: null, linkKelas: null };

        const linkKelas = Array.from(targetDropdown.querySelectorAll('a[ui-sref*="kelas.beranda"]'))
            .find(a => {
                const span = a.querySelector('span[ng-bind="kls.nama_kelas"]');
                const text = span ? span.innerText.trim() : a.innerText.trim();
                return normalizeKelas(text) === kelasObj.normKelas;
            }) || null;

        return { targetDropdown, linkKelas };
    }

    function isCurrentClassActiveInSidebar(kelasObj) {
        const { linkKelas } = findSidebarClassLink(kelasObj);
        if (!linkKelas) return false;
        return linkKelas.classList.contains('active') || Boolean(linkKelas.closest('.active, .c-active'));
    }

    function pilihKelasDariDropdown(kelasObj) {
        const { targetDropdown, linkKelas } = findSidebarClassLink(kelasObj);

        if (!targetDropdown) {
            updateStatusText(\`Menunggu dropdown \${kelasObj.dropdown} di sidebar...\`);
            return;
        }

        if (!linkKelas) {
            updateStatusText(\`Kelas \${kelasObj.label} tidak ada di dropdown \${kelasObj.dropdown}\`);
            return;
        }

        const isDropdownOpen = targetDropdown.classList.contains('c-show') || isElementVisible(linkKelas);
        if (!isDropdownOpen) {
            const dropdownToggle = targetDropdown.querySelector('.c-sidebar-nav-dropdown-toggle');
            if (dropdownToggle) {
                smartClick(dropdownToggle, \`dd-\${kelasObj.dropdown}-\${kelasObj.normKelas}\`, \`Buka dropdown \${kelasObj.dropdown}...\`);
            }
            return;
        }

        linkKelas.scrollIntoView({ block: 'nearest' });
        smartClick(linkKelas, \`pilih-dd\${kelasObj.dropdown}-\${kelasObj.normKelas}\`, \`[DD\${kelasObj.dropdown}] Masuk kelas \${kelasObj.label}...\`);
    }

    function getDaftarTpTersimpan() {
        const mainTable = document.querySelector('table[dt-options="dtOptions"]');
        if (!mainTable) return null;

        let namaKomponen = null;
        try {
            if (window.angular) {
                let sc = window.angular.element(mainTable).scope();
                while (sc) {
                    if (Array.isArray(sc.datakomponen)) {
                        namaKomponen = sc.datakomponen.map(k => String(k.komponennilai_nama ?? '').trim());
                        break;
                    }
                    sc = sc.$parent;
                }
            }
        } catch (_) {}

        if (namaKomponen === null) {
            const bodyRows = Array.from(mainTable.querySelectorAll('tbody tr'))
                .filter(tr => !tr.querySelector('.dataTables_empty'));

            if (bodyRows.length === 0) {
                if (!tableWaitStart) tableWaitStart = Date.now();
                if (Date.now() - tableWaitStart < 1500) return null;
                return [];
            }

            const spans = Array.from(mainTable.querySelectorAll('thead tr:nth-child(2) th span[ng-bind="kom.komponennilai_nama"]'));
            if (spans.length > 0) {
                namaKomponen = spans.map(s => s.innerText.trim());
            } else {
                const ths = Array.from(mainTable.querySelectorAll('thead tr:nth-child(2) th'));
                namaKomponen = ths.map(th => th.innerText.trim());
            }
        }

        tableWaitStart = 0;
        return namaKomponen;
    }

    function klikHapusTpDiTabel(targetTpKe, kelasObj) {
        const mainTable = document.querySelector('table[dt-options="dtOptions"]');
        if (!mainTable) return false;

        const targetNorm = normalizeTpToken(targetTpKe);
        const headerRows = Array.from(mainTable.querySelectorAll('thead tr'));
        let matchedTh = null;
        let matchedRowIdx = -1;
        let matchedColIdx = -1;

        headerRows.forEach((tr, rIdx) => {
            if (matchedTh) return;
            const cells = Array.from(tr.children);
            cells.forEach((th, cIdx) => {
                if (matchedTh) return;
                const span = th.querySelector('span[ng-bind="kom.komponennilai_nama"]');
                const raw = span ? span.innerText.trim() : th.innerText.trim();
                if (normalizeTpToken(raw) === targetNorm) {
                    matchedTh = th;
                    matchedRowIdx = rIdx;
                    matchedColIdx = cIdx;
                }
            });
        });

        if (!matchedTh) {
            updateStatusText(\`[\${kelasObj.label}] Kolom TP/LM \${targetTpKe} tidak ditemukan\`);
            return false;
        }

        const findDelInNode = (node) => {
            if (!node) return null;
            return (
                node.querySelector('[ng-click*="hapus" i], [ng-click*="delete" i], [title*="hapus" i], [data-original-title*="hapus" i], [aria-label*="hapus" i]') ||
                node.querySelector('.fa-trash, .fa-trash-o, .fa-trash-alt, .cil-trash, .glyphicon-trash')?.closest('a, button, span, i') ||
                node.querySelector('button.btn-danger, a.btn-danger, .text-danger')
            );
        };

        let delTrigger = findDelInNode(matchedTh);

        if (!delTrigger && matchedRowIdx + 1 < headerRows.length) {
            const nextRowCells = Array.from(headerRows[matchedRowIdx + 1].children);
            delTrigger = findDelInNode(nextRowCells[matchedColIdx]);
        }

        if (!delTrigger) {
            updateStatusText(\`[\${kelasObj.label}] Tombol hapus TP \${targetTpKe} tidak ditemukan\`);
            return false;
        }

        lastSavedStage = \`DEL:\${targetNorm}\`;
        waitVerifyStart = Date.now();
        postProcessWaitUntil = Date.now() + 500;
        updateStatusText(\`[DD\${kelasObj.dropdown} | \${kelasObj.label}] Hapus TP/LM \${targetTpKe}...\`);
        delTrigger.click();
        return true;
    }

    function cariNilaiSiswa(kelasObj, rowEl, rowIndex, scoreKey) {
        const list = kelasObj.siswaList || [];
        if (list.length === 0) return null;

        const rowText = (rowEl.innerText || '').toLowerCase().replace(/\\s+/g, ' ');
        const noUrut = rowIndex + 1;

        let matched = list.find(s => s.nisn && s.nisn.length >= 5 && rowText.includes(s.nisn));
        if (!matched) {
            matched = list.find(s => s.nama && s.nama.length >= 3 && rowText.includes(s.nama.toLowerCase()));
        }
        if (!matched) {
            matched = list.find(s => s.noUrut === noUrut);
        }

        if (matched && matched.scores && matched.scores[scoreKey] !== undefined && matched.scores[scoreKey] !== '') {
            return String(matched.scores[scoreKey]);
        }
        return null;
    }

    function isiDanSimpanModalSumatif(modalEl, kelasObj) {
        if (isProcessingForm) return;
        isProcessingForm = true;

        const paket = activePaket;
        const prefix = \`[DD\${kelasObj.dropdown} | \${kelasObj.label} | TP \${paket.tpKe}]\`;
        const inputTp = modalEl.querySelector('input[ng-model="knilai.komponennilai_nama"]');
        const textareaMateri = modalEl.querySelector('textarea[ng-model="knilai.komponennilai_materi"]');
        const inputKktp = modalEl.querySelector('input[ng-model="knilai.komponennilai_kktp"]');

        updateStatusText(\`\${prefix} Isi materi & KKTP...\`);
        setNativeNgValue(inputTp, paket.tpKe);
        setNativeNgValue(textareaMateri, paket.tpMateri);
        setNativeNgValue(inputKktp, paket.kktp);

        setTimeout(() => {
            const rows = Array.from(modalEl.querySelectorAll('tbody tr')).filter(tr =>
                tr.querySelector('input[ng-model="knilai.tambahharian[tr.siswa_id]"]')
            );

            let matchedCount = 0;
            rows.forEach((tr, idx) => {
                const inp = tr.querySelector('input[ng-model="knilai.tambahharian[tr.siswa_id]"]');
                const customScore = cariNilaiSiswa(kelasObj, tr, idx, paket.tpKe);
                if (customScore !== null) {
                    matchedCount++;
                    setNativeNgValue(inp, customScore);
                } else {
                    setNativeNgValue(inp, '0');
                }
            });

            updateStatusText(\`\${prefix} Terisi \${matchedCount}/\${rows.length} siswa dari Excel...\`);

            setTimeout(() => {
                const form = modalEl.querySelector('form[ng-submit="savedataharian()"]');
                const saveBtn = modalEl.querySelector('button[type="submit"]');

                if (form && !form.checkValidity()) {
                    updateStatusText(\`Gagal [\${kelasObj.label}]: Ada kolom wajib kosong\`);
                    isProcessingForm = false;
                    setState('IDLE');
                    return;
                }

                if (saveBtn) {
                    updateStatusText(\`\${prefix} Menyimpan (\${matchedCount}/\${rows.length})...\`);
                    lastSavedStage = \`TP:\${paket.tpKe}\`;
                    waitVerifyStart = Date.now();
                    justSubmittedForm = true;
                    isProcessingForm = false;
                    saveBtn.click();
                } else {
                    updateStatusText('Error: Tombol Save Sumatif tidak ditemukan');
                    isProcessingForm = false;
                    setState('IDLE');
                }
            }, 200);
        }, 150);
    }

    function cariTombolSimpanSas(containerEl) {
        const isVisibleValid = (el) => isElementVisible(el) && !el.closest('#rdm-auto-panel');

        const byAttr = Array.from(
            containerEl.querySelectorAll('button[type="submit"], input[type="submit"], button[ng-click*="save"], button[ng-click*="simpan"], a[ng-click*="save"], a[ng-click*="simpan"]')
        ).find(isVisibleValid);
        if (byAttr) return byAttr;

        return Array.from(document.querySelectorAll('button, a.btn, input[type="button"], input[type="submit"]')).find(el => {
            if (!isVisibleValid(el)) return false;
            const txt = (el.innerText || el.value || '').replace(/\\s+/g, ' ').trim();
            return /\\b(simpan|save)\\b/i.test(txt);
        }) || null;
    }

    function isiDanSimpanSas(containerEl, kelasObj) {
        if (isProcessingForm) return;
        isProcessingForm = true;

        const sas = kelasObj.sasConfig;
        const prefix = \`[DD\${kelasObj.dropdown} | \${kelasObj.label} | SAS]\`;

        const inputKktp = containerEl.querySelector('input[ng-model*="kktp"]');
        if (inputKktp && sas.kktp) {
            setNativeNgValue(inputKktp, sas.kktp);
        }

        const rows = Array.from(containerEl.querySelectorAll('tbody tr')).filter(tr => {
            if (tr.querySelector('.dataTables_empty')) return false;
            return Boolean(tr.querySelector('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([disabled])'));
        });

        let matchedCount = 0;
        rows.forEach((tr, idx) => {
            const inp = tr.querySelector('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([disabled])');
            if (!inp) return;
            const customScore = cariNilaiSiswa(kelasObj, tr, idx, 'SAS');
            if (customScore !== null) {
                matchedCount++;
                setNativeNgValue(inp, customScore);
            } else {
                setNativeNgValue(inp, '0');
            }
        });

        updateStatusText(\`\${prefix} Terisi \${matchedCount}/\${rows.length} siswa dari Excel...\`);

        setTimeout(() => {
            const saveBtn = cariTombolSimpanSas(containerEl);

            if (!saveBtn) {
                updateStatusText(\`\${prefix} Error: Tombol Simpan SAS tidak ditemukan\`);
                isProcessingForm = false;
                setState('IDLE');
                return;
            }

            saveBtn.scrollIntoView({ block: 'center' });
            updateStatusText(\`\${prefix} Menyimpan SAS (\${matchedCount}/\${rows.length})...\`);
            activeSasSaveBtn = saveBtn;
            lastSavedStage = 'SAS';
            sasClickTime = Date.now();
            waitVerifyStart = Date.now();
            justSubmittedForm = true;
            isProcessingForm = false;
            saveBtn.click();
        }, 350);
    }

    function resolveJtmForClass(kelasObj, jtmRaw) {
        const tokens = splitTokens(jtmRaw);
        if (tokens.length === 0) return '';
        if (tokens.length === 1) return tokens[0];
        const ddIdx = Math.max(0, (kelasObj.dropdown || 1) - 1);
        return tokens[ddIdx] !== undefined ? tokens[ddIdx] : tokens[tokens.length - 1];
    }

    function isiDanSimpanBobot(formEl, kelasObj, cfg) {
        if (isProcessingForm) return;
        isProcessingForm = true;

        const prefix = \`[DD\${kelasObj.dropdown} | \${kelasObj.label} | Bobot]\`;
        const inputJtm = formEl.querySelector('input[ng-model="bobot.bebanjtm"]');
        const inputSumatif = formEl.querySelector('input[ng-model="bobot.bobotkelas[\\'harian\\']"]');
        const inputSas = formEl.querySelector('input[ng-model="bobot.bobotkelas[\\'paspat\\']"]');

        if (!inputSumatif || !inputSas) {
            updateStatusText(\`\${prefix} Error: Kolom input bobot tidak ditemukan\`);
            isProcessingForm = false;
            setState('IDLE');
            return;
        }

        const targetJtm = resolveJtmForClass(kelasObj, cfg.jtm);
        if (inputJtm) {
            if (targetJtm !== '') {
                setNativeNgValue(inputJtm, targetJtm);
            } else if (inputJtm.value === '' || inputJtm.value === null) {
                setNativeNgValue(inputJtm, '2');
            }
        }

        const jtmShown = inputJtm ? inputJtm.value : targetJtm;
        updateStatusText(\`\${prefix} Set JTM=\${jtmShown}, Sumatif=\${cfg.sumatif}, SAS=\${cfg.sas}...\`);
        setNativeNgValue(inputSumatif, cfg.sumatif);
        setNativeNgValue(inputSas, cfg.sas);

        setTimeout(() => {
            if (!formEl.checkValidity()) {
                updateStatusText(\`\${prefix} Gagal: Ada kolom wajib kosong\`);
                isProcessingForm = false;
                setState('IDLE');
                return;
            }

            const saveBtn = formEl.querySelector('button[type="submit"]');
            if (!saveBtn) {
                updateStatusText(\`\${prefix} Error: Tombol Simpan Bobot tidak ditemukan\`);
                isProcessingForm = false;
                setState('IDLE');
                return;
            }

            saveBtn.scrollIntoView({ block: 'center' });
            updateStatusText(\`\${prefix} Menyimpan JTM & bobot...\`);
            activeBobotSaveBtn = saveBtn;
            lastSavedStage = 'BOBOT';
            bobotClickTime = Date.now();
            waitVerifyStart = Date.now();
            justSubmittedForm = true;
            isProcessingForm = false;
            saveBtn.click();
        }, 250);
    }

    function parseExcelWorkbook(workbook) {
        const sheetTp = workbook.Sheets['Setting_TPLM'] || workbook.Sheets[workbook.SheetNames[0]];
        if (!sheetTp) throw new Error('Sheet Setting_TPLM tidak ditemukan');

        const rowsTp = XLSX.utils.sheet_to_json(sheetTp, { defval: '' });
        const sheetSas = workbook.Sheets['Setting_SAS'];
        const rowsSas = sheetSas ? XLSX.utils.sheet_to_json(sheetSas, { defval: '' }) : [];
        const sheetSiswa = workbook.Sheets['Nilai_Siswa'];
        const rowsSiswa = sheetSiswa ? XLSX.utils.sheet_to_json(sheetSiswa, { defval: '' }) : [];

        const siswaMap = {};
        rowsSiswa.forEach(r => {
            const dd = parseInt(r.Dropdown_Ke, 10) || 1;
            const norm = normalizeKelas(r.Nama_Kelas);
            if (!norm) return;

            const key = \`\${dd}_\${norm}\`;
            if (!siswaMap[key]) siswaMap[key] = [];

            const scores = {};
            Object.keys(r).forEach(col => {
                const val = r[col];
                if (val === '' || val === null || val === undefined) return;
                const mTp = col.match(/^TP[_\\s-]*(\\d+)$/i);
                if (mTp) {
                    scores[String(mTp[1])] = String(val).trim();
                } else if (/^(nilai[_\\s-]*)?sas$/i.test(col.trim())) {
                    scores['SAS'] = String(val).trim();
                }
            });

            siswaMap[key].push({
                noUrut: parseInt(r.No_Urut, 10) || 0,
                nisn: String(r.NISN || '').replace(/\\D/g, ''),
                nama: String(r.Nama_Siswa || '').trim(),
                scores
            });
        });

        const planList = [];
        const planIndexMap = {};

        function ensureClassEntry(dd, rawKelas) {
            const norm = normalizeKelas(rawKelas);
            const key = \`\${dd}_\${norm}\`;
            if (planIndexMap[key] === undefined) {
                planIndexMap[key] = planList.length;
                planList.push({
                    dropdown: dd,
                    label: rawKelas,
                    normKelas: norm,
                    daftarTpLm: [],
                    sasConfig: { enabled: false, kktp: '78' },
                    siswaList: siswaMap[key] || []
                });
            }
            return planList[planIndexMap[key]];
        }

        rowsTp.forEach(r => {
            const kelasTokens = splitTokens(r.Nama_Kelas);
            const tpTokens = splitTokens(r.TP_LM_Ke).map(normalizeTpToken);
            if (kelasTokens.length === 0 || tpTokens.length === 0) return;

            const rawAksi = String(r.Aksi || 'Input').trim().toUpperCase();
            const aksi = rawAksi === 'HAPUS' ? 'HAPUS' : 'INPUT';
            const dd = parseInt(r.Dropdown_Ke, 10) || 1;

            kelasTokens.forEach(rawKelas => {
                const entry = ensureClassEntry(dd, rawKelas);
                tpTokens.forEach(tpKe => {
                    entry.daftarTpLm.push({
                        aksi,
                        tpKe,
                        tpMateri: String(r.Ringkasan_Materi || \`Sumatif \${tpKe}\`).trim(),
                        kktp: String(r.KKTP || '78').trim()
                    });
                });
            });
        });

        rowsSas.forEach(r => {
            const kelasTokens = splitTokens(r.Nama_Kelas);
            if (kelasTokens.length === 0) return;
            const aktifStr = String(r.Input_SAS ?? 'Ya').trim().toLowerCase();
            const isAktif = !['tidak', 'no', '0', 'false', 'n'].includes(aktifStr);
            if (!isAktif) return;

            const dd = parseInt(r.Dropdown_Ke, 10) || 1;
            kelasTokens.forEach(rawKelas => {
                const entry = ensureClassEntry(dd, rawKelas);
                entry.sasConfig = {
                    enabled: true,
                    kktp: String(r.KKTP || '78').trim()
                };
            });
        });

        if (planList.length === 0) {
            throw new Error('Tidak ada kelas valid di Setting_TPLM maupun Setting_SAS');
        }

        return planList;
    }

    function lanjutKeKelasBerikutnya(plan, classIdx, currentKelas) {
        const nextIdx = classIdx + 1;
        if (nextIdx >= plan.length) {
            setState('DONE');
        } else {
            const nextKelas = plan[nextIdx];
            setClassIdx(nextIdx);
            lastSavedStage = null;
            activeSasSaveBtn = null;
            activeBobotSaveBtn = null;
            bobotReadyTicks = 0;
            activeKirimBtn = null;
            kirimReadyTicks = 0;
            lastRowCount = 0;
            stableTicks = 0;
            tableWaitStart = 0;
            hashBeforeSwitch = location.hash;
            isSwitchingClass = true;
            updateStatusText(\`\${currentKelas.label} selesai -> Pindah ke DD\${nextKelas.dropdown} \${nextKelas.label}...\`);
        }
    }

    function startExecution(plan, mode = 'PLAN') {
        if (!plan || plan.length === 0) {
            updateStatusText('Muat file Excel terlebih dahulu!');
            return;
        }
        const firstKelas = plan[0];
        setActiveMode(mode);
        setClassIdx(0);
        clearProgressFlags();
        activePaket = firstKelas?.daftarTpLm?.[0] || null;
        lastActionKey = '';
        lastActionTime = 0;
        lastPopupClickTime = 0;
        lastRowCount = 0;
        stableTicks = 0;
        tableWaitStart = 0;
        bobotReadyTicks = 0;
        kirimReadyTicks = 0;
        isProcessingForm = false;
        justSubmittedForm = false;
        lastSavedStage = null;
        sasClickTime = 0;
        activeSasSaveBtn = null;
        bobotClickTime = 0;
        activeBobotSaveBtn = null;
        kirimClickTime = 0;
        activeKirimBtn = null;
        waitVerifyStart = 0;
        postProcessWaitUntil = 0;

        if (firstKelas && location.hash.toLowerCase().includes('/kelas/') && !isCurrentClassActiveInSidebar(firstKelas)) {
            isSwitchingClass = true;
            hashBeforeSwitch = '';
        } else {
            isSwitchingClass = false;
            hashBeforeSwitch = '';
        }

        setState('RUNNING');
    }

    function runMainLoopTick() {
        if (getState() !== 'RUNNING' || isProcessingForm) return;

        if (handleOverlayDanPopup()) {
            postProcessWaitUntil = Date.now() + 600;
            return;
        }

        const mode = getActiveMode();
        const hash = location.hash.toLowerCase();

        if (mode === 'BOBOT') {
            const bobotPlan = getBobotPlan();
            const bobotIdx = getClassIdx();
            if (bobotIdx >= bobotPlan.length) {
                setState('DONE');
                return;
            }

            const currentKelas = bobotPlan[bobotIdx];
            const cfg = getBobotConfig();
            const tagKelas = \`[\${bobotIdx + 1}/\${bobotPlan.length} | DD\${currentKelas.dropdown} \${currentKelas.label}]\`;

            if (justSubmittedForm && lastSavedStage === 'BOBOT') {
                const isBtnBusy = activeBobotSaveBtn && (
                    activeBobotSaveBtn.disabled ||
                    Boolean(activeBobotSaveBtn.querySelector('.fa-spin, .spinner-border'))
                );
                if (Date.now() - bobotClickTime < 1400 || isBtnBusy) {
                    if (Date.now() - waitVerifyStart > 45000) {
                        updateStatusText(\`Gagal: Simpan Bobot \${currentKelas.label} timeout\`);
                        justSubmittedForm = false;
                        setState('IDLE');
                    } else {
                        updateStatusText(\`\${tagKelas} Menyimpan JTM & bobot...\`);
                    }
                    return;
                }

                justSubmittedForm = false;
                postProcessWaitUntil = Date.now() + 500;
                lanjutKeKelasBerikutnya(bobotPlan, bobotIdx, currentKelas);
                return;
            }

            if (Date.now() < postProcessWaitUntil) return;

            if (isSwitchingClass) {
                const hasLeftOldRoute = location.hash !== hashBeforeSwitch && !hash.includes('/bobot');
                const alreadyOnTargetClass = hash.includes('/kelas/') && isCurrentClassActiveInSidebar(currentKelas) && !hash.includes('/bobot');
                if (hasLeftOldRoute || alreadyOnTargetClass) {
                    isSwitchingClass = false;
                    bobotReadyTicks = 0;
                    postProcessWaitUntil = Date.now() + 300;
                    return;
                }
                pilihKelasDariDropdown(currentKelas);
                return;
            }

            if (hash.includes('/bobot') && isCurrentClassActiveInSidebar(currentKelas)) {
                const formEl = document.querySelector('form[ng-submit="savedataBobot()"]');
                const inputSumatif = formEl?.querySelector('input[ng-model="bobot.bobotkelas[\\'harian\\']"]');
                const inputSas = formEl?.querySelector('input[ng-model="bobot.bobotkelas[\\'paspat\\']"]');

                if (!formEl || !isElementVisible(formEl) || !inputSumatif || !inputSas) {
                    bobotReadyTicks = 0;
                    updateStatusText(\`\${tagKelas} Memuat halaman Bobot...\`);
                    return;
                }

                if (inputSumatif.value !== '' && inputSas.value !== '') {
                    bobotReadyTicks++;
                } else {
                    bobotReadyTicks = 0;
                }

                if (bobotReadyTicks < 2) {
                    updateStatusText(\`\${tagKelas} Membaca data awal...\`);
                    return;
                }

                isiDanSimpanBobot(formEl, currentKelas, cfg);
                return;
            }

            if (hash.includes('/kelas/') && isCurrentClassActiveInSidebar(currentKelas)) {
                const linkBobot = Array.from(document.querySelectorAll('a[ui-sref*="kelas.bobot"]'))
                    .find(el => isElementVisible(el));
                if (linkBobot) {
                    bobotReadyTicks = 0;
                    smartClick(linkBobot, \`tab-bobot-\${currentKelas.dropdown}-\${currentKelas.normKelas}\`, \`\${tagKelas} Buka menu Bobot...\`);
                } else {
                    updateStatusText(\`\${tagKelas} Mencari menu Bobot...\`);
                }
                return;
            }

            pilihKelasDariDropdown(currentKelas);
            return;
        }

        if (mode === 'KIRIM' || mode === 'BATAL_KIRIM') {
            const isBatalMode = mode === 'BATAL_KIRIM';
            const expectedStage = isBatalMode ? 'BATAL_KIRIM' : 'KIRIM';
            const kirimPlan = getKirimPlan();
            const kirimIdx = getClassIdx();
            if (kirimIdx >= kirimPlan.length) {
                setState('DONE');
                return;
            }

            const currentKelas = kirimPlan[kirimIdx];
            const tagKelas = \`[\${kirimIdx + 1}/\${kirimPlan.length} | DD\${currentKelas.dropdown} \${currentKelas.label}]\`;

            if (justSubmittedForm && lastSavedStage === expectedStage) {
                const { kirimBtn, batalBtn, alreadySentBadge } = findPenilaianActionState();
                const isBtnBusy = activeKirimBtn && (
                    activeKirimBtn.disabled ||
                    Boolean(activeKirimBtn.querySelector('.fa-spin, .spinner-border'))
                );
                const elapsed = Date.now() - kirimClickTime;
                const stillWaitingAction = isBatalMode
                    ? Boolean(batalBtn) && !kirimBtn
                    : Boolean(kirimBtn) && !alreadySentBadge;

                if (elapsed < 2000 || isBtnBusy || (stillWaitingAction && elapsed < 7000)) {
                    if (Date.now() - waitVerifyStart > 45000) {
                        updateStatusText(\`Gagal: \${isBatalMode ? 'Batal kirim' : 'Kirim nilai'} \${currentKelas.label} timeout\`);
                        justSubmittedForm = false;
                        setState('IDLE');
                    } else {
                        updateStatusText(\`\${tagKelas} \${isBatalMode ? 'Membatalkan kirim nilai' : 'Mengirim nilai ke server'}...\`);
                    }
                    return;
                }

                justSubmittedForm = false;
                postProcessWaitUntil = Date.now() + 500;
                lanjutKeKelasBerikutnya(kirimPlan, kirimIdx, currentKelas);
                return;
            }

            if (Date.now() < postProcessWaitUntil) return;

            if (isSwitchingClass) {
                const hasLeftOldRoute = location.hash !== hashBeforeSwitch && !hash.includes('/penilaian');
                const alreadyOnTargetClass = hash.includes('/kelas/') && isCurrentClassActiveInSidebar(currentKelas) && !hash.includes('/penilaian');
                if (hasLeftOldRoute || alreadyOnTargetClass) {
                    isSwitchingClass = false;
                    kirimReadyTicks = 0;
                    postProcessWaitUntil = Date.now() + 300;
                    return;
                }
                pilihKelasDariDropdown(currentKelas);
                return;
            }

            if (hash.includes('/penilaian') && isCurrentClassActiveInSidebar(currentKelas)) {
                const { hasPenilaianHeader, kirimBtn, batalBtn, alreadySentBadge } = findPenilaianActionState();
                if (!hasPenilaianHeader && !kirimBtn && !batalBtn) {
                    kirimReadyTicks = 0;
                    updateStatusText(\`\${tagKelas} Memuat halaman Penilaian...\`);
                    return;
                }

                kirimReadyTicks++;
                if (kirimReadyTicks < 2) {
                    updateStatusText(\`\${tagKelas} Memeriksa tombol \${isBatalMode ? 'Batal Kirim' : 'Kirim'}...\`);
                    return;
                }

                if (isBatalMode) {
                    if (batalBtn) {
                        batalBtn.scrollIntoView({ block: 'center' });
                        updateStatusText(\`\${tagKelas} Klik Batal Kirim...\`);
                        activeKirimBtn = batalBtn;
                        lastSavedStage = 'BATAL_KIRIM';
                        kirimClickTime = Date.now();
                        waitVerifyStart = Date.now();
                        justSubmittedForm = true;
                        batalBtn.click();
                        return;
                    }

                    if (kirimBtn) {
                        updateStatusText(\`\${tagKelas} Belum dikirim -> Lewati\`);
                        postProcessWaitUntil = Date.now() + 400;
                        lanjutKeKelasBerikutnya(kirimPlan, kirimIdx, currentKelas);
                        return;
                    }

                    if (kirimReadyTicks < 6) {
                        updateStatusText(\`\${tagKelas} Mencari tombol Batal Kirim...\`);
                        return;
                    }

                    updateStatusText(\`\${tagKelas} Tombol Batal Kirim tidak ada -> Lewati\`);
                    postProcessWaitUntil = Date.now() + 400;
                    lanjutKeKelasBerikutnya(kirimPlan, kirimIdx, currentKelas);
                    return;
                }

                if (alreadySentBadge) {
                    updateStatusText(\`\${tagKelas} Sudah terkirim -> Lewati\`);
                    postProcessWaitUntil = Date.now() + 400;
                    lanjutKeKelasBerikutnya(kirimPlan, kirimIdx, currentKelas);
                    return;
                }

                if (kirimBtn) {
                    kirimBtn.scrollIntoView({ block: 'center' });
                    updateStatusText(\`\${tagKelas} Klik Kirim Nilai...\`);
                    activeKirimBtn = kirimBtn;
                    lastSavedStage = 'KIRIM';
                    kirimClickTime = Date.now();
                    waitVerifyStart = Date.now();
                    justSubmittedForm = true;
                    kirimBtn.click();
                    return;
                }

                if (kirimReadyTicks < 6) {
                    updateStatusText(\`\${tagKelas} Mencari tombol Kirim...\`);
                    return;
                }

                updateStatusText(\`\${tagKelas} Tombol Kirim tidak aktif -> Lewati\`);
                postProcessWaitUntil = Date.now() + 400;
                lanjutKeKelasBerikutnya(kirimPlan, kirimIdx, currentKelas);
                return;
            }

            if (hash.includes('/kelas/') && isCurrentClassActiveInSidebar(currentKelas)) {
                const linkPenilaian = Array.from(document.querySelectorAll('a[ui-sref*="kelas.penilaian"]'))
                    .find(el => isElementVisible(el));
                if (linkPenilaian) {
                    kirimReadyTicks = 0;
                    smartClick(linkPenilaian, \`tab-kirim-\${currentKelas.dropdown}-\${currentKelas.normKelas}\`, \`\${tagKelas} Buka menu Penilaian...\`);
                } else {
                    updateStatusText(\`\${tagKelas} Mencari menu Penilaian...\`);
                }
                return;
            }

            pilihKelasDariDropdown(currentKelas);
            return;
        }

        const plan = getPlan();
        const classIdx = getClassIdx();
        if (classIdx >= plan.length) {
            setState('DONE');
            return;
        }
        const currentKelas = plan[classIdx];
        const classKey = \`\${currentKelas.dropdown}_\${currentKelas.normKelas}\`;
        const tagKelas = \`[DD\${currentKelas.dropdown} | \${currentKelas.label}]\`;
        const completedSas = getCompletedSas();
        const scannedSumatif = getScannedSumatif();
        const completedDeletes = getCompletedDeletes();

        const sumatifDone = currentKelas.daftarTpLm.length === 0 || Boolean(scannedSumatif[classKey]);
        const needSas = Boolean(currentKelas.sasConfig?.enabled) && !completedSas[classKey];

        const modal = document.querySelector('.edit-modal');
        const isModalVisible = isElementVisible(modal);

        if (justSubmittedForm) {
            if (isModalVisible) {
                if (Date.now() - waitVerifyStart > 45000) {
                    updateStatusText(\`Gagal: Form \${currentKelas.label} (\${lastSavedStage}) macet\`);
                    justSubmittedForm = false;
                    setState('IDLE');
                }
                return;
            }

            if (lastSavedStage === 'SAS') {
                const isBtnBusy = activeSasSaveBtn && (
                    activeSasSaveBtn.disabled ||
                    Boolean(activeSasSaveBtn.querySelector('.fa-spin, .spinner-border'))
                );
                if (Date.now() - sasClickTime < 1800 || isBtnBusy) {
                    if (Date.now() - waitVerifyStart > 45000) {
                        updateStatusText(\`Gagal: Simpan SAS \${currentKelas.label} timeout\`);
                        justSubmittedForm = false;
                        setState('IDLE');
                    } else {
                        updateStatusText(\`\${tagKelas} Menyimpan SAS ke server...\`);
                    }
                    return;
                }

                justSubmittedForm = false;
                markSasCompleted(classKey);
                postProcessWaitUntil = Date.now() + 600;
                lanjutKeKelasBerikutnya(plan, classIdx, currentKelas);
                return;
            }

            justSubmittedForm = false;
            postProcessWaitUntil = Date.now() + 500;
        }

        if (Date.now() < postProcessWaitUntil) return;

        if (isSwitchingClass) {
            const hasLeftOldRoute = location.hash !== hashBeforeSwitch && !hash.includes('/sumatif') && !hash.includes('/sas') && !hash.includes('/pas');
            const alreadyOnTargetClass = hash.includes('/kelas/') && isCurrentClassActiveInSidebar(currentKelas) && !hash.includes('/sumatif') && !hash.includes('/sas') && !hash.includes('/pas');
            if (hasLeftOldRoute || alreadyOnTargetClass) {
                isSwitchingClass = false;
                postProcessWaitUntil = Date.now() + 300;
                return;
            }
            pilihKelasDariDropdown(currentKelas);
            return;
        }

        if (hash.includes('/sas') || hash.includes('/pas')) {
            if (!needSas) {
                lanjutKeKelasBerikutnya(plan, classIdx, currentKelas);
                return;
            }

            const container = isModalVisible ? modal : document;
            const studentInputs = Array.from(container.querySelectorAll('tbody tr')).filter(tr =>
                !tr.querySelector('.dataTables_empty') &&
                tr.querySelector('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([disabled])')
            );

            if (studentInputs.length > 0 && studentInputs.length === lastRowCount) {
                stableTicks++;
            } else {
                lastRowCount = studentInputs.length;
                stableTicks = 0;
            }

            if (stableTicks < 2) {
                updateStatusText(\`\${tagKelas} Memuat tabel SAS (\${studentInputs.length} siswa)...\`);
                return;
            }

            isiDanSimpanSas(container, currentKelas);
            return;
        }

        if (isModalVisible && hash.includes('/sumatif')) {
            const nilaiInputs = modal.querySelectorAll('input[ng-model="knilai.tambahharian[tr.siswa_id]"]');
            if (nilaiInputs.length > 0 && nilaiInputs.length === lastRowCount) {
                stableTicks++;
            } else {
                lastRowCount = nilaiInputs.length;
                stableTicks = 0;
            }

            if (stableTicks < 1) {
                updateStatusText(\`\${tagKelas} Memuat baris (\${nilaiInputs.length})...\`);
                return;
            }

            isiDanSimpanModalSumatif(modal, currentKelas);
            return;
        } else if (!hash.includes('/sas') && !hash.includes('/pas')) {
            lastRowCount = 0;
            stableTicks = 0;
        }

        if (hash.includes('/sumatif')) {
            const btnTambah = document.querySelector('button[ng-click="tambahharian()"]');
            if (!btnTambah || !isElementVisible(btnTambah)) return;

            const daftarTersimpan = getDaftarTpTersimpan();
            if (daftarTersimpan === null) {
                updateStatusText(\`\${tagKelas} Scan tabel Sumatif...\`);
                return;
            }

            if (lastSavedStage && lastSavedStage.startsWith('TP:')) {
                const expectedTp = lastSavedStage.split(':')[1];
                if (!isTpSudahAda(daftarTersimpan, expectedTp)) {
                    if (Date.now() - waitVerifyStart > 45000) {
                        updateStatusText(\`Gagal: TP \${expectedTp} di \${currentKelas.label} belum muncul\`);
                        setState('IDLE');
                    } else {
                        updateStatusText(\`\${tagKelas} Verifikasi TP/LM \${expectedTp}...\`);
                    }
                    return;
                }
            }

            if (lastSavedStage && lastSavedStage.startsWith('DEL:')) {
                const deletedTp = lastSavedStage.split(':')[1];
                if (isTpSudahAda(daftarTersimpan, deletedTp)) {
                    if (Date.now() - waitVerifyStart > 45000) {
                        updateStatusText(\`Gagal: TP \${deletedTp} di \${currentKelas.label} belum terhapus\`);
                        setState('IDLE');
                    } else {
                        updateStatusText(\`\${tagKelas} Verifikasi hapus TP \${deletedTp}...\`);
                    }
                    return;
                }
                markDeleteCompleted(\`\${classKey}:\${deletedTp}\`);
                lastSavedStage = null;
            }

            let targetTpToDelete = null;
            for (const item of currentKelas.daftarTpLm) {
                if (item.aksi !== 'HAPUS') continue;
                const normTarget = normalizeTpToken(item.tpKe);

                if (normTarget === 'SEMUA') {
                    if (daftarTersimpan.length > 0) {
                        targetTpToDelete = daftarTersimpan[0];
                        break;
                    }
                } else {
                    const delKey = \`\${classKey}:\${normTarget}\`;
                    if (completedDeletes[delKey]) continue;
                    if (!isTpSudahAda(daftarTersimpan, normTarget)) {
                        markDeleteCompleted(delKey);
                        continue;
                    }
                    targetTpToDelete = normTarget;
                    break;
                }
            }

            if (targetTpToDelete !== null) {
                const ok = klikHapusTpDiTabel(targetTpToDelete, currentKelas);
                if (!ok) setState('IDLE');
                return;
            }

            const nextInput = currentKelas.daftarTpLm.find(item =>
                item.aksi !== 'HAPUS' && !isTpSudahAda(daftarTersimpan, item.tpKe)
            );

            if (nextInput) {
                activePaket = nextInput;
                smartClick(btnTambah, \`tambah-\${classKey}-\${nextInput.tpKe}\`, \`\${tagKelas} Buka form TP/LM \${nextInput.tpKe}...\`);
            } else {
                markSumatifScanned(classKey);

                if (needSas) {
                    const linkPenilaian = Array.from(document.querySelectorAll('a[ui-sref*="kelas.penilaian"]'))
                        .find(el => isElementVisible(el));
                    if (linkPenilaian) {
                        smartClick(linkPenilaian, \`back-penilaian-\${classKey}\`, \`\${tagKelas} Sumatif selesai -> Ke Penilaian (SAS)...\`);
                    } else {
                        updateStatusText(\`\${tagKelas} Mencari tab Penilaian...\`);
                    }
                } else {
                    lanjutKeKelasBerikutnya(plan, classIdx, currentKelas);
                }
            }
            return;
        }

        if (hash.includes('/penilaian')) {
            if (!sumatifDone) {
                const linkSumatif =
                    Array.from(document.querySelectorAll('a[ui-sref*="sumatif"], a[href*="/sumatif"]')).find(el => isElementVisible(el)) ||
                    Array.from(document.querySelectorAll('a, button, [ng-click], .card, .small-box, .info-box')).find(el => {
                        if (!isElementVisible(el)) return false;
                        const txt = el.innerText.replace(/\\s+/g, ' ').trim();
                        return /\\bsumatif\\b/i.test(txt) && !/akhir\\s*semester|\\bsas\\b/i.test(txt);
                    });

                if (linkSumatif) {
                    smartClick(linkSumatif, \`menu-sumatif-\${classKey}\`, \`\${tagKelas} Buka Sumatif...\`);
                }
                return;
            }

            if (needSas) {
                const linkSas =
                    Array.from(document.querySelectorAll('a[ui-sref*="sas"], a[ui-sref*="pas"], a[href*="/sas"], a[href*="/pas"]')).find(el => isElementVisible(el)) ||
                    Array.from(document.querySelectorAll('a, button, [ng-click], .card, .small-box, .info-box')).find(el => {
                        if (!isElementVisible(el)) return false;
                        const txt = el.innerText.replace(/\\s+/g, ' ').trim();
                        return /akhir\\s*semester|\\bsas\\b|\\bpas\\b/i.test(txt);
                    });

                if (linkSas) {
                    smartClick(linkSas, \`menu-sas-\${classKey}\`, \`\${tagKelas} Buka SAS...\`);
                } else {
                    updateStatusText(\`\${tagKelas} Mencari menu SAS...\`);
                }
                return;
            }

            lanjutKeKelasBerikutnya(plan, classIdx, currentKelas);
            return;
        }

        if (hash.includes('/kelas/')) {
            if (sumatifDone && !needSas) {
                lanjutKeKelasBerikutnya(plan, classIdx, currentKelas);
                return;
            }

            const linkPenilaian = Array.from(document.querySelectorAll('a[ui-sref*="kelas.penilaian"]'))
                .find(el => isElementVisible(el));
            if (linkPenilaian) {
                smartClick(linkPenilaian, \`tab-penilaian-\${classKey}\`, \`\${tagKelas} Buka Penilaian...\`);
            }
            return;
        }

        pilihKelasDariDropdown(currentKelas);
    }

    startWorkerInterval(runMainLoopTick, 250);

    const savedCfg = getBobotConfig();
    const savedDelCfg = getSavedDelConfig();
    const savedCheckedSet = new Set(getSavedDelChecked());

    const buildChecklistHtml = (kelasList) => kelasList.map(k => {
        const checkedAttr = savedCheckedSet.has(k) ? 'checked' : '';
        return \`
            <label style="display:flex;align-items:center;gap:3px;background:#0f172a;border:1px solid #334155;border-radius:4px;padding:2px 4px;cursor:pointer;font-size:10.5px;color:#e2e8f0;user-select:none;">
                <input type="checkbox" class="rdm-del-chk" value="\${k}" \${checkedAttr} style="margin:0;cursor:pointer;accent-color:#dc2626;" />
                <span>\${k}</span>
            </label>
        \`;
    }).join('');

    const panel = document.createElement('div');
    panel.id = 'rdm-auto-panel';
    panel.style.cssText = 'position:fixed;bottom:16px;right:16px;z-index:99999;background:#1e293b;color:#fff;padding:10px 12px;border-radius:8px;box-shadow:0 4px 12px rgba(0,0,0,0.35);font-family:sans-serif;font-size:12px;width:316px;';
    panel.innerHTML = \`
        <div id="rdm-panel-header" style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
            <span style="font-weight:bold;white-space:nowrap;">⚡ RDM Automation v3.6</span>
            <div style="display:flex;gap:4px;align-items:center;">
                <button id="rdm-btn-stop" title="Hentikan & Reset Proses" style="background:#475569;color:#fff;border:none;padding:3px 8px;border-radius:4px;cursor:pointer;font-size:11px;">⏹ Reset</button>
                <button id="rdm-btn-toggle" title="Kecilkan / Buka Panel" style="background:#334155;color:#cbd5e1;border:none;padding:3px 8px;border-radius:4px;cursor:pointer;font-size:11px;font-weight:bold;">—</button>
            </div>
        </div>

        <div id="rdm-panel-body">
            <div style="display:flex;gap:4px;background:#0f172a;padding:3px;border-radius:6px;margin-bottom:7px;">
                <button id="rdm-tab-nilai" style="flex:1;border:none;padding:5px 4px;border-radius:4px;cursor:pointer;font-size:10.5px;font-weight:bold;white-space:nowrap;">📊 Input</button>
                <button id="rdm-tab-bobot" style="flex:1;border:none;padding:5px 4px;border-radius:4px;cursor:pointer;font-size:10.5px;font-weight:bold;white-space:nowrap;">⚖️ Bobot</button>
                <button id="rdm-tab-kirim" style="flex:1;border:none;padding:5px 4px;border-radius:4px;cursor:pointer;font-size:10.5px;font-weight:bold;white-space:nowrap;">🚀 Kirim</button>
            </div>

            <div id="rdm-auto-status" style="margin-bottom:7px;color:#cbd5e1;min-height:16px;font-size:11.5px;">Status: Siap</div>

            <div id="rdm-view-nilai">
            <div id="rdm-excel-info" style="font-size:11px;color:#93c5fd;margin-bottom:6px;">Belum ada file Excel dimuat</div>
            <input type="file" id="rdm-file-input" accept=".xlsx,.xls" style="display:none;" />
            <div style="display:flex;gap:6px;margin-bottom:8px;">
                <button id="rdm-btn-excel" style="flex:1;background:#2563eb;color:#fff;border:none;padding:6px 9px;border-radius:4px;cursor:pointer;font-weight:bold;">📂 Muat Excel</button>
                <button id="rdm-btn-start" style="flex:1;background:#16a34a;color:#fff;border:none;padding:6px 10px;border-radius:4px;cursor:pointer;font-weight:bold;">▶ Mulai Input</button>
            </div>

            <div style="border-top:1px solid #334155;padding-top:7px;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;">
                    <span style="font-size:11px;font-weight:bold;color:#fca5a5;">🗑️ Batch Delete TP/LM</span>
                    <span id="rdm-del-count" style="font-size:10px;color:#94a3b8;">0 kelas dipilih</span>
                </div>

                <div style="display:flex;gap:3px;margin-bottom:5px;">
                    <button id="rdm-chk-all7" type="button" style="flex:1;background:#334155;color:#e2e8f0;border:none;padding:3px 4px;border-radius:3px;cursor:pointer;font-size:10px;">7A-7L</button>
                    <button id="rdm-chk-all8" type="button" style="flex:1;background:#334155;color:#e2e8f0;border:none;padding:3px 4px;border-radius:3px;cursor:pointer;font-size:10px;">8A-8L</button>
                    <button id="rdm-chk-all" type="button" style="flex:1;background:#334155;color:#e2e8f0;border:none;padding:3px 4px;border-radius:3px;cursor:pointer;font-size:10px;">Semua</button>
                    <button id="rdm-chk-none" type="button" style="flex:1;background:#334155;color:#fca5a5;border:none;padding:3px 4px;border-radius:3px;cursor:pointer;font-size:10px;">Clear</button>
                </div>

                <div style="display:grid;grid-template-columns:repeat(6, 1fr);gap:3px;margin-bottom:4px;">
                    \${buildChecklistHtml(KELAS_7_LIST)}
                </div>
                <div style="display:grid;grid-template-columns:repeat(6, 1fr);gap:3px;margin-bottom:6px;">
                    \${buildChecklistHtml(KELAS_8_LIST)}
                </div>

                <div style="display:flex;gap:4px;margin-bottom:5px;">
                    <div style="width:74px;">
                        <input id="rdm-del-dd" type="text" value="\${savedDelCfg.dd}" placeholder="AUTO" title="AUTO (deteksi otomatis dari sidebar) atau isi nomor dropdown (misal: 1 atau 2)" style="width:100%;box-sizing:border-box;padding:4px 5px;border-radius:4px;border:1px solid #475569;background:#0f172a;color:#93c5fd;font-size:11px;text-align:center;font-weight:bold;" />
                    </div>
                    <div style="flex:1;">
                        <input id="rdm-del-tp" type="text" value="\${savedDelCfg.tp}" placeholder="TP/LM: 1, 2 atau SEMUA" title="Nomor TP/LM yang dihapus (misal: 1, 2 atau SEMUA)" style="width:100%;box-sizing:border-box;padding:4px 6px;border-radius:4px;border:1px solid #475569;background:#0f172a;color:#fff;font-size:11px;" />
                    </div>
                </div>
                <button id="rdm-btn-del-run" style="width:100%;background:#dc2626;color:#fff;border:none;padding:6px 8px;border-radius:4px;cursor:pointer;font-weight:bold;font-size:11px;">🗑️ Jalankan Batch Delete</button>
            </div>
        </div>

        <div id="rdm-view-bobot" style="display:none;">
            <div style="background:#0f172a;border:1px solid #334155;border-radius:6px;padding:8px;margin-bottom:7px;">
                <div style="font-size:11px;font-weight:bold;color:#c4b5fd;margin-bottom:6px;">Pengaturan JTM & Bobot Nilai</div>
                <div style="display:flex;gap:6px;margin-bottom:6px;">
                    <div style="flex:1;">
                        <label style="display:block;font-size:10px;color:#94a3b8;margin-bottom:2px;">JTM / Minggu</label>
                        <input id="rdm-bobot-jtm" type="text" value="\${savedCfg.jtm}" placeholder="2 atau 2, 3" title="Isi 1 angka untuk semua atau pisahkan koma per dropdown (misal: 2, 3)" style="width:100%;box-sizing:border-box;padding:4px 5px;border-radius:4px;border:1px solid #475569;background:#1e293b;color:#fff;font-size:12px;font-weight:bold;text-align:center;" />
                    </div>
                    <div style="flex:1;">
                        <label style="display:block;font-size:10px;color:#94a3b8;margin-bottom:2px;">Bobot Sumatif</label>
                        <input id="rdm-bobot-sumatif" type="number" min="0" max="100" value="\${savedCfg.sumatif}" style="width:100%;box-sizing:border-box;padding:4px 5px;border-radius:4px;border:1px solid #475569;background:#1e293b;color:#fff;font-size:12px;font-weight:bold;text-align:center;" />
                    </div>
                    <div style="flex:1;">
                        <label style="display:block;font-size:10px;color:#94a3b8;margin-bottom:2px;">Bobot SAS</label>
                        <input id="rdm-bobot-sas" type="number" min="0" max="100" value="\${savedCfg.sas}" style="width:100%;box-sizing:border-box;padding:4px 5px;border-radius:4px;border:1px solid #475569;background:#1e293b;color:#fff;font-size:12px;font-weight:bold;text-align:center;" />
                    </div>
                </div>
                <div id="rdm-bobot-preview" style="font-size:11px;color:#a7f3d0;margin-bottom:6px;">Proporsi: Sumatif 57% | SAS 43%</div>
                <div>
                    <label style="display:block;font-size:10.5px;color:#94a3b8;margin-bottom:2px;">Target Kelas (SEMUA atau pisahkan koma)</label>
                    <input id="rdm-bobot-target" type="text" value="\${savedCfg.target}" placeholder="SEMUA atau VII.A, VIII.A" style="width:100%;box-sizing:border-box;padding:4px 6px;border-radius:4px;border:1px solid #475569;background:#1e293b;color:#fff;font-size:11px;" />
                </div>
            </div>
            <button id="rdm-btn-bobot-run" style="width:100%;background:#7c3aed;color:#fff;border:none;padding:7px 10px;border-radius:4px;cursor:pointer;font-weight:bold;font-size:11.5px;">⚖️ Jalankan Ubah JTM & Bobot</button>
        </div>

        <div id="rdm-view-kirim" style="display:none;">
            <div style="background:#0f172a;border:1px solid #334155;border-radius:6px;padding:8px;margin-bottom:7px;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px;">
                    <span style="font-size:11px;font-weight:bold;color:#86efac;">Scan Dropdown Mapel</span>
                    <button id="rdm-btn-kirim-scan" type="button" style="background:#2563eb;color:#fff;border:none;padding:3px 7px;border-radius:4px;cursor:pointer;font-size:10.5px;font-weight:bold;">🔍 Scan</button>
                </div>
                <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;margin-bottom:5px;">
                    <div style="display:flex;gap:4px;">
                        <button id="rdm-kirim-dd-all" type="button" style="background:#334155;color:#e2e8f0;border:none;padding:2px 6px;border-radius:3px;cursor:pointer;font-size:10px;">Semua</button>
                        <button id="rdm-kirim-dd-none" type="button" style="background:#334155;color:#fca5a5;border:none;padding:2px 6px;border-radius:3px;cursor:pointer;font-size:10px;">Clear</button>
                    </div>
                    <span id="rdm-kirim-dd-count" style="font-size:10px;color:#94a3b8;">0 dropdown dipilih</span>
                </div>
                <div id="rdm-kirim-dd-list" style="max-height:110px;overflow-y:auto;display:flex;flex-direction:column;gap:4px;margin-bottom:6px;"></div>
                <div>
                    <label style="display:block;font-size:10.5px;color:#94a3b8;margin-bottom:2px;">Target Kelas (SEMUA atau pisahkan koma)</label>
                    <input id="rdm-kirim-target" type="text" value="\${getKirimConfig().target}" placeholder="SEMUA atau VII.A, VII.B" style="width:100%;box-sizing:border-box;padding:4px 6px;border-radius:4px;border:1px solid #475569;background:#1e293b;color:#fff;font-size:11px;" />
                </div>
            </div>
            <div style="display:flex;gap:6px;">
                <button id="rdm-btn-kirim-run" style="flex:1;background:#16a34a;color:#fff;border:none;padding:7px 8px;border-radius:4px;cursor:pointer;font-weight:bold;font-size:11px;">🚀 Kirim Nilai</button>
                <button id="rdm-btn-batal-kirim-run" style="flex:1;background:#d97706;color:#fff;border:none;padding:7px 8px;border-radius:4px;cursor:pointer;font-weight:bold;font-size:11px;">↩️ Batal Kirim</button>
            </div>
        </div>
        </div>
    \`;
    document.body.appendChild(panel);

    function syncDelChecklistState() {
        const checkboxes = Array.from(panel.querySelectorAll('.rdm-del-chk'));
        const checkedVals = checkboxes.filter(cb => cb.checked).map(cb => cb.value);
        sessionStorage.setItem(DEL_CHECKED_KEY, JSON.stringify(checkedVals));
        const countEl = document.getElementById('rdm-del-count');
        if (countEl) countEl.innerText = \`\${checkedVals.length} kelas dipilih\`;
        return checkedVals;
    }

    function toggleChecklistGroup(targetList) {
        const checkboxes = Array.from(panel.querySelectorAll('.rdm-del-chk'))
            .filter(cb => targetList.includes(cb.value));
        const allChecked = checkboxes.every(cb => cb.checked);
        checkboxes.forEach(cb => {
            cb.checked = !allChecked;
        });
        syncDelChecklistState();
    }

    panel.querySelectorAll('.rdm-del-chk').forEach(cb => {
        cb.onchange = syncDelChecklistState;
    });

    document.getElementById('rdm-chk-all7').onclick = () => toggleChecklistGroup(KELAS_7_LIST);
    document.getElementById('rdm-chk-all8').onclick = () => toggleChecklistGroup(KELAS_8_LIST);
    document.getElementById('rdm-chk-all').onclick = () => {
        panel.querySelectorAll('.rdm-del-chk').forEach(cb => { cb.checked = true; });
        syncDelChecklistState();
    };
    document.getElementById('rdm-chk-none').onclick = () => {
        panel.querySelectorAll('.rdm-del-chk').forEach(cb => { cb.checked = false; });
        syncDelChecklistState();
    };

    function updateStatusText(msg) {
        const el = document.getElementById('rdm-auto-status');
        if (el) el.innerText = msg;
    }

    function updateBobotPreview() {
        const s = parseFloat(document.getElementById('rdm-bobot-sumatif')?.value) || 0;
        const a = parseFloat(document.getElementById('rdm-bobot-sas')?.value) || 0;
        const total = s + a;
        const pSum = total > 0 ? Math.round((100 * s) / total) : 0;
        const pSas = total > 0 ? Math.round((100 * a) / total) : 0;
        const el = document.getElementById('rdm-bobot-preview');
        if (el) el.innerText = \`Proporsi: Sumatif \${pSum}% | SAS \${pSas}%\`;
    }

    function syncKirimDropdownState() {
        const checkboxes = Array.from(panel.querySelectorAll('.rdm-kirim-dd-chk'));
        const checkedNums = checkboxes.filter(cb => cb.checked).map(cb => parseInt(cb.value, 10)).filter(n => !Number.isNaN(n));
        const targetVal = String(document.getElementById('rdm-kirim-target')?.value || 'SEMUA').trim() || 'SEMUA';
        if (checkboxes.length > 0) {
            sessionStorage.setItem(KIRIM_CFG_KEY, JSON.stringify({ dropdowns: checkedNums, target: targetVal }));
        }
        const countEl = document.getElementById('rdm-kirim-dd-count');
        if (countEl) countEl.innerText = \`\${checkedNums.length} dropdown dipilih\`;
        return checkedNums;
    }

    function renderKirimDropdownList() {
        const listEl = document.getElementById('rdm-kirim-dd-list');
        if (!listEl) return [];
        const scanned = scanSidebarDropdowns();
        const saved = getKirimConfig();
        const savedSet = Array.isArray(saved.dropdowns) ? new Set(saved.dropdowns) : null;

        if (scanned.length === 0) {
            listEl.innerHTML = '<div style="font-size:10.5px;color:#94a3b8;padding:4px 2px;">Sidebar belum termuat. Buka halaman kelas lalu klik 🔍 Scan.</div>';
            const countEl = document.getElementById('rdm-kirim-dd-count');
            if (countEl) countEl.innerText = '0 dropdown ditemukan';
            return [];
        }

        listEl.innerHTML = scanned.map(d => {
            const isChecked = savedSet === null ? true : savedSet.has(d.dropdown);
            const checkedAttr = isChecked ? 'checked' : '';
            return \`
                <label style="display:flex;align-items:center;justify-content:space-between;gap:6px;background:#1e293b;border:1px solid #334155;border-radius:4px;padding:4px 6px;cursor:pointer;font-size:10.5px;color:#e2e8f0;user-select:none;">
                    <span style="display:flex;align-items:center;gap:5px;min-width:0;">
                        <input type="checkbox" class="rdm-kirim-dd-chk" value="\${d.dropdown}" \${checkedAttr} style="margin:0;cursor:pointer;accent-color:#16a34a;" />
                        <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="\${d.mapel}">DD\${d.dropdown}: \${d.mapel}</span>
                    </span>
                    <span style="color:#86efac;font-size:10px;white-space:nowrap;">\${d.classCount} kls</span>
                </label>
            \`;
        }).join('');

        listEl.querySelectorAll('.rdm-kirim-dd-chk').forEach(cb => {
            cb.onchange = syncKirimDropdownState;
        });
        syncKirimDropdownState();
        return scanned;
    }

    function applyTabVisibility() {
        const tab = getActiveTab();
        const viewNilai = document.getElementById('rdm-view-nilai');
        const viewBobot = document.getElementById('rdm-view-bobot');
        const viewKirim = document.getElementById('rdm-view-kirim');
        const btnTabNilai = document.getElementById('rdm-tab-nilai');
        const btnTabBobot = document.getElementById('rdm-tab-bobot');
        const btnTabKirim = document.getElementById('rdm-tab-kirim');

        if (!viewNilai || !viewBobot || !viewKirim) return;

        [btnTabNilai, btnTabBobot, btnTabKirim].forEach(b => {
            if (b) {
                b.style.background = 'transparent';
                b.style.color = '#94a3b8';
            }
        });

        if (tab === 'BOBOT') {
            viewNilai.style.display = 'none';
            viewBobot.style.display = 'block';
            viewKirim.style.display = 'none';
            btnTabBobot.style.background = '#7c3aed';
            btnTabBobot.style.color = '#fff';
            updateBobotPreview();
        } else if (tab === 'KIRIM') {
            viewNilai.style.display = 'none';
            viewBobot.style.display = 'none';
            viewKirim.style.display = 'block';
            btnTabKirim.style.background = '#16a34a';
            btnTabKirim.style.color = '#fff';
            renderKirimDropdownList();
        } else {
            viewNilai.style.display = 'block';
            viewBobot.style.display = 'none';
            viewKirim.style.display = 'none';
            btnTabNilai.style.background = '#2563eb';
            btnTabNilai.style.color = '#fff';
        }
    }

    function updateExcelInfo() {
        const el = document.getElementById('rdm-excel-info');
        if (!el) return;
        const plan = getPlan();
        if (plan.length === 0) {
            el.innerText = 'Belum ada file Excel dimuat (Nilai_Siswa)';
            el.style.color = '#93c5fd';
        } else {
            const totalInput = plan.reduce((acc, k) => acc + k.daftarTpLm.filter(t => t.aksi !== 'HAPUS').length, 0);
            const totalHapus = plan.reduce((acc, k) => acc + k.daftarTpLm.filter(t => t.aksi === 'HAPUS').length, 0);
            const totalSas = plan.filter(k => k.sasConfig?.enabled).length;
            const totalSiswa = plan.reduce((acc, k) => acc + (k.siswaList?.length || 0), 0);
            el.innerText = \`Excel: \${plan.length} kls | \${totalSiswa} siswa (\${totalInput} TP, \${totalHapus} del, \${totalSas} SAS)\`;
            el.style.color = '#86efac';
        }
    }

    function applyMinimizedState() {
        const isMin = sessionStorage.getItem(MINIMIZED_KEY) === '1';
        const bodyEl = document.getElementById('rdm-panel-body');
        const headerEl = document.getElementById('rdm-panel-header');
        const toggleBtn = document.getElementById('rdm-btn-toggle');
        if (bodyEl) bodyEl.style.display = isMin ? 'none' : 'block';
        if (headerEl) headerEl.style.marginBottom = isMin ? '0' : '6px';
        if (toggleBtn) toggleBtn.innerText = isMin ? '+' : '—';
        panel.style.width = isMin ? 'auto' : '316px';
    }

    function updatePanelUI() {
        applyMinimizedState();
        applyTabVisibility();
        updateExcelInfo();
        syncDelChecklistState();
        const st = getState();
        const mode = getActiveMode();
        if (st === 'IDLE') updateStatusText('Status: Siap');
        if (st === 'RUNNING') {
            if (mode === 'BOBOT') updateStatusText('Status: Mengubah JTM & bobot...');
            else if (mode === 'KIRIM') updateStatusText('Status: Mengirim nilai otomatis...');
            else if (mode === 'BATAL_KIRIM') updateStatusText('Status: Membatalkan kirim nilai...');
            else updateStatusText('Status: Berjalan otomatis...');
        }
        if (st === 'DONE') {
            if (mode === 'BOBOT') updateStatusText('Status: JTM & bobot semua kelas selesai ✔');
            else if (mode === 'KIRIM') updateStatusText('Status: Kirim nilai semua kelas selesai ✔');
            else if (mode === 'BATAL_KIRIM') updateStatusText('Status: Batal kirim semua kelas selesai ✔');
            else updateStatusText('Status: Semua tugas selesai ✔');
        }
    }

    document.getElementById('rdm-btn-toggle').onclick = () => {
        const nextMin = sessionStorage.getItem(MINIMIZED_KEY) === '1' ? '0' : '1';
        sessionStorage.setItem(MINIMIZED_KEY, nextMin);
        applyMinimizedState();
    };
    document.getElementById('rdm-tab-nilai').onclick = () => setActiveTab('NILAI');
    document.getElementById('rdm-tab-bobot').onclick = () => setActiveTab('BOBOT');
    document.getElementById('rdm-tab-kirim').onclick = () => setActiveTab('KIRIM');
    document.getElementById('rdm-bobot-sumatif').oninput = updateBobotPreview;
    document.getElementById('rdm-bobot-sas').oninput = updateBobotPreview;

    document.getElementById('rdm-btn-excel').onclick = () => {
        if (typeof XLSX === 'undefined') {
            updateStatusText('Error: Library Excel belum termuat');
            return;
        }
        const fileInput = document.getElementById('rdm-file-input');
        fileInput.value = '';
        fileInput.click();
    };

    document.getElementById('rdm-file-input').onchange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (evt) => {
            try {
                const data = new Uint8Array(evt.target.result);
                const workbook = XLSX.read(data, { type: 'array' });
                const parsedPlan = parseExcelWorkbook(workbook);

                sessionStorage.setItem(EXCEL_DATA_KEY, JSON.stringify(parsedPlan));
                setClassIdx(0);
                clearProgressFlags();
                activePaket = parsedPlan[0]?.daftarTpLm[0] || null;
                updateExcelInfo();
                updateStatusText(\`Berhasil muat: \${file.name}\`);
            } catch (err) {
                console.error('[RDM Excel Parse Error]', err);
                updateStatusText(\`Gagal baca Excel: \${err.message}\`);
            }
        };
        reader.readAsArrayBuffer(file);
    };

    document.getElementById('rdm-btn-start').onclick = () => {
        startExecution(getPlan(), 'PLAN');
    };

    document.getElementById('rdm-btn-del-run').onclick = () => {
        const checkedNorms = syncDelChecklistState();
        const ddRaw = String(document.getElementById('rdm-del-dd').value || 'AUTO').trim();
        const tpRaw = String(document.getElementById('rdm-del-tp').value || '').trim();
        const rawTpList = splitTokens(tpRaw)
            .map(normalizeTpToken)
            .filter(Boolean);

        if (checkedNorms.length === 0) {
            updateStatusText('Centang minimal 1 kelas dulu');
            return;
        }

        if (rawTpList.length === 0) {
            updateStatusText('Isi nomor TP/LM (misal: 1, 2 atau SEMUA)');
            return;
        }

        sessionStorage.setItem(DEL_CFG_KEY, JSON.stringify({ dd: ddRaw || 'AUTO', tp: tpRaw }));

        const isAutoDd = !ddRaw || /^(auto|\\*|semua)$/i.test(ddRaw);
        const deletePlan = [];

        if (isAutoDd) {
            const allSidebarClasses = scanAllSidebarClasses();
            if (allSidebarClasses.length === 0) {
                updateStatusText('Gagal: Daftar kelas di sidebar belum termuat');
                return;
            }

            const matchedSidebar = allSidebarClasses.filter(c => checkedNorms.includes(c.normKelas));
            if (matchedSidebar.length === 0) {
                updateStatusText('Kelas yang dicentang tidak ada di sidebar');
                return;
            }

            matchedSidebar.forEach(c => {
                deletePlan.push({
                    dropdown: c.dropdown,
                    label: c.label,
                    normKelas: c.normKelas,
                    daftarTpLm: rawTpList.map(tp => ({ aksi: 'HAPUS', tpKe: tp })),
                    sasConfig: { enabled: false },
                    siswaList: []
                });
            });
        } else {
            const ddTokens = splitTokens(ddRaw)
                .map(n => parseInt(n, 10))
                .filter(n => !Number.isNaN(n) && n > 0);
            const dropdowns = ddTokens.length > 0 ? ddTokens : [1];

            dropdowns.forEach(dd => {
                checkedNorms.forEach(norm => {
                    deletePlan.push({
                        dropdown: dd,
                        label: formatDisplayKelas(norm),
                        normKelas: norm,
                        daftarTpLm: rawTpList.map(tp => ({ aksi: 'HAPUS', tpKe: tp })),
                        sasConfig: { enabled: false },
                        siswaList: []
                    });
                });
            });
        }

        sessionStorage.setItem(EXCEL_DATA_KEY, JSON.stringify(deletePlan));
        updateExcelInfo();
        startExecution(deletePlan, 'PLAN');
    };

    document.getElementById('rdm-btn-bobot-run').onclick = () => {
        const jtmVal = String(document.getElementById('rdm-bobot-jtm').value ?? '').trim();
        const sumatifVal = String(document.getElementById('rdm-bobot-sumatif').value ?? '').trim();
        const sasVal = String(document.getElementById('rdm-bobot-sas').value ?? '').trim();
        const targetRaw = String(document.getElementById('rdm-bobot-target').value || 'SEMUA').trim();

        if (sumatifVal === '' || sasVal === '') {
            updateStatusText('Isi bobot Sumatif dan SAS terlebih dahulu');
            return;
        }

        const allSidebarClasses = scanAllSidebarClasses();
        if (allSidebarClasses.length === 0) {
            updateStatusText('Gagal: Daftar kelas di sidebar belum termuat');
            return;
        }

        const isAll = /^(semua|all|\\*)$/i.test(targetRaw);
        let selectedClasses = allSidebarClasses;

        if (!isAll) {
            const targetNorms = splitTokens(targetRaw).map(normalizeKelas).filter(Boolean);
            selectedClasses = allSidebarClasses.filter(c => targetNorms.includes(c.normKelas));
        }

        if (selectedClasses.length === 0) {
            updateStatusText(\`Kelas "\${targetRaw}" tidak ditemukan di sidebar\`);
            return;
        }

        const cfg = { jtm: jtmVal, sumatif: sumatifVal, sas: sasVal, target: targetRaw || 'SEMUA' };
        sessionStorage.setItem(BOBOT_CFG_KEY, JSON.stringify(cfg));
        sessionStorage.setItem(BOBOT_PLAN_KEY, JSON.stringify(selectedClasses));
        startExecution(selectedClasses, 'BOBOT');
    };

    document.getElementById('rdm-btn-kirim-scan').onclick = () => {
        const scanned = renderKirimDropdownList();
        if (scanned.length === 0) {
            updateStatusText('Gagal: Dropdown di sidebar tidak ditemukan');
        } else {
            const totalKls = scanned.reduce((acc, d) => acc + d.classCount, 0);
            updateStatusText(\`Scan selesai: \${scanned.length} dropdown (\${totalKls} kelas)\`);
        }
    };

    document.getElementById('rdm-kirim-dd-all').onclick = () => {
        panel.querySelectorAll('.rdm-kirim-dd-chk').forEach(cb => { cb.checked = true; });
        syncKirimDropdownState();
    };

    document.getElementById('rdm-kirim-dd-none').onclick = () => {
        panel.querySelectorAll('.rdm-kirim-dd-chk').forEach(cb => { cb.checked = false; });
        syncKirimDropdownState();
    };

    function startKirimAction(targetMode) {
        let checkboxes = Array.from(panel.querySelectorAll('.rdm-kirim-dd-chk'));
        if (checkboxes.length === 0) {
            renderKirimDropdownList();
            checkboxes = Array.from(panel.querySelectorAll('.rdm-kirim-dd-chk'));
        }

        const checkedDds = syncKirimDropdownState();
        if (checkedDds.length === 0) {
            updateStatusText('Klik 🔍 Scan dan pilih minimal 1 dropdown');
            return;
        }

        const allSidebarClasses = scanAllSidebarClasses();
        if (allSidebarClasses.length === 0) {
            updateStatusText('Gagal: Daftar kelas di sidebar belum termuat');
            return;
        }

        const targetRaw = String(document.getElementById('rdm-kirim-target')?.value || 'SEMUA').trim();
        const isAll = /^(semua|all|\\*)$/i.test(targetRaw);

        let selectedClasses = allSidebarClasses.filter(c => checkedDds.includes(c.dropdown));
        if (!isAll) {
            const targetNorms = splitTokens(targetRaw).map(normalizeKelas).filter(Boolean);
            selectedClasses = selectedClasses.filter(c => targetNorms.includes(c.normKelas));
        }

        if (selectedClasses.length === 0) {
            updateStatusText('Tidak ada kelas cocok pada dropdown terpilih');
            return;
        }

        sessionStorage.setItem(KIRIM_CFG_KEY, JSON.stringify({ dropdowns: checkedDds, target: targetRaw || 'SEMUA' }));
        sessionStorage.setItem(KIRIM_PLAN_KEY, JSON.stringify(selectedClasses));
        startExecution(selectedClasses, targetMode);
    }

    document.getElementById('rdm-btn-kirim-run').onclick = () => startKirimAction('KIRIM');
    document.getElementById('rdm-btn-batal-kirim-run').onclick = () => startKirimAction('BATAL_KIRIM');

    document.getElementById('rdm-btn-stop').onclick = () => {
        setClassIdx(0);
        clearProgressFlags();
        isProcessingForm = false;
        justSubmittedForm = false;
        lastSavedStage = null;
        sasClickTime = 0;
        activeSasSaveBtn = null;
        bobotClickTime = 0;
        activeBobotSaveBtn = null;
        bobotReadyTicks = 0;
        kirimClickTime = 0;
        activeKirimBtn = null;
        kirimReadyTicks = 0;
        postProcessWaitUntil = 0;
        isSwitchingClass = false;
        setState('IDLE');
    };

    updatePanelUI();
    setTimeout(() => {
        if (getActiveTab() === 'KIRIM') renderKirimDropdownList();
    }, 1500);
})();`;
