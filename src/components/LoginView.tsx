import React, { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import { SchoolLogo } from './SchoolLogo';
import { UserRole } from './Navbar';
import {
  Lock,
  User,
  GraduationCap,
  ShieldCheck,
  Eye,
  EyeOff,
  ArrowRight,
  BookOpen,
  Users,
  Building2,
  X,
  HelpCircle,
  AlertCircle,
  Loader2,
  ChevronDown,
  ChevronUp,
  Cloud,
} from 'lucide-react';

interface LoginViewProps {
  onLogin: (role: UserRole, username: string) => void;
  onPreviewWithoutLogin?: () => void;
}

interface RoleConfig {
  id: UserRole;
  label: string;
  subtitle: string;
  inputLabel: string;
  placeholder: string;
  sampleIdentifier: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ROLE_CONFIGS: RoleConfig[] = [
  {
    id: 'Siswa',
    label: 'Murid',
    subtitle: 'Ahmad Fauzi · X TKJ 1',
    inputLabel: 'NISN (10 digit)',
    placeholder: 'Contoh: 0074128931',
    sampleIdentifier: '0074128931',
    icon: GraduationCap,
  },
  {
    id: 'Guru',
    label: 'Guru',
    subtitle: 'Wahyu Wibowo, S.Pd.',
    inputLabel: 'Email Sekolah / NIP',
    placeholder: 'wahyu.wibowo@smkn1sidayu.sch.id',
    sampleIdentifier: 'wahyu.wibowo@smkn1sidayu.sch.id',
    icon: BookOpen,
  },
  {
    id: 'Wali Kelas',
    label: 'Wali Kelas',
    subtitle: 'Budi Santoso, M.T.',
    inputLabel: 'Email Wali Kelas / NIP',
    placeholder: 'budi.santoso@smkn1sidayu.sch.id',
    sampleIdentifier: 'budi.santoso@smkn1sidayu.sch.id',
    icon: Users,
  },
  {
    id: 'Kepala Sekolah',
    label: 'Kepala Sekolah',
    subtitle: 'Drs. H. M. Zainuri, M.M.',
    inputLabel: 'Email Pimpinan / NIP',
    placeholder: 'kepsek@smkn1sidayu.sch.id',
    sampleIdentifier: 'kepsek@smkn1sidayu.sch.id',
    icon: Building2,
  },
  {
    id: 'Admin',
    label: 'Admin IT',
    subtitle: 'Pengaturan & Cloud',
    inputLabel: 'ID Administrator',
    placeholder: 'admin@smkn1sidayu.sch.id',
    sampleIdentifier: 'admin@smkn1sidayu.sch.id',
    icon: ShieldCheck,
  },
];

export const LoginView: React.FC<LoginViewProps> = ({ onLogin, onPreviewWithoutLogin }) => {
  const [selectedRole, setSelectedRole] = useState<UserRole>('Guru');
  const [identifier, setIdentifier] = useState('wahyu.wibowo@smkn1sidayu.sch.id');
  const [password, setPassword] = useState('smkn1sidayu');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [showForgotHelp, setShowForgotHelp] = useState(false);
  const [showManualForm, setShowManualForm] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const activeConfig = ROLE_CONFIGS.find((r) => r.id === selectedRole) || ROLE_CONFIGS[1];

  const handleGoogleLogin = async () => {
    setGoogleError(null);
    setIsGoogleLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      // App.tsx onAuthStateChanged listener handles cloud profile bootstrap and routing
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setGoogleError('Jendela login Google ditutup sebelum selesai. Silakan coba lagi.');
      } else if (code === 'auth/popup-blocked') {
        setGoogleError('Browser memblokir jendela popup. Izinkan popup untuk situs ini lalu coba lagi.');
      } else {
        setGoogleError('Gagal masuk dengan Google. Pastikan koneksi internet aktif dan akun terverifikasi.');
      }
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleSelectRole = (role: UserRole) => {
    const config = ROLE_CONFIGS.find((r) => r.id === role);
    setSelectedRole(role);
    setFormError(null);
    if (config) {
      setIdentifier(config.sampleIdentifier);
    }
    setPassword('smkn1sidayu');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim()) {
      setFormError(`Mohon isi ${activeConfig.inputLabel} terlebih dahulu.`);
      return;
    }
    if (!password.trim()) {
      setFormError('Mohon masukkan kata sandi akun Anda.');
      return;
    }
    setFormError(null);
    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
      onLogin(selectedRole, identifier.trim());
    }, 250);
  };

  return (
    <div className="min-h-screen w-full bg-[#F8FAFC] bg-[radial-gradient(ellipse_at_top,_rgba(5,150,105,0.09),_transparent_55%)] flex flex-col justify-between font-sans text-slate-900">
      {/* Translucent Top Bar */}
      <header className="w-full bg-white/75 backdrop-blur-xl border-b border-slate-200/70">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <SchoolLogo size="navbar" className="max-h-[34px] shrink-0" />
            <span className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap truncate">
              LMS SMKN 1 Sidayu
            </span>
          </div>

          {onPreviewWithoutLogin && (
            <button
              type="button"
              onClick={onPreviewWithoutLogin}
              className="px-4 py-2 rounded-xl bg-[#059669] hover:bg-[#047857] text-white font-semibold text-sm transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
            >
              <span>Masuk Demo</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* Modern Frosted Glass Login Workspace */}
      <main className="flex-1 w-full max-w-2xl mx-auto px-4 sm:px-6 py-10 sm:py-14 flex flex-col justify-center">
        <div className="text-center mb-8">
          <p className="text-xs font-semibold text-[#047857] mb-2">
            SMKN 1 Sidayu Gresik · Tahun Pelajaran 2026/2027
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 text-balance">
            Selamat Datang di Ruang Belajar Digital
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mt-2.5 max-w-lg mx-auto">
            Masuk dengan akun Google untuk penyimpanan cloud aktif bagi 1.000+ murid, atau pilih mode demo cepat.
          </p>
        </div>

        {/* Cloud Database Google Sign-In Card */}
        <section className="bg-white/95 backdrop-blur-xl rounded-3xl border border-emerald-200/80 ring-1 ring-emerald-900/5 shadow-[0_16px_44px_-12px_rgba(5,150,105,0.16)] p-5 sm:p-6 mb-4 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-50 border border-emerald-200 text-[#047857] flex items-center justify-center shrink-0">
                <Cloud className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900">
                  Masuk Online (Database Cloud Firestore)
                </h2>
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                  Gunakan akun Google / Belajar.id agar tugas, nilai AKM, materi Drive, dan jurnal tersimpan real-time lintas perangkat.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={isGoogleLoading}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#0F172A] hover:bg-slate-800 disabled:opacity-70 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isGoogleLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Menghubungkan...</span>
                </>
              ) : (
                <>
                  <span>Masuk dengan Google</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>

          {googleError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{googleError}</span>
            </div>
          )}
        </section>

        {/* Glass Quick Access Card */}
        <section className="bg-white/85 backdrop-blur-xl rounded-3xl border border-white/80 ring-1 ring-slate-900/5 shadow-[0_16px_44px_-12px_rgba(15,23,42,0.1)] p-5 sm:p-6 mb-4">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-slate-900">Mode Demo Cepat (1 Klik)</h2>
            <span className="text-xs text-slate-500">Simulasi lokal tanpa login Google</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {ROLE_CONFIGS.map((role) => {
              const Icon = role.icon;
              return (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => onLogin(role.id, role.sampleIdentifier)}
                  className="min-h-[58px] px-3.5 py-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 hover:bg-emerald-50 hover:border-emerald-300 text-left transition-all flex items-center gap-3 cursor-pointer group"
                >
                  <div className="w-9 h-9 rounded-xl bg-white border border-slate-200 group-hover:border-emerald-200 flex items-center justify-center text-[#059669] shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-sm font-bold text-slate-900 block truncate">
                      {role.label}
                    </span>
                    <span className="text-xs text-slate-500 block truncate">{role.subtitle}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Glass Credential Form */}
        <section className="bg-white/85 backdrop-blur-xl rounded-3xl border border-white/80 ring-1 ring-slate-900/5 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.08)] overflow-hidden">
          <button
            type="button"
            onClick={() => setShowManualForm((prev) => !prev)}
            className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-slate-50/60 transition-colors cursor-pointer"
          >
            <div>
              <h2 className="text-sm font-bold text-slate-900">Masuk dengan NISN atau Email Sekolah</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Buka formulir untuk mengetik akun secara manual
              </p>
            </div>
            {showManualForm ? (
              <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
            )}
          </button>

          {showManualForm && (
            <div className="px-6 pb-6 pt-2 border-t border-slate-100 space-y-4">
              <div>
                <span className="block text-xs font-semibold text-slate-600 mb-2">Peran Akun</span>
                <div className="flex flex-wrap gap-1.5 bg-slate-100 p-1 rounded-xl">
                  {ROLE_CONFIGS.map((role) => {
                    const isSelected = selectedRole === role.id;
                    return (
                      <button
                        key={role.id}
                        type="button"
                        onClick={() => handleSelectRole(role.id)}
                        className={`flex-1 min-w-[90px] px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          isSelected
                            ? 'bg-white text-[#047857] shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {role.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="login-identifier"
                      className="block text-sm font-semibold text-slate-800 mb-1.5"
                    >
                      {activeConfig.inputLabel}
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5 pointer-events-none" />
                      <input
                        id="login-identifier"
                        type="text"
                        value={identifier}
                        onChange={(e) => {
                          setIdentifier(e.target.value);
                          if (formError) setFormError(null);
                        }}
                        placeholder={activeConfig.placeholder}
                        autoComplete="username"
                        className="w-full min-h-[44px] pl-10 pr-8 py-2 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#059669] focus:border-[#059669]"
                      />
                      {identifier && (
                        <button
                          type="button"
                          onClick={() => setIdentifier('')}
                          aria-label="Hapus isian"
                          className="absolute right-2.5 top-3 text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="login-password"
                        className="text-sm font-semibold text-slate-800"
                      >
                        Kata Sandi
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowForgotHelp((prev) => !prev)}
                        className="text-xs font-medium text-[#047857] hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <HelpCircle className="w-3.5 h-3.5" />
                        <span>Lupa?</span>
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5 pointer-events-none" />
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (formError) setFormError(null);
                        }}
                        placeholder="Masukkan kata sandi"
                        autoComplete="current-password"
                        className="w-full min-h-[44px] pl-10 pr-10 py-2 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#059669] focus:border-[#059669]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label={showPassword ? 'Sembunyikan sandi' : 'Tampilkan sandi'}
                        className="absolute right-3 top-3 text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                {showForgotHelp && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-slate-700 leading-relaxed">
                    <strong>Lupa sandi?</strong> Murid dapat menghubungi Wali Kelas atau Tata Usaha.
                    Guru &amp; staf dapat menghubungi Admin IT (
                    <span className="font-mono text-[#047857]">admin@smkn1sidayu.sch.id</span>).
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full min-h-[46px] py-2.5 px-4 bg-[#059669] hover:bg-[#047857] disabled:opacity-70 text-white font-semibold text-sm rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Membuka ruang belajar...</span>
                    </>
                  ) : (
                    <>
                      <span>Masuk sebagai {activeConfig.label}</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            </div>
          )}
        </section>

        <p className="text-center text-xs text-slate-500 mt-6">
          Program Keahlian: TKR · TITL · APHPi · TKJ
        </p>
      </main>

      <footer className="w-full py-4 text-center text-xs text-slate-500 border-t border-slate-200/80 bg-white/70 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-1.5">
          <span>&copy; {new Date().getFullYear()} SMKN 1 Sidayu Gresik</span>
          <span>Jl. Raya Golokan Sidayu, Kabupaten Gresik, Jawa Timur</span>
        </div>
      </footer>
    </div>
  );
};
