// Firebase (modular SDK from the official CDN). Same project as the legacy site,
// so existing accounts, courses, codes and progress keep working unchanged.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import * as A from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import * as F from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const config = {
  apiKey: 'AIzaSyBdceNR_5ar8T04u-qQDNcmjUptd8ctP_c', // public by design; protected by Firestore rules + authorized domains
  authDomain: 'ananas-academy-d09e2.firebaseapp.com',
  projectId: 'ananas-academy-d09e2',
  storageBucket: 'ananas-academy-d09e2.firebasestorage.app',
  messagingSenderId: '964459560905',
  appId: '1:964459560905:web:46042a3ce20a81cb027218',
};
export const app = initializeApp(config);
export const auth = A.getAuth(app);
export const db = F.getFirestore(app);
export { A, F };

export const CLOUDINARY = { cloud: 'gdxfziqt', preset: 'ananas-academy' };
export async function uploadFile(file) {
  const fd = new FormData();
  fd.append('file', file);
  fd.append('upload_preset', CLOUDINARY.preset);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY.cloud}/auto/upload`, { method: 'POST', body: fd });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message || `فشل الرفع (${res.status})`);
  return data.secure_url;
}
