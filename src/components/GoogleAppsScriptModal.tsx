import React, { useState, useEffect } from 'react';
import {
  FileSpreadsheet,
  Check,
  Copy,
  Save,
  Send,
  AlertCircle,
  Database,
  ShieldCheck,
  RefreshCw,
  Zap,
  CheckCircle2,
  X,
  Cloud,
  Users,
  HardDrive,
} from 'lucide-react';
import {
  ApiHealthResponse,
  CloudRole,
  CloudUserProfile,
  fetchApiHealth,
  listUserProfilesForStaff,
  updateUserRoleAsAdmin,
} from '../services/firestoreLms';

interface GoogleAppsScriptModalProps {
  isOpen: boolean;
  onClose: () => void;
  cloudUser?: CloudUserProfile | null;
}

export const GoogleAppsScriptModal: React.FC<GoogleAppsScriptModalProps> = ({
  isOpen,
  onClose,
  cloudUser,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'cloud' | 'connect' | 'code' | 'tables'>('cloud');
  const [scriptUrl, setScriptUrl] = useState<string>('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [testStatus, setTestStatus] = useState<'idle' | 'testing' | 'success' | 'error'>('idle');
  const [testMessage, setTestMessage] = useState<string>('');
  const [apiHealth, setApiHealth] = useState<ApiHealthResponse | null>(null);
  const [isCheckingApi, setIsCheckingApi] = useState(false);
  const [registeredUsers, setRegisteredUsers] = useState<CloudUserProfile[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [roleNotice, setRoleNotice] = useState<string | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem('smkn1sidayu_apps_script_url');
    if (saved) {
      setScriptUrl(saved);
    }
  }, []);

  const refreshCloudStatus = async () => {
    setIsCheckingApi(true);
    const health = await fetchApiHealth();
    setApiHealth(health);
    setIsCheckingApi(false);

    if (cloudUser && (cloudUser.role === 'Admin' || cloudUser.role === 'Guru' || cloudUser.role === 'Wali Kelas')) {
      setLoadingUsers(true);
      try {
        const list = await listUserProfilesForStaff();
        setRegisteredUsers(list);
      } catch {
        // Ignore if unauthenticated
      } finally {
        setLoadingUsers(false);
      }
    }
  };

  useEffect(() => {
    if (isOpen) {
      void refreshCloudStatus();
    }
  }, [isOpen, cloudUser?.uid]);

  const handleRoleChange = async (targetUid: string, nextRole: CloudRole) => {
    try {
      await updateUserRoleAsAdmin(targetUid, nextRole);
      setRegisteredUsers((prev) =>
        prev.map((u) => (u.uid === targetUid ? { ...u, role: nextRole } : u))
      );
      setRoleNotice(`Peran akun berhasil diperbarui ke ${nextRole === 'Siswa' ? 'Murid' : nextRole}.`);
      setTimeout(() => setRoleNotice(null), 3000);
    } catch {
      setRoleNotice('Gagal mengubah peran. Pastikan Anda masuk sebagai Admin IT.');
    }
  };

  const handleSaveUrl = () => {
    localStorage.setItem('smkn1sidayu_apps_script_url', scriptUrl.trim());
    setTestStatus('success');
    setTestMessage('URL Google Apps Script berhasil disimpan.');
    setTimeout(() => setTestStatus('idle'), 3000);
  };

  const sampleAppsScriptCode = `/**
 * ============================================================================
 * BACKEND API & OTOMASI DATABASE LMS SMKN 1 SIDAYU GRESIK
 * Khusus 4 Jurusan: TKR, TITL, APHPi, dan TKJ
 * Pengampu: Bapak Wahyu Wibowo, S.Pd. & Tim IT SMKN 1 Sidayu
 * ============================================================================
 * 
 * CARA MEMBUAT SEMUA SHEET OTOMATIS:
 * 1. Tempelkan seluruh kode ini ke Apps Script Google Sheets Anda.
 * 2. Pada menu fungsi di atas, pilih: "setupDatabaseOtomatis", lalu klik tombol "▷ Jalankan" (Run).
 *    -> ATAU buka kembali Google Sheets Anda, lalu klik menu baru di atas:
 *       "🎓 LMS SMKN 1 SIDAYU" > "⚡ 1. Buat Semua Tabel Database Otomatis".
 * 3. Seluruh tabel (Daftar_Kelas, Data_Siswa, Nilai_Kuis_AKM, Presensi, Bank_Materi)
 *    akan langsung terbuat lengkap dengan warna resmi Hijau Emerald Modern SMKN 1 Sidayu & contoh data!
 */

// ============================================================================
// 1. FUNGSI UTAMA (BISA LANGSUNG DIJALANKAN DENGAN TOMBOL "JALANKAN")
// ============================================================================

function jalankan() {
  return setupDatabaseOtomatis();
}

function myFunction() {
  return setupDatabaseOtomatis();
}

function getOrCreateSheet(ss, name, headers) {
  if (!ss || !name) {
    return setupDatabaseOtomatis();
  }
  return buatDanFormatSheet(ss, name, headers);
}

// 2. MENU OTOMATIS PADA GOOGLE SHEETS
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🎓 LMS SMKN 1 SIDAYU')
    .addItem('⚡ 1. Buat Semua Tabel Database Otomatis', 'setupDatabaseOtomatis')
    .addItem('📊 2. Buka Monitoring Kepala Sekolah', 'buatRekapMonitoringKepsek')
    .addItem('✨ 3. Masukkan Contoh Data 4 Jurusan (TKR, TITL, APHPi, TKJ)', 'isiContohDataJurusan')
    .addItem('🧹 4. Bersihkan Sheet Kosong Bawaan', 'hapusSheetDefault')
    .addToUi();
}

// 3. FUNGSI EKSEKUSI PEMBUATAN TABEL OTOMATIS (1-KLIK)
function setupDatabaseOtomatis() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  buatDanFormatSheet(ss, "Data_Pengguna_Role", [
    "No", "NIP_NISN", "Nama_Lengkap", "Role", "Jurusan", "Email_Akun", "Password_Akses", "Status_Akun"
  ]);

  buatDanFormatSheet(ss, "Monitoring_Kepala_Sekolah", [
    "Program_Keahlian", "Ketua_Program", "Jumlah_Rombel", "Total_Siswa", "Keterlaksanaan_KBM", "Ketuntasan_Ujian_AKM", "Rata_Rata_Nilai", "Kehadiran_Siswa", "Status_Mutu"
  ]);

  buatDanFormatSheet(ss, "Daftar_Kelas", [
    "ID_Kelas", "Nama_Kelas", "Jurusan", "Guru_Pengampu", "Jumlah_Siswa", "Kode_Gabung", "Status"
  ]);

  buatDanFormatSheet(ss, "Data_Siswa", [
    "NISN", "Nama_Lengkap", "Jurusan", "Kelas", "Email_Akun", "Status_Aktif"
  ]);

  buatDanFormatSheet(ss, "Nilai_Kuis_AKM", [
    "Timestamp", "NISN", "Nama_Siswa", "Kelas", "Jurusan", "Judul_Kuis", "Skor_Diperoleh", "Total_Maks", "Nilai_Akhir", "Status_Lulus"
  ]);

  buatDanFormatSheet(ss, "Presensi_Siswa", [
    "Timestamp", "NISN", "Nama_Siswa", "Kelas", "Jurusan", "Mata_Pelajaran", "Status_Kehadiran", "Catatan"
  ]);

  buatDanFormatSheet(ss, "Bank_Materi_Tugas", [
    "ID", "Judul_Materi_Tugas", "Jurusan", "Kelas", "Guru_Pengampu", "Tipe", "Tautan_Berkas"
  ]);

  isiContohDataJurusan();
  hapusSheetDefault();

  try {
    SpreadsheetApp.getActiveSpreadsheet().toast(
      "Semua tabel database LMS SMKN 1 Sidayu selesai dibuat!",
      "LMS SMKN 1 Sidayu",
      8
    );
  } catch (e) {}

  return {
    status: "success",
    message: "Semua tabel database berhasil dibuat otomatis!"
  };
}

function buatDanFormatSheet(ss, namaSheet, headers) {
  var sheet = ss.getSheetByName(namaSheet);
  if (!sheet) {
    sheet = ss.insertSheet(namaSheet);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
  }
  var headerRange = sheet.getRange(1, 1, 1, headers.length);
  headerRange.setBackground("#059669");
  headerRange.setFontColor("#FFFFFF");
  headerRange.setFontWeight("bold");
  headerRange.setFontSize(10);
  headerRange.setHorizontalAlignment("center");
  sheet.setRowHeight(1, 32);
  sheet.setFrozenRows(1);
  try {
    sheet.autoResizeColumns(1, headers.length);
  } catch(e) {}
  return sheet;
}

function isiContohDataJurusan() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheetUsers = ss.getSheetByName("Data_Pengguna_Role");
  if (sheetUsers && sheetUsers.getLastRow() <= 1) {
    var dataUsers = [
      [1, "198506142010011012", "Wahyu Wibowo, S.Pd.", "Guru", "TKJ", "wahyu.wibowo@smkn1sidayu.sch.id", "guru123", "Aktif"],
      [2, "198203152009021008", "Hadi Prayitno, S.T.", "Guru", "TKR", "hadi.prayitno@smkn1sidayu.sch.id", "guru123", "Aktif"],
      [3, "198407222011011009", "Agus Santoso, S.T.", "Guru", "TITL", "agus.santoso@smkn1sidayu.sch.id", "guru123", "Aktif"],
      [4, "198811052014022003", "Nurul Hidayati, S.Pi.", "Guru", "APHPi", "nurul.hidayati@smkn1sidayu.sch.id", "guru123", "Aktif"],
      [5, "0074128931", "Ahmad Fauzi", "Siswa", "TKJ (X TKJ 1)", "ahmad.fauzi@smkn1sidayu.sch.id", "siswa123", "Aktif"],
      [6, "197904122005011004", "Budi Santoso, M.T.", "Wali Kelas", "TKJ (XI TKJ 2)", "budi.santoso@smkn1sidayu.sch.id", "walikelas123", "Aktif"],
      [7, "196805101994031007", "Drs. H. M. Zainuri, M.M.", "Kepala Sekolah", "Semua Jurusan", "kepsek@smkn1sidayu.sch.id", "kepsek123", "Aktif"],
      [8, "199001012015011001", "Administrator IT", "Superadmin", "Semua Jurusan", "admin@smkn1sidayu.sch.id", "admin123", "Aktif"]
    ];
    for (var u = 0; u < dataUsers.length; u++) {
      sheetUsers.appendRow(dataUsers[u]);
    }
  }

  var sheetKelas = ss.getSheetByName("Daftar_Kelas");
  if (sheetKelas && sheetKelas.getLastRow() <= 1) {
    var dataKelas = [
      ["CLS-TKR-01", "X TKR 1 - Pemeliharaan Mesin Otomotif", "TKR (Teknik Kendaraan Ringan)", "Hadi Prayitno, S.T.", 35, "SMK-TKR-101", "Aktif"],
      ["CLS-TITL-01", "XI TITL 1 - Instalasi Motor Listrik", "TITL (Teknik Instalasi Tenaga Listrik)", "Agus Santoso, S.T.", 34, "SMK-TITL-101", "Aktif"],
      ["CLS-APHP-01", "X APHPi 1 - Pengolahan Hasil Perikanan", "APHPi (Agribisnis Pengolahan Hasil Perikanan)", "Nurul Hidayati, S.Pi.", 36, "SMK-APHP-101", "Aktif"],
      ["CLS-TKJ-01", "X TKJ 1 - Pemrograman Web & Jaringan", "TKJ (Teknik Komputer dan Jaringan)", "Wahyu Wibowo, S.Pd.", 36, "SMK-TKJ-101", "Aktif"]
    ];
    for (var i = 0; i < dataKelas.length; i++) {
      sheetKelas.appendRow(dataKelas[i]);
    }
  }
}

function buatRekapMonitoringKepsek() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheetKepsek = ss.getSheetByName("Monitoring_Kepala_Sekolah");
  if (!sheetKepsek) {
    setupDatabaseOtomatis();
    return;
  }
  SpreadsheetApp.setActiveSheet(sheetKepsek);
}

function hapusSheetDefault() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var defaultSheet1 = ss.getSheetByName("Sheet1") || ss.getSheetByName("Sheet 1");
  if (defaultSheet1 && ss.getSheets().length > 1) {
    try {
      ss.deleteSheet(defaultSheet1);
    } catch(e) {}
  }
}

function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) ? e.parameter.action : "ping";
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var result = {};
  try {
    if (action === "ping") {
      result = { status: "success", school: "SMKN 1 SIDAYU GRESIK", message: "Koneksi aktif!", timestamp: new Date().toISOString() };
    } else if (action === "setup_all_sheets") {
      result = setupDatabaseOtomatis();
    } else if (action === "get_users") {
      var sheet = ss.getSheetByName("Data_Pengguna_Role") || buatDanFormatSheet(ss, "Data_Pengguna_Role", ["No", "NIP_NISN", "Nama_Lengkap", "Role", "Jurusan", "Email_Akun", "Password_Akses", "Status_Akun"]);
      result = { status: "success", data: readSheetData(sheet) };
    } else if (action === "get_classes") {
      var sheet = ss.getSheetByName("Daftar_Kelas") || buatDanFormatSheet(ss, "Daftar_Kelas", ["ID_Kelas", "Nama_Kelas", "Jurusan", "Guru_Pengampu", "Jumlah_Siswa", "Kode_Gabung", "Status"]);
      result = { status: "success", data: readSheetData(sheet) };
    } else if (action === "get_grades") {
      var sheet = ss.getSheetByName("Nilai_Kuis_AKM") || buatDanFormatSheet(ss, "Nilai_Kuis_AKM", ["Timestamp", "NISN", "Nama_Siswa", "Kelas", "Jurusan", "Judul_Kuis", "Skor_Diperoleh", "Total_Maks", "Nilai_Akhir", "Status_Lulus"]);
      result = { status: "success", data: readSheetData(sheet) };
    } else {
      result = { status: "error", message: "Action tidak dikenali: " + action };
    }
  } catch (err) {
    result = { status: "error", message: err.toString() };
  }
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var result = {};
  try {
    var data = JSON.parse(e.postData.contents);
    var action = data.action;
    if (action === "setup_all_sheets") {
      result = setupDatabaseOtomatis();
    } else if (action === "submit_quiz_score") {
      var sheet = ss.getSheetByName("Nilai_Kuis_AKM") || buatDanFormatSheet(ss, "Nilai_Kuis_AKM", ["Timestamp", "NISN", "Nama_Siswa", "Kelas", "Jurusan", "Judul_Kuis", "Skor_Diperoleh", "Total_Maks", "Nilai_Akhir", "Status_Lulus"]);
      sheet.appendRow([new Date(), data.nisn || "-", data.studentName || "Anonim", data.className || "Umum", data.major || "-", data.quizTitle || "Kuis AKM", data.scoreEarned || 0, data.totalPossible || 100, data.finalScore || 0, (data.finalScore >= (data.passingGrade || 75)) ? "TUNTAS" : "REMIDI"]);
      result = { status: "success", message: "Nilai berhasil direkam!" };
    } else if (action === "create_class") {
      var sheet = ss.getSheetByName("Daftar_Kelas") || buatDanFormatSheet(ss, "Daftar_Kelas", ["ID_Kelas", "Nama_Kelas", "Jurusan", "Guru_Pengampu", "Jumlah_Siswa", "Kode_Gabung", "Status"]);
      sheet.appendRow([data.id || ("CLS-" + Date.now()), data.className, data.major, data.teacherName, data.studentCount || 36, data.code || ("SMK-" + Math.floor(1000 + Math.random() * 9000)), "Aktif"]);
      result = { status: "success", message: "Kelas baru berhasil didaftarkan!" };
    } else {
      result = { status: "error", message: "Aksi tidak dikenali: " + action };
    }
  } catch (err) {
    result = { status: "error", message: err.toString() };
  }
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}

function readSheetData(sheet) {
  var data = sheet.getDataRange().getValues();
  if (data.length <= 1) return [];
  var headers = data[0];
  var rows = [];
  for (var i = 1; i < data.length; i++) {
    var obj = {};
    for (var j = 0; j < headers.length; j++) {
      obj[headers[j]] = data[i][j];
    }
    rows.push(obj);
  }
  return rows;
}`;

  const copyCodeToClipboard = () => {
    navigator.clipboard.writeText(sampleAppsScriptCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2500);
  };

  const handleTestConnection = async () => {
    if (!scriptUrl.trim()) {
      setTestStatus('error');
      setTestMessage('Masukkan URL Web App Apps Script terlebih dahulu.');
      return;
    }
    setTestStatus('testing');
    setTestMessage('Menguji koneksi ke Google Apps Script...');
    try {
      const target = scriptUrl.includes('?')
        ? `${scriptUrl}&action=ping`
        : `${scriptUrl}?action=ping`;
      const response = await fetch(target, { method: 'GET', mode: 'cors' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (data.status === 'success') {
        setTestStatus('success');
        setTestMessage(`Terhubung dengan ${data.school || 'SMKN 1 Sidayu'} (${data.message})`);
        localStorage.setItem('smkn1sidayu_apps_script_url', scriptUrl.trim());
      } else {
        setTestStatus('error');
        setTestMessage(data.message || 'Gagal memverifikasi endpoint.');
      }
    } catch (err: any) {
      setTestStatus('error');
      setTestMessage(
        `Gagal terhubung (${err?.message || 'periksa hak akses Web App "Anyone"'}).`
      );
    }
  };

  const handleTriggerAutoSetup = async () => {
    if (!scriptUrl.trim()) {
      setTestStatus('error');
      setTestMessage('Masukkan URL Web App terlebih dahulu.');
      return;
    }
    setTestStatus('testing');
    setTestMessage('Mengirim perintah pembuatan sheet otomatis...');
    try {
      const target = scriptUrl.includes('?')
        ? `${scriptUrl}&action=setup_all_sheets`
        : `${scriptUrl}?action=setup_all_sheets`;
      await fetch(target, { method: 'GET', mode: 'no-cors' });
      setTestStatus('success');
      setTestMessage('Perintah pembuatan tabel otomatis telah dikirim ke Google Sheets Anda.');
    } catch (err: any) {
      setTestStatus('error');
      setTestMessage(`Gagal mengirim perintah: ${err?.message}`);
    }
  };

  const handleSendSampleScore = async () => {
    if (!scriptUrl.trim()) {
      setTestStatus('error');
      setTestMessage('Masukkan URL Web App terlebih dahulu.');
      return;
    }
    setTestStatus('testing');
    setTestMessage('Mengirim contoh nilai murid...');
    try {
      await fetch(scriptUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'submit_quiz_score',
          nisn: '0074128931',
          studentName: 'Ahmad Fauzi',
          className: 'X TKJ 1',
          major: 'TKJ (Teknik Komputer dan Jaringan)',
          quizTitle: 'Asesmen Kompetensi Kejuruan (AKM) CBT',
          scoreEarned: 85,
          totalPossible: 100,
          finalScore: 85,
          passingGrade: 75,
        }),
      });
      setTestStatus('success');
      setTestMessage('Contoh nilai berhasil dikirim ke tab "Nilai_Kuis_AKM".');
    } catch (err: any) {
      setTestStatus('error');
      setTestMessage(`Gagal mengirim data: ${err?.message}`);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-3xl w-full flex flex-col max-h-[90vh] overflow-hidden">
        {/* Calm Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-emerald-50 text-[#059669]">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Cloud Database, Google Drive &amp; REST API
              </h2>
              <p className="text-xs text-slate-500">
                Infrastruktur online untuk 1.000+ murid serentak &amp; integrasi Google Sheets
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="px-6 pt-3 border-b border-slate-200 flex items-center gap-2 overflow-x-auto bg-slate-50">
          {[
            { id: 'cloud', label: 'Cloud & Drive (1.000+ Murid)', icon: Cloud },
            { id: 'connect', label: 'Sheets URL', icon: Send },
            { id: 'code', label: 'Kode Apps Script', icon: Database },
            { id: 'tables', label: 'Daftar Tabel', icon: ShieldCheck },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSubTab(tab.id as any)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap cursor-pointer transition-colors ${
                  isActive
                    ? 'border-[#059669] text-[#047857] bg-white rounded-t-xl'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-sm">
          {activeSubTab === 'cloud' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
                  <div className="flex items-center gap-2 text-[#047857] font-bold text-xs">
                    <Database className="w-4 h-4" />
                    <span>Database Utama: Cloud Firestore</span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    Menangani 1.000+ murid login dan mengerjakan AKM CBT serentak tanpa bentrok baris seperti Google Sheets/Drive.
                  </p>
                  <p className="text-[11px] font-mono text-[#047857]">
                    API: {apiHealth?.apiReady ? 'Aktif (/api/health OK)' : 'Memeriksa...'} · {apiHealth?.capacityLabel || '1.000+ murid'}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="flex items-center gap-2 text-slate-900 font-bold text-xs">
                    <HardDrive className="w-4 h-4 text-[#059669]" />
                    <span>Peran Google Drive</span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    Google Drive paling tepat menyimpan file besar (PDF modul, video praktik, LKPD). Tempel tautan Drive di menu <strong>Unggah Materi</strong> agar divalidasi API.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#059669]" />
                  <span>Manajemen Peran Akun Google Terdaftar</span>
                </h3>
                <button
                  type="button"
                  onClick={() => void refreshCloudStatus()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-[#059669] ${isCheckingApi || loadingUsers ? 'animate-spin' : ''}`} />
                  <span>Segarkan</span>
                </button>
              </div>

              {roleNotice && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-[#047857]">
                  {roleNotice}
                </div>
              )}

              {!cloudUser ? (
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
                  Anda sedang menggunakan <strong>Mode Demo Lokal</strong>. Masuk menggunakan tombol <strong>Masuk dengan Google</strong> (akun Admin: <span className="font-mono">ahmadwibowo62@guru.sma.belajar.id</span>) untuk mengelola peran guru, wali kelas, kepala sekolah, dan murid secara online.
                </div>
              ) : registeredUsers.length === 0 ? (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                  {loadingUsers
                    ? 'Memuat daftar pengguna Cloud Firestore...'
                    : 'Belum ada pengguna lain yang masuk dengan Google.'}
                </div>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {registeredUsers.map((u) => (
                    <div
                      key={u.uid}
                      className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs bg-white"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">{u.displayName}</p>
                        <p className="text-slate-500">
                          {u.className} · {u.major}
                        </p>
                      </div>
                      {cloudUser.role === 'Admin' ? (
                        <select
                          value={u.role}
                          onChange={(e) => void handleRoleChange(u.uid, e.target.value as CloudRole)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold text-slate-800"
                        >
                          <option value="Siswa">Murid</option>
                          <option value="Guru">Guru</option>
                          <option value="Wali Kelas">Wali Kelas</option>
                          <option value="Kepala Sekolah">Kepala Sekolah</option>
                          <option value="Admin">Admin</option>
                        </select>
                      ) : (
                        <span className="font-semibold text-[#047857]">
                          {u.role === 'Siswa' ? 'Murid' : u.role}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeSubTab === 'connect' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1.5 leading-relaxed">
                <p className="font-bold text-slate-900">Langkah Singkat:</p>
                <p>1. Salin kode dari tab <strong>2. Kode Apps Script</strong> ke menu <em>Ekstensi &gt; Apps Script</em> di Google Sheets Anda.</p>
                <p>2. Klik <strong>Terapkan &gt; Deployment Baru &gt; Web App</strong> (pilih akses: <em>Siapa saja</em>).</p>
                <p>3. Tempel URL Web App tersebut di bawah ini lalu simpan.</p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                  URL Web App Google Apps Script
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    value={scriptUrl}
                    onChange={(e) => setScriptUrl(e.target.value)}
                    placeholder="https://script.google.com/macros/s/.../exec"
                    className="flex-1 px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#059669]"
                  />
                  <button
                    type="button"
                    onClick={handleSaveUrl}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold cursor-pointer shrink-0"
                  >
                    <Save className="w-4 h-4" />
                    <span>Simpan URL</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleTestConnection}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-[#059669]" />
                  <span>Uji Koneksi</span>
                </button>
                <button
                  type="button"
                  onClick={handleTriggerAutoSetup}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5 text-amber-600" />
                  <span>Buat Tabel Otomatis</span>
                </button>
                <button
                  type="button"
                  onClick={handleSendSampleScore}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5 text-[#059669]" />
                  <span>Kirim Data Contoh</span>
                </button>
              </div>

              {testStatus !== 'idle' && (
                <div
                  className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
                    testStatus === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-[#047857]'
                      : testStatus === 'error'
                      ? 'bg-rose-50 border-rose-200 text-rose-800'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  {testStatus === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : testStatus === 'error' ? (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <RefreshCw className="w-4 h-4 shrink-0 mt-0.5 animate-spin" />
                  )}
                  <span>{testMessage}</span>
                </div>
              )}
            </div>
          )}

          {activeSubTab === 'code' && (
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Kode Script (Code.gs)</h3>
                  <p className="text-xs text-slate-500">
                    Salin seluruh kode ini ke Apps Script Google Spreadsheet Anda.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={copyCodeToClipboard}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold cursor-pointer self-start"
                >
                  {copiedCode ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedCode ? 'Berhasil Disalin' : 'Salin Semua Kode'}</span>
                </button>
              </div>

              <pre className="bg-slate-900 text-slate-100 p-4 rounded-xl text-xs font-mono leading-relaxed overflow-x-auto max-h-[340px]">
                {sampleAppsScriptCode}
              </pre>
            </div>
          )}

          {activeSubTab === 'tables' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 leading-relaxed">
                <strong>Hak Akses Terbatas:</strong> Konfigurasi Google Sheets hanya dapat dibuka oleh akun <strong>Admin IT / Superadmin</strong>. Murid dan Guru tidak dapat mengubah URL database.
              </div>

              <div className="space-y-2">
                <h3 className="text-sm font-bold text-slate-900">
                  Tabel yang Dibuat Otomatis di Spreadsheet
                </h3>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
                  {[
                    { name: 'Data_Pengguna_Role', desc: 'Akun Guru, Murid, Wali Kelas, Kepsek, dan Admin.' },
                    { name: 'Daftar_Kelas', desc: 'Daftar rombel 4 jurusan (TKR, TITL, APHPi, TKJ).' },
                    { name: 'Data_Siswa', desc: 'NISN, nama lengkap, kelas, dan status aktif murid.' },
                    { name: 'Nilai_Kuis_AKM', desc: 'Rekap otomatis skor kuis CBT AKM dan ketuntasan KKM.' },
                    { name: 'Presensi_Siswa', desc: 'Catatan kehadiran murid per pertemuan.' },
                    { name: 'Monitoring_Kepala_Sekolah', desc: 'Rekap progres KBM dan mutu tiap program keahlian.' },
                  ].map((tbl) => (
                    <div key={tbl.name} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                      <span className="font-mono font-bold text-[#047857]">{tbl.name}</span>
                      <span className="text-slate-600">{tbl.desc}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
