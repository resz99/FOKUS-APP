import { useEffect, useMemo, useState } from 'react';
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut } from 'firebase/auth';
import { auth } from './lib/firebase.js';
import { isFirebaseConfigured } from './firebase-config.js';
import { firestoreBackend, localBackend } from './lib/backend.js';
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
  { id: 'hari-ini', label: 'Hari ini', icon: IconToday, Comp: Today },
  { id: 'target', label: 'Target', icon: IconTarget, Comp: Goals },
  { id: 'konten', label: 'Konten', icon: IconContent, Comp: Content },
  { id: 'sehat', label: 'Sehat', icon: IconHealth, Comp: Health },
  { id: 'evaluasi', label: 'Evaluasi', icon: IconReview, Comp: Review },
];
const SETTINGS = { id: 'pengaturan', label: 'Pengaturan', icon: IconGear, Comp: Settings };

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
  const { loading, loadError, api } = useData();
  useEffect(() => { handleStravaCallback(api, toast); }, [api]);
  const page = [...PAGES, SETTINGS].find((p) => p.id === route) || PAGES[0];
  useEffect(() => { document.title = `${page.label} · Fokus`; }, [page]);
  const Comp = page.Comp;
  const current = (p) => (page.id === p.id ? 'page' : undefined);
  return (
    <div className="app">
      <nav className="sidebar" aria-label="Navigasi utama">
        <div className="brand"><Logo /> Fokus</div>
        {[...PAGES, SETTINGS].map((p) => (
          <a key={p.id} href={`#/${p.id}`} className="nav-item" aria-current={current(p)}><p.icon /> {p.label}</a>
        ))}
      </nav>
      <div className="shell">
        <header className="topbar">
          <div className="brand"><Logo /> Fokus</div>
          {user.demo && <span className="demo-note" title="Data hanya tersimpan di browser ini">Mode demo</span>}
          <a href="#/pengaturan" className="icon-btn" aria-label="Pengaturan" aria-current={current(SETTINGS)}><IconGear /></a>
        </header>
        <main>
          {loading && loadError && (
            <div className="state" role="alert">
              <p>Data belum bisa dimuat. Periksa koneksi internet, lalu muat ulang.</p>
              <p className="small">{loadError}</p>
              <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>Muat ulang</button>
            </div>
          )}
          {loading && !loadError && <div className="state" role="status">Memuat datamu</div>}
          {!loading && <Comp user={user} />}
        </main>
      </div>
      <nav className="bottomnav" aria-label="Navigasi bawah">
        {PAGES.map((p) => (
          <a key={p.id} href={`#/${p.id}`} aria-current={current(p)}><p.icon /><span>{p.label}</span></a>
        ))}
      </nav>
    </div>
  );
}

function Splash() {
  return <div className="splash" role="status" aria-label="Memuat Fokus"><Logo size={48} /></div>;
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
        toast('Login gagal: ' + (e.code || e.message), 'error');
      }
    } finally { setBusy(false); }
  };
  return (
    <main className="login">
      <div>
        <h1><span className="mark">Fokus</span></h1>
        <p>Agenda untuk tugas harian, target, konten, dan kesehatan. Isinya sama di HP dan laptop.</p>
        <button type="button" className="btn btn-primary" onClick={login} disabled={busy}>
          {busy ? 'Menghubungkan' : 'Masuk dengan Google'}
        </button>
      </div>
      <Toasts />
    </main>
  );
}

export function doLogout() { if (auth) signOut(auth); }
