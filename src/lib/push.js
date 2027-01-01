import { getMessaging, getToken, onMessage, isSupported } from 'firebase/messaging';
import { doc, setDoc } from 'firebase/firestore';
import { app, db } from './firebase.js';
import { tr } from './i18n.js';
import { firebaseConfig, vapidKey, isFirebaseConfigured } from '../firebase-config.js';

const BASE = import.meta.env.BASE_URL;

export function registerSW() {
  if (!('serviceWorker' in navigator)) return Promise.resolve(null);
  const cfg = isFirebaseConfigured ? `?config=${encodeURIComponent(JSON.stringify(firebaseConfig))}` : '';
  return navigator.serviceWorker.register(`${BASE}firebase-messaging-sw.js${cfg}`, { scope: BASE }).catch((e) => {
    console.warn('SW gagal', e);
    return null;
  });
}

export function pushStatus() {
  if (!isFirebaseConfigured) return 'demo';
  if (!('Notification' in window) || !('serviceWorker' in navigator)) return 'unsupported';
  return Notification.permission; // default | granted | denied
}

export async function enablePush(uid) {
  if (!isFirebaseConfigured) throw new Error(tr('Firebase belum dikonfigurasi (Mode Demo).', 'Firebase is not set up (demo mode).'));
  if (!(await isSupported())) {
    throw new Error(tr('Browser ini belum mendukung notifikasi push. Di iPhone: tambahkan ke Layar Utama dulu (iOS 16.4+).', 'This browser does not support push notifications. On iPhone, add Fokus to the Home Screen first (iOS 16.4+).'));
  }
  if (!vapidKey) throw new Error(tr('vapidKey belum diisi di src/firebase-config.js', 'vapidKey is missing in src/firebase-config.js'));
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error(tr('Izin notifikasi ditolak. Aktifkan dari pengaturan browser.', 'Notification permission was denied. Turn it on in your browser settings.'));
  const reg = (await registerSW()) || (await navigator.serviceWorker.ready);
  const messaging = getMessaging(app);
  const token = await getToken(messaging, { vapidKey, serviceWorkerRegistration: reg });
  if (!token) throw new Error(tr('Gagal mendapatkan token notifikasi.', 'Could not get a notification token.'));
  await setDoc(doc(db, 'users', uid, 'tokens', token.slice(-40)), {
    token,
    ua: navigator.userAgent.slice(0, 160),
    updatedAt: Date.now(),
  });
  return token;
}

// Saat aplikasi sedang terbuka, tampilkan notifikasi juga.
export async function listenForeground() {
  if (!isFirebaseConfigured || !(await isSupported())) return;
  const messaging = getMessaging(app);
  onMessage(messaging, async (payload) => {
    const n = payload.notification || {};
    const reg = await navigator.serviceWorker.ready;
    reg.showNotification(n.title || 'Fokus', { body: n.body, icon: `${BASE}icon-192.png` });
  });
}
