import { useEffect, useRef, useState } from 'react';
import { Modal, toast, num } from './ui.jsx';
import { useData } from '../lib/store.jsx';
import { PACE_TYPES, labelOf } from '../lib/constants.js';
import { tr } from '../lib/i18n.js';
import { fmtKm, fmtPaceOrSpeed, fmtDuration } from '../lib/workout.js';
import { fmtLong, fmtTime } from '../lib/dates.js';
import { compressImage } from '../lib/image.js';
import RouteMap from './RouteMap.jsx';

export function usePhoto(photoId) {
  const { api } = useData();
  const [photo, setPhoto] = useState(null);
  useEffect(() => {
    let alive = true;
    setPhoto(null);
    if (photoId) api.get('photos', photoId).then((p) => alive && setPhoto(p)).catch(() => {});
    return () => { alive = false; };
  }, [photoId, api]);
  return photo;
}

export function PhotoPicker({ onPicked, label }) {
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try { onPicked(await compressImage(file)); }
    catch (err) { toast(err.message, 'error'); }
    finally { setBusy(false); }
  };
  return (
    <>
      <input ref={ref} type="file" accept="image/*" hidden onChange={pick} />
      <button type="button" className="btn" onClick={() => ref.current.click()} disabled={busy}>{busy ? tr('Memproses foto', 'Processing photo') : label}</button>
    </>
  );
}

export async function savePhoto(api, workoutId, img, oldPhotoId) {
  const p = api.add('photos', { data: img.data, width: img.width, height: img.height, workoutId });
  api.update('workouts', workoutId, { photoId: p.id });
  if (oldPhotoId) api.remove('photos', oldPhotoId);
  return p.id;
}

export default function WorkoutDetail({ workout: w, onClose }) {
  const { api } = useData();
  const photo = usePhoto(w.photoId);
  const [preview, setPreview] = useState(null);
  const stats = [
    [tr('Durasi', 'Duration'), fmtDuration(w)],
    [tr('Jarak', 'Distance'), fmtKm(w.distanceM)],
    [PACE_TYPES.includes(w.type) ? 'Pace' : tr('Kecepatan', 'Speed'), fmtPaceOrSpeed(w)],
    [tr('Detak rata-rata', 'Average heart rate'), w.avgHr ? `${w.avgHr} bpm` : null],
    [tr('Detak tertinggi', 'Highest heart rate'), w.maxHr ? `${w.maxHr} bpm` : null],
    [tr('Kalori aktif', 'Active calories'), w.calories ? `${num(w.calories)} ${tr('kkal', 'kcal')}` : null],
    [tr('Kalori total', 'Total calories'), w.caloriesTotal ? `${num(w.caloriesTotal)} ${tr('kkal', 'kcal')}` : null],
    [tr('Langkah', 'Steps'), w.steps ? num(w.steps) : null],
    [tr('Elevasi', 'Elevation'), w.elevationM ? `${num(w.elevationM)} m` : null],
  ].filter(([, v]) => v);
  const addPhoto = async (img) => {
    setPreview(img.data);
    await savePhoto(api, w.id, img, w.photoId);
    toast(tr('Foto tersimpan', 'Photo saved'), 'success');
  };
  const remove = () => {
    if (!confirm(tr('Hapus aktivitas ini dari Fokus?', 'Delete this activity from Fokus?'))) return;
    // Aktivitas Strava hanya disembunyikan agar tidak masuk lagi saat sinkron berikutnya
    if (w.source === 'strava') api.update('workouts', w.id, { hidden: true });
    else api.remove('workouts', w.id);
    if (w.photoId) api.remove('photos', w.photoId);
    onClose();
  };
  const img = preview || photo?.data;
  return (
    <Modal title={w.name || labelOf(w.type)} onClose={onClose}
      footer={<>
        <div className="push"><button type="button" className="btn btn-danger" onClick={remove}>{tr('Hapus', 'Delete')}</button></div>
        <button type="button" className="btn btn-primary" onClick={onClose}>{tr('Selesai', 'Done')}</button>
      </>}>
      <p className="meta">
        <span>{fmtLong(w.date)}{w.startTime ? ` ${tr('pukul', 'at')} ${fmtTime(w.startTime)}` : ''}</span>
        {w.name && w.name !== w.type && <span>{labelOf(w.type)}</span>}
        {w.strength && !w.type.startsWith('Latihan otot') && <span>{tr('Termasuk latihan otot', 'Includes strength training')}</span>}
      </p>
      <dl className="facts">
        {stats.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>
      {w.polyline && <RouteMap polyline={w.polyline} />}
      {img && <img className="workout-photo" src={img} alt={`${tr('Foto', 'Photo of')} ${w.name || labelOf(w.type)}`} />}
      {w.photoId && !img && <p className="note" role="status">{tr('Memuat foto', 'Loading photo')}</p>}
      <div className="stack">
        <PhotoPicker onPicked={addPhoto} label={img ? tr('Ganti foto', 'Change photo') : tr('Tambah foto', 'Add photo')} />
        {w.source === 'strava' && <a className="link-btn" href={`https://www.strava.com/activities/${w.stravaId}`} target="_blank" rel="noreferrer">{tr('Buka di Strava', 'Open in Strava')}</a>}
      </div>
    </Modal>
  );
}
