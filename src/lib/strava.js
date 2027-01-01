import { STRAVA_CLIENT_ID, STRAVA_SYNC_FROM } from '../strava-config.js';
import { tr } from './i18n.js';

export const stravaConfigured = Boolean(STRAVA_CLIENT_ID);

const redirectUri = () => `${window.location.origin}${import.meta.env.BASE_URL}?strava=1`;

export function stravaAuthorizeUrl() {
  const p = new URLSearchParams({
    client_id: STRAVA_CLIENT_ID,
    redirect_uri: redirectUri(),
    response_type: 'code',
    approval_prompt: 'auto',
    scope: 'read,activity:read_all',
  });
  return `https://www.strava.com/oauth/authorize?${p.toString()}`;
}

// Dipanggil sekali setelah login: tangkap ?strava=1&code=… dari Strava
export function handleStravaCallback(api, toast) {
  const q = new URLSearchParams(window.location.search);
  if (!q.has('strava')) return;
  const code = q.get('code');
  const scope = q.get('scope') || '';
  const error = q.get('error');
  window.history.replaceState(null, '', `${window.location.pathname}#/sehat`);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
  if (api.mode === 'demo') return toast(tr('Strava hanya bisa disambungkan di mode cloud.', 'Strava can only be connected in cloud mode.'), 'error');
  if (error || !code) return toast(tr('Sambungan Strava dibatalkan.', 'Strava connection cancelled.'), 'error');
  if (!scope.includes('activity:read')) {
    return toast(tr('Izin "lihat aktivitas" belum dicentang. Coba sambungkan lagi dan centang semua izin.', 'The "view activities" permission was not ticked. Connect again and tick every permission.'), 'error');
  }
  api.put('meta', 'strava', { status: 'pending', code, scope, requestedAt: Date.now(), syncFrom: STRAVA_SYNC_FROM });
  toast(tr('Strava diizinkan. Data masuk dalam 5 sampai 15 menit.', 'Strava authorised. Data arrives in 5 to 15 minutes.'), 'success');
}
