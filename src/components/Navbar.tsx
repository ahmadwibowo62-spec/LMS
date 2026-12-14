import React, { useState, useRef, useEffect } from 'react';
import { SchoolLogo } from './SchoolLogo';
import { useToast } from './ToastContext';
import type { CloudUserProfile } from '../services/firestoreLms';
import {
  LayoutDashboard,
  BookOpen,
  User,
  Bell,
  X,
  ChevronDown,
  LogOut,
  KeyRound,
  Settings,
  Award,
  FileText,
  HelpCircle,
  FileSpreadsheet,
  MessageCircle,
  NotebookPen,
} from 'lucide-react';

export type UserRole = 'Superadmin' | 'Admin' | 'Guru' | 'Siswa' | 'Wali Kelas' | 'Kepala Sekolah';

export interface NavbarProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  activeRole: UserRole;
  onChangeRole: (role: UserRole) => void;
  cloudUser?: CloudUserProfile | null;
  onOpenSheetsModal?: () => void;
  onLogout?: () => void;
}

export function getUserInfoByRole(role: UserRole) {
  switch (role) {
    case 'Guru':
      return {
        name: 'Wahyu Wibowo, S.Pd.',
        initials: 'WW',
        idLabel: 'NIP. 19850614 201001 1 012',
        email: 'wahyu.wibowo@smkn1sidayu.sch.id',
        subtitle: 'Guru Teknik Komputer & Jaringan',
      };
    case 'Siswa':
      return {
        name: 'Ahmad Fauzi',
        initials: 'AF',
        idLabel: 'NISN: 0074128931',
        email: 'ahmad.fauzi@murid.smkn1sidayu.sch.id',
        subtitle: 'Murid Kelas X TKJ 1',
      };
    case 'Kepala Sekolah':
      return {
        name: 'Drs. H. M. Zainuri, M.M.',
        initials: 'MZ',
        idLabel: 'NIP. 19680510 199403 1 007',
        email: 'kepsek@smkn1sidayu.sch.id',
        subtitle: 'Kepala Sekolah SMKN 1 Sidayu',
      };
    case 'Wali Kelas':
      return {
        name: 'Budi Santoso, M.T.',
        initials: 'BS',
        idLabel: 'NIP. 19790412 200501 1 004',
        email: 'budi.santoso@smkn1sidayu.sch.id',
        subtitle: 'Wali Kelas XI TKJ 2',
      };
    default:
      return {
        name: 'Administrator Sistem',
        initials: 'AD',
        idLabel: 'ID: ADM-001',
        email: 'admin@smkn1sidayu.sch.id',
        subtitle: 'Admin IT & Tata Usaha',
      };
  }
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  onSelectTab,
  activeRole,
  onChangeRole,
  cloudUser,
  onOpenSheetsModal,
  onLogout,
}) => {
  const { showToast } = useToast();
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(3);
  const [activeInfoModal, setActiveInfoModal] = useState<'password' | 'help' | 'school' | null>(null);
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');

  const dropdownRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  const fallbackInfo = getUserInfoByRole(activeRole);
  const displayName = cloudUser?.displayName || fallbackInfo.name;
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || fallbackInfo.initials;

  const userInfo = {
    name: displayName,
    initials,
    idLabel: cloudUser?.email || fallbackInfo.idLabel,
    email: cloudUser?.email || fallbackInfo.email,
    subtitle: cloudUser
      ? `${cloudUser.className} · Akun Google Terverifikasi`
      : fallbackInfo.subtitle,
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setUserDropdownOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setNotificationsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const dockItems = [
    { id: 'dashboard', label: 'Beranda', icon: LayoutDashboard },
    { id: 'courses', label: 'Kelas', icon: BookOpen },
    { id: 'chat', label: 'Obrolan', icon: MessageCircle },
    { id: 'assignments', label: 'Tugas', icon: FileText },
    ...(activeRole === 'Siswa' ? [{ id: 'jurnal', label: 'Jurnal', icon: NotebookPen }] : []),
    { id: 'grades', label: 'Nilai', icon: Award },
    { id: 'profile', label: 'Profil', icon: User },
  ];

  const [notifications, setNotifications] = useState([
    {
      id: 1,
      title: 'Tugas Baru: Pemrograman Web X TKJ 1',
      time: '15 menit yang lalu',
      targetTab: 'assignments',
      unread: true,
    },
    {
      id: 2,
      title: 'Jadwal PTS Semester Ganjil 2026/2027',
      time: '2 jam yang lalu',
      targetTab: 'dashboard',
      unread: true,
    },
    {
      id: 3,
      title: 'Materi Pertemuan 6 telah ditambahkan',
      time: '1 hari yang lalu',
      targetTab: 'courses',
      unread: true,
    },
  ]);

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPass.trim() || newPass !== confirmPass) {
      showToast('Pastikan kata sandi baru terisi dan cocok dengan konfirmasi.', 'warning');
      return;
    }
    setNewPass('');
    setConfirmPass('');
    setActiveInfoModal(null);
    showToast('Kata sandi akun berhasil diperbarui.');
  };

  return (
    <>
      {/* Clean Translucent Top Header */}
      <header className="relative md:sticky md:top-0 z-30 bg-white/75 backdrop-blur-xl border-b border-slate-200/70">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-14 sm:h-16 gap-6">
            {/* Zone 1: Brand Wordmark */}
            <button
              type="button"
              onClick={() => onSelectTab('dashboard')}
              className="flex items-center gap-2.5 cursor-pointer select-none shrink-0 text-left"
            >
              <SchoolLogo size="navbar" className="max-h-[32px]" />
              <span className="font-extrabold text-base sm:text-lg tracking-tight text-slate-900 whitespace-nowrap">
                LMS SMKN 1 Sidayu
              </span>
            </button>

            {/* Zone 2: Quiet Academic Period Label (Desktop) */}
            <div className="hidden lg:flex items-center gap-2 text-xs text-slate-500 font-medium whitespace-nowrap">
              <span>SMKN 1 Sidayu Gresik</span>
              <span aria-hidden="true">·</span>
              <span>Semester Ganjil 2026/2027</span>
            </div>

            {/* Zone 3: Quick Actions & Account */}
            <div className="flex items-center gap-2 shrink-0">
              {(activeRole === 'Admin' || activeRole === 'Superadmin') && onOpenSheetsModal && (
                <button
                  type="button"
                  onClick={onOpenSheetsModal}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200/80 bg-white/80 hover:bg-emerald-50 hover:border-emerald-300 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4 text-[#059669]" />
                  <span>Cloud &amp; Database</span>
                </button>
              )}

              {/* Notifications */}
              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  onClick={() => setNotificationsOpen(!notificationsOpen)}
                  className="relative p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-900/5 transition-colors cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center"
                  aria-label="Notifikasi"
                >
                  <Bell className="w-5 h-5" />
                  {unreadCount > 0 && (
                    <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-600 text-[10px] font-bold text-white tabular-nums">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notificationsOpen && (
                  <div className="absolute right-0 mt-2 w-80 rounded-2xl bg-white/95 backdrop-blur-xl text-slate-800 shadow-xl border border-slate-200 py-2 z-50">
                    <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between">
                      <h3 className="font-bold text-sm text-slate-900">Notifikasi</h3>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setUnreadCount(0);
                            setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
                          }}
                          className="text-xs text-[#059669] hover:text-[#047857] font-semibold cursor-pointer"
                        >
                          Tandai dibaca
                        </button>
                      )}
                    </div>

                    <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                      {notifications.map((notif) => (
                        <button
                          key={notif.id}
                          type="button"
                          onClick={() => {
                            setNotificationsOpen(false);
                            onSelectTab(notif.targetTab);
                          }}
                          className={`w-full text-left p-3.5 hover:bg-slate-50 transition-colors cursor-pointer block ${
                            notif.unread && unreadCount > 0 ? 'bg-emerald-50/40' : ''
                          }`}
                        >
                          <p className="text-sm font-semibold text-slate-900 leading-snug">
                            {notif.title}
                          </p>
                          <span className="text-xs text-slate-500 mt-1 block">{notif.time}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* User Menu */}
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  className="flex items-center gap-2 p-1.5 rounded-xl hover:bg-slate-900/5 transition-colors cursor-pointer min-h-[40px]"
                  aria-expanded={userDropdownOpen}
                >
                  <div className="w-8 h-8 rounded-full bg-[#059669] flex items-center justify-center font-bold text-xs text-white shrink-0">
                    {userInfo.initials}
                  </div>
                  <div className="hidden sm:flex flex-col text-left">
                    <span className="text-xs font-bold text-slate-900 leading-tight truncate max-w-[130px]">
                      {userInfo.name}
                    </span>
                    <span className="text-xs text-slate-500">
                      {activeRole === 'Siswa' ? 'Murid' : activeRole}
                    </span>
                  </div>
                  <ChevronDown className="w-4 h-4 text-slate-500 hidden sm:block" />
                </button>

                {userDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-white/95 backdrop-blur-xl text-slate-800 shadow-xl border border-slate-200 py-1.5 z-50">
                    <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/80">
                      <p className="text-sm font-bold text-slate-900">{userInfo.name}</p>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums">{userInfo.idLabel}</p>
                      {(!cloudUser || cloudUser.role === 'Admin') && (
                        <div className="mt-2.5">
                          <label
                            htmlFor="navbar-role-select"
                            className="block text-xs font-medium text-slate-600 mb-1"
                          >
                            Ganti Peran Tampilan
                          </label>
                          <select
                            id="navbar-role-select"
                            value={activeRole}
                            onChange={(e) => {
                              const nextRole = e.target.value as UserRole;
                              onChangeRole(nextRole);
                              showToast(
                                `Dialihkan ke tampilan ${nextRole === 'Siswa' ? 'Murid' : nextRole}`,
                                'info'
                              );
                            }}
                            className="w-full bg-white text-slate-900 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                          >
                            <option value="Guru">Guru</option>
                            <option value="Siswa">Murid</option>
                            <option value="Wali Kelas">Wali Kelas</option>
                            <option value="Kepala Sekolah">Kepala Sekolah</option>
                            <option value="Admin">Admin</option>
                          </select>
                        </div>
                      )}
                    </div>

                    <div className="py-1">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectTab('profile');
                          setUserDropdownOpen(false);
                        }}
                        className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs text-slate-700 hover:bg-slate-100 font-medium text-left cursor-pointer"
                      >
                        <User className="w-4 h-4 text-[#059669]" />
                        Profil Akun
                      </button>

                      {(activeRole === 'Superadmin' || activeRole === 'Admin') && onOpenSheetsModal && (
                        <button
                          type="button"
                          onClick={() => {
                            setUserDropdownOpen(false);
                            onOpenSheetsModal();
                          }}
                          className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs text-slate-700 hover:bg-slate-100 font-medium text-left cursor-pointer"
                        >
                          <FileSpreadsheet className="w-4 h-4 text-[#059669]" />
                          Cloud, Drive &amp; Peran
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setActiveInfoModal('password');
                          setUserDropdownOpen(false);
                        }}
                        className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs text-slate-700 hover:bg-slate-100 font-medium text-left cursor-pointer"
                      >
                        <KeyRound className="w-4 h-4 text-amber-600" />
                        Ganti Kata Sandi
                      </button>

                      {(activeRole === 'Superadmin' || activeRole === 'Admin') && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveInfoModal('school');
                            setUserDropdownOpen(false);
                          }}
                          className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs text-slate-700 hover:bg-slate-100 font-medium text-left cursor-pointer"
                        >
                          <Settings className="w-4 h-4 text-slate-600" />
                          Informasi Sekolah
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setActiveInfoModal('help');
                          setUserDropdownOpen(false);
                        }}
                        className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs text-slate-700 hover:bg-slate-100 font-medium text-left cursor-pointer"
                      >
                        <HelpCircle className="w-4 h-4 text-sky-600" />
                        Bantuan Singkat
                      </button>
                    </div>

                    <div className="border-t border-slate-100 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setUserDropdownOpen(false);
                          if (onLogout) onLogout();
                        }}
                        className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs text-rose-600 hover:bg-rose-50 font-semibold text-left cursor-pointer"
                      >
                        <LogOut className="w-4 h-4 text-rose-600" />
                        Keluar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Modern Floating Translucent Bottom Navigation Dock */}
      <nav
        aria-label="Navigasi utama LMS"
        className={`fixed bottom-3 sm:bottom-5 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.25rem)] ${
          dockItems.length === 7 ? 'max-w-2xl' : 'max-w-xl'
        }`}
      >
        <div
          className={`bg-white/65 backdrop-blur-2xl border border-white/80 ring-1 ring-slate-900/8 shadow-[0_14px_40px_-8px_rgba(15,23,42,0.18)] rounded-2xl px-1.5 sm:px-2 py-1.5 grid ${
            dockItems.length === 7 ? 'grid-cols-7' : 'grid-cols-6'
          } gap-0.5 sm:gap-1`}
        >
          {dockItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative flex flex-col items-center justify-center min-h-[46px] px-1 py-1.5 rounded-xl transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-[#059669]/12 text-[#047857]'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-900/5'
                }`}
              >
                <Icon
                  className={`w-4 h-4 sm:w-5 sm:h-5 transition-transform duration-150 ${
                    isActive ? 'text-[#059669] scale-105' : ''
                  }`}
                />
                <span
                  className={`text-[10px] sm:text-[11px] mt-0.5 leading-none tracking-tight ${
                    isActive ? 'font-bold text-[#047857]' : 'font-medium'
                  }`}
                >
                  {item.label}
                </span>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="mt-1 w-4 h-0.5 rounded-full bg-[#059669]"
                  />
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Clean Info Modals */}
      {activeInfoModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {activeInfoModal === 'password'
                  ? 'Ganti Kata Sandi'
                  : activeInfoModal === 'school'
                  ? 'Informasi Sekolah'
                  : 'Panduan Singkat LMS'}
              </h3>
              <button
                type="button"
                onClick={() => setActiveInfoModal(null)}
                aria-label="Tutup"
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {activeInfoModal === 'password' && (
              <form onSubmit={handlePasswordSubmit} className="space-y-3.5 text-sm">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kata Sandi Baru</label>
                  <input
                    type="password"
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-[#059669] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Ulangi Kata Sandi Baru
                  </label>
                  <input
                    type="password"
                    value={confirmPass}
                    onChange={(e) => setConfirmPass(e.target.value)}
                    placeholder="Ketik ulang kata sandi baru"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-[#059669] focus:outline-none"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveInfoModal(null)}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-semibold text-xs hover:bg-slate-50 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-[#059669] hover:bg-[#047857] text-white font-semibold text-xs cursor-pointer"
                  >
                    Simpan
                  </button>
                </div>
              </form>
            )}

            {activeInfoModal === 'school' && (
              <div className="space-y-2.5 text-sm text-slate-700">
                <p><strong>Sekolah:</strong> SMKN 1 Sidayu Gresik (NPSN: 20500472)</p>
                <p><strong>Tahun Pelajaran:</strong> 2026/2027 · Semester Ganjil</p>
                <p><strong>Program Keahlian:</strong> TKR, TITL, APHPi, dan TKJ</p>
                <div className="flex justify-end pt-3">
                  <button
                    type="button"
                    onClick={() => setActiveInfoModal(null)}
                    className="px-4 py-2 rounded-xl bg-[#059669] text-white font-semibold text-xs cursor-pointer"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            )}

            {activeInfoModal === 'help' && (
              <div className="space-y-2.5 text-sm text-slate-700 leading-relaxed">
                <p><strong>1. Navigasi Bawah:</strong> Gunakan bilah transparan di bagian bawah layar untuk berpindah cepat antara Beranda, Kelas, Obrolan, Tugas, {activeRole === 'Siswa' ? 'Jurnal, ' : ''}Nilai, dan Profil.</p>
                <p><strong>2. Ruang Kelas Teams:</strong> Buka menu <em>Kelas</em> untuk berdiskusi per saluran (# Umum, # Praktikum), membuka catatan kelas, atau memulai rapat tatap muka.</p>
                <p><strong>3. Ujian AKM CBT:</strong> Buka menu <em>Tugas</em> untuk mengerjakan ujian atau membuat soal baru.</p>
                <p><strong>4. Bantuan IT:</strong> Hubungi Admin IT di <span className="font-mono text-[#047857]">admin@smkn1sidayu.sch.id</span>.</p>
                <div className="flex justify-end pt-3">
                  <button
                    type="button"
                    onClick={() => setActiveInfoModal(null)}
                    className="px-4 py-2 rounded-xl bg-[#059669] text-white font-semibold text-xs cursor-pointer"
                  >
                    Mengerti
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
