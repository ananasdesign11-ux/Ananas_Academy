import { auth, A } from './fb.js';
import { html, modal, $, toast, formDialog } from './ui.js';
import { t } from './i18n.js';
import { setSession } from './state.js';
import { checkAdmin, getProfile, createProfile } from './api.js';

const msg = (e) => ({
  'auth/invalid-credential': 'البريد أو كلمة المرور غير صحيحة', 'auth/wrong-password': 'كلمة المرور غير صحيحة', 'auth/user-not-found': 'لا يوجد حساب بهذا البريد',
  'auth/email-already-in-use': 'هذا البريد مسجّل بالفعل', 'auth/weak-password': 'كلمة المرور ضعيفة (6 أحرف على الأقل)', 'auth/invalid-email': 'البريد الإلكتروني غير صالح',
  'auth/popup-closed-by-user': 'تم إغلاق نافذة Google', 'auth/too-many-requests': 'محاولات كثيرة، حاول لاحقاً', 'auth/network-request-failed': 'تحقق من اتصالك بالإنترنت',
}[e.code] || e.message || t('error'));

export function initAuth() {
  A.onAuthStateChanged(auth, async (user) => {
    if (!user) return setSession({ user: null, profile: null, isAdmin: false, ready: true });
    const [profile, isAdmin] = await Promise.all([getProfile(user.uid).catch(() => null), checkAdmin(user.email)]);
    setSession({ user, profile, isAdmin, ready: true });
    // Accounts created via Google/email but never completed → ask for the basics once.
    if (!profile?.displayName || !profile?.gender) completeProfile(user, profile);
  });
}
export const logout = () => A.signOut(auth);

function completeProfile(user, profile) {
  formDialog({
    title: t('signup'), submitLabel: t('save'),
    fields: [
      { name: 'displayName', label: t('name'), required: true, value: profile?.displayName || user.displayName || '' },
      { name: 'phone', label: t('phone'), type: 'tel', value: profile?.phone || '' },
      { name: 'gender', label: t('gender'), type: 'select', value: profile?.gender || 'male', options: [['male', t('male')], ['female', t('female')]] },
    ],
    onSubmit: async (v) => {
      await A.updateProfile(user, { displayName: v.displayName });
      await createProfile(user, { displayName: v.displayName, phone: v.phone, gender: v.gender, photoURL: user.photoURL || '' });
      setSession({ profile: await getProfile(user.uid) });
      toast('✓', 'ok');
    },
  });
}

export function openAuth(mode = 'login') {
  const signup = mode === 'signup';
  const dlg = modal({
    title: signup ? t('signup') : t('login'),
    body: html`
      <button type="button" class="btn ghost" data-google>🔐 ${t('google')}</button>
      ${signup ? html`<div class="field"><label for="a_name">${t('name')}</label><input id="a_name" type="text" autocomplete="name"></div>
        <div class="field"><label for="a_phone">${t('phone')}</label><input id="a_phone" type="tel" autocomplete="tel"></div>
        <div class="field"><label for="a_gender">${t('gender')}</label><select id="a_gender"><option value="male">${t('male')}</option><option value="female">${t('female')}</option></select></div>` : ''}
      <div class="field"><label for="a_email">${t('email')}</label><input id="a_email" type="email" autocomplete="email" inputmode="email"></div>
      <div class="field"><label for="a_pass">${t('password')}</label><input id="a_pass" type="password" autocomplete="${signup ? 'new-password' : 'current-password'}"></div>
      <div class="err" role="alert" data-err></div>
      <div class="row sm">${signup ? '' : html`<button type="button" class="btn ghost sm" data-forgot>${t('forgot')}</button>`}
        <button type="button" class="btn ghost sm" data-switch>${signup ? t('login') : t('signup')}</button></div>`,
    actions: [{ label: t('cancel'), cls: 'ghost' }, {
      label: signup ? t('signup') : t('login'), cls: 'primary',
      run: async (d) => {
        const email = $('#a_email', d).value.trim(); const pass = $('#a_pass', d).value; const err = $('[data-err]', d);
        err.textContent = '';
        if (!email || !pass) { err.textContent = `${t('email')} / ${t('password')} *`; return false; }
        try {
          if (signup) {
            const name = $('#a_name', d).value.trim(); if (!name) { err.textContent = `${t('name')} *`; return false; }
            const cred = await A.createUserWithEmailAndPassword(auth, email, pass);
            await A.updateProfile(cred.user, { displayName: name });
            await createProfile(cred.user, { displayName: name, phone: $('#a_phone', d).value.trim(), gender: $('#a_gender', d).value });
          } else await A.signInWithEmailAndPassword(auth, email, pass);
        } catch (e) { err.textContent = msg(e); return false; }
      } }],
    onMount: (d) => {
      $('[data-switch]', d).onclick = () => { d.close(); openAuth(signup ? 'login' : 'signup'); };
      $('[data-google]', d).onclick = async () => {
        try { await A.signInWithPopup(auth, new A.GoogleAuthProvider()); d.close(); } catch (e) { $('[data-err]', d).textContent = msg(e); }
      };
      $('[data-forgot]', d)?.addEventListener('click', async () => {
        const email = $('#a_email', d).value.trim(); if (!email) return ($('[data-err]', d).textContent = `${t('email')} *`);
        try { await A.sendPasswordResetEmail(auth, email); toast('📧 ✓', 'ok'); } catch (e) { $('[data-err]', d).textContent = msg(e); }
      });
    },
  });
  return dlg;
}
