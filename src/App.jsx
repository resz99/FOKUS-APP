import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut } from 'firebase/auth';
import { auth } from './lib/firebase.js';
import { isFirebaseConfigured } from './firebase-config.js';
import { firestoreBackend, localBackend } from './lib/backend.js';
import { applyLang, getLang, onLangChange, tr } from './lib/i18n.js';
import { DataProvider, useData } from './lib/store.jsx';
import { listenForeground } from './lib/push.js';
import { handleStravaCallback } from './lib/strava.js';
import { Toasts, toast } from './components/ui.jsx';
import { IconContent, IconGear, IconHealth, IconReview, IconTarget, IconToday, Logo } from './components/icons.jsx';
import Today from './pages/Today.jsx';
import Goals from './pages/Goals.jsx';
import Content from './pages/Content.jsx';
import Health from './pages/Health.jsx';
import Review from './pages/Review.jsx';
import Settings from './pages/Settings.jsx';

const PAGES = [
  { id: 'hari-ini', get label() { return tr('Hari ini', 'Today'); }, icon: IconToday, Comp: Today },
  { id: 'target', get label() { return tr('Target', 'Goals'); }, icon: IconTarget, Comp: Goals },
  { id: 'konten', get label() { return tr('Konten', 'Content'); }, icon: IconContent, Comp: Content },
  { id: 'sehat', get label() { return tr('Sehat', 'Health'); }, icon: IconHealth, Comp: Health },
  { id: 'evaluasi', get label() { return tr('Evaluasi', 'Review'); }, icon: IconReview, Comp: Review },
];
const SETTINGS = { id: 'pengaturan', get label() { return tr('Pengaturan', 'Settings'); }, icon: IconGear, Comp: Settings };

function useHashRoute() {
  const read = () => window.location.hash.replace(/^#\/?/, '') || 'hari-ini';
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const on = () => { setRoute(read()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

export default function App() {
  // Ganti bahasa menggambar ulang semua halaman dari sini
  useSyncExternalStore(onLangChange, getLang);
  const [user, setUser] = useState(isFirebaseConfigured ? undefined : { uid: 'demo', demo: true });

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    return onAuthStateChanged(auth, (u) => setUser(u || null));
  }, []);

  const backend = useMemo(() => {
    if (!user) return null;
    if (user.demo) return localBackend();
    const b = firestoreBackend(user.uid);
    b.putRoot({ email: user.email || '', lastSeen: Date.now() }).catch(() => {});
    return b;
  }, [user?.uid]);

  useEffect(() => { if (user && !user.demo) listenForeground(); }, [user?.uid]);

  if (user === undefined) return <Splash />;
  if (!user) return <Login />;
  return (
    <DataProvider backend={backend}>
      <Shell user={user} />
      <Toasts />
    </DataProvider>
  );
}

function Shell({ user }) {
  const route = useHashRoute();
  const { loading, loadError, api, settings } = useData();
  useEffect(() => { handleStravaCallback(api, toast); }, [api]);
  // Bahasa yang dipilih di perangkat lain ikut dipakai di sini
  useEffect(() => { if (settings.language) applyLang(settings.language); }, [settings.language]);
  const page = [...PAGES, SETTINGS].find((p) => p.id === route) || PAGES[0];
  const { label } = page;
  useEffect(() => { document.title = `${label} · Fokus`; }, [label]);
  const Comp = page.Comp;
  const current = (p) => (page.id === p.id ? 'page' : undefined);
  return (
    <div className="app">
      <nav className="sidebar" aria-label={tr('Navigasi utama', 'Main navigation')}>
        <div className="brand"><Logo /> Fokus</div>
        {[...PAGES, SETTINGS].map((p) => (
          <a key={p.id} href={`#/${p.id}`} className="nav-item" aria-current={current(p)}><p.icon /> {p.label}</a>
        ))}
      </nav>
      <div className="shell">
        <header className="topbar">
          <div className="brand"><Logo /> Fokus</div>
          {user.demo && <span className="demo-note" title={tr('Data hanya tersimpan di browser ini', 'Data is only saved in this browser')}>{tr('Mode demo', 'Demo mode')}</span>}
          <a href="#/pengaturan" className="icon-btn" aria-label={SETTINGS.label} aria-current={current(SETTINGS)}><IconGear /></a>
        </header>
        <main>
          {loading && loadError && (
            <div className="state" role="alert">
              <p>{tr('Data belum bisa dimuat. Periksa koneksi internet, lalu muat ulang.', 'Your data could not be loaded. Check your internet connection, then reload.')}</p>
              <p className="small">{loadError}</p>
              <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>{tr('Muat ulang', 'Reload')}</button>
            </div>
          )}
          {loading && !loadError && <div className="state" role="status">{tr('Memuat datamu', 'Loading your data')}</div>}
          {!loading && <Comp user={user} />}
        </main>
      </div>
      <nav className="bottomnav" aria-label={tr('Navigasi bawah', 'Bottom navigation')}>
        {PAGES.map((p) => (
          <a key={p.id} href={`#/${p.id}`} aria-current={current(p)}><p.icon /><span>{p.label}</span></a>
        ))}
      </nav>
    </div>
  );
}

function Splash() {
  return <div className="splash" role="status" aria-label={tr('Memuat Fokus', 'Loading Fokus')}><Logo size={48} /></div>;
}

function Login() {
  const [busy, setBusy] = useState(false);
  const login = async () => {
    setBusy(true);
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (e) {
      if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') {
        await signInWithRedirect(auth, provider);
      } else {
        toast(tr('Login gagal: ', 'Sign-in failed: ') + (e.code || e.message), 'error');
      }
    } finally { setBusy(false); }
  };
  return (
    <main className="login">
      <div>
        <h1><span className="mark">Fokus</span></h1>
        <p>{tr('Agenda untuk tugas harian, target, konten, dan kesehatan. Isinya sama di HP dan laptop.', 'A planner for daily tasks, goals, content, and health. The same on your phone and laptop.')}</p>
        <button type="button" className="btn btn-primary" onClick={login} disabled={busy}>
          {busy ? tr('Menghubungkan', 'Connecting') : tr('Masuk dengan Google', 'Sign in with Google')}
        </button>
      </div>
      <Toasts />
    </main>
  );
}

export function doLogout() { if (auth) signOut(auth); }
