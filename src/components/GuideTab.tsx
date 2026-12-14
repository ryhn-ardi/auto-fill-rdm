export function GuideTab() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Struktur Kolom Excel */}
        <section className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <h1 className="text-base sm:text-lg font-bold text-slate-900">
            01. Struktur 3 Sheet Utama Excel (v3.6)
          </h1>
          <div className="divide-y divide-slate-200 text-xs text-slate-600">
            <div className="py-3.5 first:pt-0 space-y-1.5">
              <p className="font-bold text-slate-900">
                Sheet 1: <code className="text-indigo-700 font-mono">Setting_TPLM</code>
              </p>
              <p>Mengatur rencana input atau hapus kolom Sumatif (TP/LM) per kelas.</p>
              <p className="font-mono text-[11px] bg-slate-50 p-2 rounded border border-slate-200 text-slate-700 overflow-x-auto">
                Dropdown_Ke | Aksi | Nama_Kelas | TP_LM_Ke | Ringkasan_Materi | KKTP
              </p>
            </div>

            <div className="py-3.5 space-y-1.5">
              <p className="font-bold text-slate-900">
                Sheet 2: <code className="text-emerald-700 font-mono">Setting_SAS</code>
              </p>
              <p>Mengaktifkan otomatisasi pengisian nilai Sumatif Akhir Semester.</p>
              <p className="font-mono text-[11px] bg-slate-50 p-2 rounded border border-slate-200 text-slate-700 overflow-x-auto">
                Dropdown_Ke | Nama_Kelas | Input_SAS (Ya/Tidak) | KKTP
              </p>
            </div>

            <div className="pt-3.5 space-y-1.5">
              <p className="font-bold text-slate-900">
                Sheet 3: <code className="text-amber-700 font-mono">Nilai_Siswa</code>
              </p>
              <p>
                Satu-satunya sumber nilai siswa (tanpa kolom Nilai_Default). Kolom TP bisa
                ditambah sesuai kebutuhan (<code className="font-mono">TP_1</code>,{' '}
                <code className="font-mono">TP_2</code>, ..., <code className="font-mono">TP_6</code>).
              </p>
              <p className="font-mono text-[11px] bg-slate-50 p-2 rounded border border-slate-200 text-slate-700 overflow-x-auto">
                Dropdown_Ke | Nama_Kelas | No_Urut | NISN | Nama_Siswa | TP_1 | TP_2 | TP_3 | TP_4 | SAS
              </p>
            </div>
          </div>
        </section>

        {/* Urutan Pencocokan & Cara Kerja AUTO */}
        <div className="flex flex-col gap-6">
          <section className="bg-white rounded-xl border border-slate-200 p-6 space-y-3 flex-1">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              02. Urutan Prioritas Pencocokan Siswa
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Saat mengisi form nilai Sumatif maupun SAS di RDM, skrip mencocokkan baris siswa
              pada tabel RDM dengan data Excel menggunakan 3 tingkat fallback otomatis:
            </p>
            <ol className="divide-y divide-slate-200 text-xs">
              <li className="py-2.5 flex items-start gap-2.5 text-slate-800">
                <span className="font-mono font-bold text-emerald-700 shrink-0">1.</span>
                <span>
                  <strong>NISN (Prioritas Utama):</strong> Mencocokkan nomor NISN siswa (minimal 5
                  digit). Paling akurat dan kebal perbedaan ejaan nama.
                </span>
              </li>
              <li className="py-2.5 flex items-start gap-2.5 text-slate-800">
                <span className="font-mono font-bold text-indigo-700 shrink-0">2.</span>
                <span>
                  <strong>Nama_Siswa (Fallback Kedua):</strong> Jika NISN kosong/tidak cocok, skrip
                  mencari kecocokan nama lengkap siswa (case-insensitive).
                </span>
              </li>
              <li className="pt-2.5 flex items-start gap-2.5 text-slate-800">
                <span className="font-mono font-bold text-slate-700 shrink-0">3.</span>
                <span>
                  <strong>No_Urut (Fallback Ketiga):</strong> Jika NISN &amp; Nama tidak cocok,
                  skrip menggunakan nomor urut absen baris tabel. Jika tetap kosong, diisi{' '}
                  <code className="font-mono">0</code>.
                </span>
              </li>
            </ol>
          </section>

          <section className="bg-white rounded-xl border border-slate-200 p-6 space-y-2.5">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              03. Deteksi Dropdown <code className="font-mono text-indigo-700">AUTO</code>, Kirim &amp; Batal Kirim
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Pada fitur <strong>Batch Delete TP/LM</strong>, kotak DD diisi{' '}
              <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded font-bold text-slate-800">
                AUTO
              </code>{' '}
              untuk memindai seluruh dropdown mapel. Pada tab <strong>Kirim</strong>, gunakan{' '}
              <strong>Scan</strong> untuk memilih dropdown mapel lalu pilih{' '}
              <strong>Kirim Nilai</strong> atau <strong>Batal Kirim</strong>. Skrip kini
              dilengkapi <em>Background Keep-Alive</em> (agar tidak berhenti saat pindah tab),
              namun pastikan jendela browser tidak di-<em>minimize</em> penuh.
            </p>
          </section>
        </div>
      </div>

      {/* Troubleshooting */}
      <section className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
        <h2 className="text-base sm:text-lg font-bold text-slate-900">
          04. Solusi Kendala Umum (Troubleshooting)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
          <div className="space-y-1.5">
            <h3 className="font-bold text-slate-900">
              Panel RDM Automation tidak muncul di pojok kanan bawah
            </h3>
            <p className="text-slate-600 leading-relaxed">
              Pastikan ekstensi Tampermonkey aktif, script v3.6 berstatus <strong>Enabled</strong>,
              dan URL browser diawali{' '}
              <code className="font-mono">https://rdm.mtsnsatukotakediri.sch.id/</code>. Tekan{' '}
              <kbd className="px-1.5 py-0.5 bg-slate-100 border border-slate-300 rounded font-mono">
                F5
              </kbd>{' '}
              untuk memuat ulang halaman.
            </p>
          </div>

          <div className="space-y-1.5">
            <h3 className="font-bold text-slate-900">
              Status menampilkan &ldquo;Terisi 0/28 siswa dari Excel&rdquo;
            </h3>
            <p className="text-slate-600 leading-relaxed">
              Periksa kesesuaian nilai kolom <code className="font-mono">Dropdown_Ke</code> dan{' '}
              <code className="font-mono">Nama_Kelas</code> (misal{' '}
              <code className="font-mono">VII.A</code> atau <code className="font-mono">7A</code>)
              antara sheet <code className="font-mono">Setting_TPLM</code> dan{' '}
              <code className="font-mono">Nilai_Siswa</code>, serta pastikan header kolom nilai
              bernama <code className="font-mono">TP_1</code>,{' '}
              <code className="font-mono">TP_2</code>, dan <code className="font-mono">SAS</code>.
            </p>
          </div>

          <div className="space-y-1.5">
            <h3 className="font-bold text-slate-900">
              TP/LM yang sudah ada di RDM tidak tertimpa
            </h3>
            <p className="text-slate-600 leading-relaxed">
              Memang demikian. Skrip menggunakan mode <em>Fill the Blank</em> — TP/LM yang sudah
              tersimpan di tabel RDM akan dilewati otomatis. Jika ingin memperbarui nilainya,
              jalankan <strong>Batch Delete</strong> pada TP/LM tersebut terlebih dahulu lalu
              jalankan ulang <strong>Mulai Input</strong>.
            </p>
          </div>

          <div className="space-y-1.5">
            <h3 className="font-bold text-slate-900">
              Proses berhenti karena koneksi server RDM lambat
            </h3>
            <p className="text-slate-600 leading-relaxed">
              Skrip memiliki batas waktu tunggu 45 detik per transaksi agar tidak menggantung. Jika
              server sempat <em>timeout</em>, cukup klik tombol <strong>Mulai Input</strong>{' '}
              kembali — kelas dan TP yang sudah tersimpan akan otomatis dilewati.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
