import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { Navbar, UserRole } from './components/Navbar';
import { MainViews } from './components/MainViews';
import { LoginView } from './components/LoginView';
import { SchoolLogo } from './components/SchoolLogo';
import { GoogleAppsScriptModal } from './components/GoogleAppsScriptModal';
import { ToastProvider } from './components/ToastContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { auth } from './firebase';
import { CloudUserProfile, ensureCloudUserProfile } from './services/firestoreLms';

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);
  const [currentTab, setCurrentTab] = useState<string>('dashboard');
  const [activeRole, setActiveRole] = useState<UserRole>('Guru');
  const [isAppsScriptOpen, setIsAppsScriptOpen] = useState<boolean>(false);
  const [cloudUser, setCloudUser] = useState<CloudUserProfile | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser && fbUser.emailVerified) {
        try {
          const profile = await ensureCloudUserProfile(fbUser);
          setCloudUser(profile);
          setActiveRole(profile.role);
          setIsLoggedIn(true);

          const token = await fbUser.getIdToken();
          void fetch('/api/auth/verify', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
          }).catch(() => undefined);
        } catch (err) {
          console.error('Gagal memuat profil pengguna cloud:', err);
        }
      } else {
        setCloudUser(null);
      }
      setAuthReady(true);
    });

    return () => unsubscribe();
  }, []);

  const handleLogin = (role: UserRole, _identifier: string) => {
    setActiveRole(role);
    setCurrentTab('dashboard');
    setIsLoggedIn(true);
  };

  const handleLogout = async () => {
    if (auth.currentUser) {
      try {
        await signOut(auth);
      } catch {
        // Abaikan jika sudah keluar
      }
    }
    setCloudUser(null);
    setIsLoggedIn(false);
    setCurrentTab('dashboard');
  };

  return (
    <ErrorBoundary>
      <ToastProvider>
        <div className="min-h-screen bg-[#F8FAFC] bg-[radial-gradient(ellipse_at_top,_rgba(5,150,105,0.06),_transparent_55%)] text-slate-900 flex flex-col font-sans antialiased">
          {!authReady ? (
            <div className="min-h-screen flex items-center justify-center p-6">
              <div className="bg-white border border-slate-200 rounded-2xl px-6 py-5 shadow-xs flex items-center gap-3">
                <div className="w-5 h-5 rounded-full border-2 border-[#059669] border-t-transparent animate-spin" />
                <span className="text-sm font-semibold text-slate-700">
                  Menyiapkan sesi LMS SMKN 1 Sidayu...
                </span>
              </div>
            </div>
          ) : !isLoggedIn ? (
            <LoginView
              onLogin={handleLogin}
              onPreviewWithoutLogin={() => {
                setCloudUser(null);
                setActiveRole('Guru');
                setCurrentTab('dashboard');
                setIsLoggedIn(true);
              }}
            />
          ) : (
            <>
              <Navbar
                currentTab={currentTab}
                onSelectTab={setCurrentTab}
                activeRole={activeRole}
                onChangeRole={(role) => {
                  setActiveRole(role);
                  setCurrentTab('dashboard');
                }}
                cloudUser={cloudUser}
                onOpenSheetsModal={() => setIsAppsScriptOpen(true)}
                onLogout={handleLogout}
              />

              <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-6">
                <MainViews
                  currentTab={currentTab}
                  activeRole={activeRole}
                  cloudUser={cloudUser}
                  onSelectTab={setCurrentTab}
                  onOpenSheetsModal={() => setIsAppsScriptOpen(true)}
                />
              </main>

              <footer className="bg-white/70 backdrop-blur-md text-slate-500 border-t border-slate-200/80 mt-auto pt-5 pb-24 sm:pb-28">
                <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2.5">
                    <SchoolLogo size="sm" className="h-6 w-auto" />
                    <span className="font-semibold text-slate-800">SMKN 1 Sidayu Gresik</span>
                    <span className="hidden sm:inline text-slate-300" aria-hidden="true">·</span>
                    <span className="hidden sm:inline">Jl. Raya Golokan Sidayu, Gresik</span>
                  </div>

                  <div className="flex items-center gap-3 text-center sm:text-right">
                    <span className="text-[#047857] font-medium">
                      &ldquo;Belajar, Berkarya, dan Berprestasi&rdquo;
                    </span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span>&copy; {new Date().getFullYear()} LMS SMKN 1 Sidayu</span>
                  </div>
                </div>
              </footer>
            </>
          )}

          <GoogleAppsScriptModal
            isOpen={isAppsScriptOpen}
            onClose={() => setIsAppsScriptOpen(false)}
            cloudUser={cloudUser}
          />
        </div>
      </ToastProvider>
    </ErrorBoundary>
  );
}
