// Data layer. Collection/field names mirror the legacy site exactly so all existing data works.
import { db, auth, F, uploadFile } from './fb.js';
const { collection, doc, getDoc, getDocs, query, where, orderBy, limit, addDoc, setDoc, updateDoc, deleteDoc,
  runTransaction, serverTimestamp, increment, arrayUnion, onSnapshot, Timestamp, deleteField, writeBatch } = F;
export { onSnapshot, serverTimestamp, uploadFile };

const rows = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));
const cache = new Map();
const cached = async (key, fn, ttl = 60_000) => {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.t < ttl) return hit.v;
  const v = await fn(); cache.set(key, { t: Date.now(), v }); return v;
};
export const invalidate = (prefix = '') => [...cache.keys()].filter((k) => k.startsWith(prefix)).forEach((k) => cache.delete(k));
const uid = () => auth.currentUser?.uid;
const cDoc = (id, ...p) => doc(db, 'courses', id, ...p);
const cCol = (id, name) => collection(db, 'courses', id, name);

/* ---------------- Admin / users ---------------- */
export async function checkAdmin(email) {
  try { const s = await getDoc(doc(db, 'admins', 'main')); return s.exists() && (s.data().adminEmails || []).includes(email); } catch { return false; }
}
export const getProfile = async (id) => { const s = await getDoc(doc(db, 'users', id)); return s.exists() ? { id, ...s.data() } : null; };
export const saveProfile = (id, data) => setDoc(doc(db, 'users', id), { ...data, updatedAt: serverTimestamp() }, { merge: true });
export const createProfile = (u, data) => setDoc(doc(db, 'users', u.uid), { uid: u.uid, email: u.email || '', ...data, createdAt: serverTimestamp() }, { merge: true });

/* ---------------- Courses ---------------- */
export const listCourses = () => cached('courses', async () => rows(await getDocs(query(collection(db, 'courses'), orderBy('createdAt', 'desc')))));
export const getCourse = async (id) => { const s = await getDoc(cDoc(id)); if (!s.exists()) throw new Error('الدورة غير موجودة'); return { id, ...s.data() }; };
export async function saveCourse(id, data) {
  invalidate('courses');
  if (id) return updateDoc(cDoc(id), data);
  return addDoc(collection(db, 'courses'), { lessons: 0, hours: 0, quizzes: 0, ...data, createdAt: serverTimestamp() });
}
export async function deleteCourse(id) {
  invalidate();
  for (const sub of ['lessons', 'quizzes', 'assignments', 'files', 'codes']) {
    const snap = await getDocs(cCol(id, sub));
    await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
  }
  await deleteDoc(cDoc(id));
}

/* ---------------- Enrollment & access codes ---------------- */
export async function getEnrollment(courseId) {
  if (!uid()) return null;
  const s = await getDoc(doc(db, 'users', uid(), 'enrolledCourses', courseId));
  return s.exists() && s.data().enrollmentActive !== false && s.data().active !== false ? s.data() : null;
}
export async function myEnrolledIds() {
  if (!uid()) return new Set();
  const snap = await getDocs(collection(db, 'users', uid(), 'enrolledCourses'));
  return new Set(snap.docs.filter((d) => d.data().enrollmentActive !== false && d.data().active !== false).map((d) => d.id));
}
export async function redeemCode(courseId, raw) {
  const me = auth.currentUser; if (!me) throw new Error('سجّل الدخول أولاً');
  const norm = raw.toUpperCase().replace(/\s+/g, ''); if (!norm) throw new Error('أدخل الكود');
  const q = await getDocs(query(cCol(courseId, 'codes'), where('normalizedCode', '==', norm), limit(1)));
  if (q.empty) throw new Error('الكود غير صحيح');
  const codeRef = q.docs[0].ref;
  const profile = await getProfile(me.uid);
  const info = { uid: me.uid, email: profile?.email || me.email || '', name: profile?.displayName || me.displayName || '', phone: profile?.phone || '', gender: profile?.gender || '' };
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(codeRef); if (!snap.exists()) throw new Error('الكود غير موجود');
    const c = snap.data(); const now = Date.now(); const ms = (x) => (x?.toMillis ? x.toMillis() : null);
    const flagged = (arr) => (arr || []).some((x) => String(typeof x === 'string' ? x : x?.uid) === me.uid);
    if (c.disabled) throw new Error('هذا الكود معطّل');
    if (ms(c.suspendedUntil) && ms(c.suspendedUntil) > now) throw new Error('هذا الكود موقوف مؤقتاً');
    if (ms(c.startTime) && ms(c.startTime) > now) throw new Error('هذا الكود لم يبدأ بعد');
    if (ms(c.endTime) && ms(c.endTime) < now) throw new Error('انتهت صلاحية الكود');
    if (flagged(c.revokedUsers) || flagged(c.blockedUsers)) throw new Error('لا يمكن استخدام هذا الكود لهذا الحساب');
    if ((c.usedCount || 0) >= (c.maxUses || 1) || (c.usedBy || []).length >= (c.maxUses || 1)) throw new Error('تم استخدام هذا الكود بالفعل');
    tx.update(codeRef, { usedCount: increment(1), usedBy: arrayUnion(me.uid), usedByInfo: arrayUnion(info) });
  });
  await setDoc(doc(db, 'users', me.uid, 'enrolledCourses', courseId), {
    enrollmentActive: true, enrolledAt: serverTimestamp(), codeUsed: norm, codeId: codeRef.id,
    subscriptionEndedAt: deleteField(), previousSubscriptionEndReason: deleteField(), accessBlocked: deleteField(), codeDeleted: deleteField(),
  }, { merge: true });
}
export const listCodes = async (courseId) => rows(await getDocs(query(cCol(courseId, 'codes'), orderBy('createdAt', 'desc'))));
export const createCode = (courseId, code, start, end) => addDoc(cCol(courseId, 'codes'), {
  code, normalizedCode: code.toUpperCase().replace(/\s+/g, ''), startTime: Timestamp.fromDate(start || new Date()), endTime: end ? Timestamp.fromDate(end) : null,
  maxUses: 1, usedCount: 0, usedBy: [], usedByInfo: [], revokedUsers: [], blockedUsers: [], disabled: false, suspendedUntil: null, suspensionReason: null, createdAt: serverTimestamp() });
export const setCodeDisabled = (courseId, id, disabled) => updateDoc(cDoc(courseId, 'codes', id), { disabled });
export const deleteCode = (courseId, id) => deleteDoc(cDoc(courseId, 'codes', id));

/* ---------------- Lessons & progress ---------------- */
export const listLessons = (courseId) => cached(`lessons:${courseId}`, async () => rows(await getDocs(query(cCol(courseId, 'lessons'), orderBy('order', 'asc')))), 30_000);
export async function recalcCourse(courseId) {
  invalidate(`lessons:${courseId}`);
  const ls = await listLessons(courseId);
  const minutes = ls.reduce((s, l) => s + (Number(l.duration) || 0), 0);
  await updateDoc(cDoc(courseId), { lessons: ls.length, minutes, hours: Math.round((minutes / 60) * 10) / 10 });
  invalidate('courses');
}
export async function saveLesson(courseId, id, data, assignmentTitle) {
  invalidate(`lessons:${courseId}`);
  let lessonId = id;
  if (id) await updateDoc(cDoc(courseId, 'lessons', id), data);
  else { const r = await addDoc(cCol(courseId, 'lessons'), { ...data, order: Date.now() }); lessonId = r.id; }
  if (!id && data.hasAssignment && assignmentTitle) {
    await addDoc(cCol(courseId, 'assignments'), { titleAr: assignmentTitle, titleEn: assignmentTitle, lessonId, xpReward: data.xpReward || 0, descAr: 'تصميم مطلوب في هذه الحصة', descEn: 'تصميم مطلوب في هذه الحصة', submissions: [], createdAt: serverTimestamp() });
  }
  await recalcCourse(courseId);
}
export const deleteLesson = async (courseId, id) => { await deleteDoc(cDoc(courseId, 'lessons', id)); await recalcCourse(courseId); };
export async function completedLessonIds() {
  if (!uid()) return new Set();
  return new Set((await getDocs(collection(db, 'users', uid(), 'completedLessons'))).docs.map((d) => d.id));
}
const grantXp = (tx, amount) => {
  const ref = doc(db, 'userStats', uid());
  return tx.get(ref).then((s) => (s.exists() ? tx.update(ref, { xp: increment(amount) }) : tx.set(ref, { xp: amount, level: 1, rank: '#1', progress: 0, avgScore: '0%', awards: [] })));
};
export async function completeLesson(lessonId, xp = 0) {
  if (!uid()) throw new Error('سجّل الدخول أولاً');
  const ref = doc(db, 'users', uid(), 'completedLessons', lessonId);
  return runTransaction(db, async (tx) => {
    if ((await tx.get(ref)).exists()) return false;
    tx.set(ref, { completedAt: serverTimestamp(), xpEarned: xp });
    if (xp) await grantXp(tx, xp);
    return true;
  });
}
export async function myStats() {
  if (!uid()) return { xp: 0 };
  const s = await getDoc(doc(db, 'userStats', uid())); return s.exists() ? s.data() : { xp: 0 };
}

/* ---------------- Quizzes ---------------- */
export const listQuizzes = (courseId) => cached(`quizzes:${courseId}`, async () => rows(await getDocs(cCol(courseId, 'quizzes'))), 30_000);
export const getQuiz = async (courseId, id) => { const s = await getDoc(cDoc(courseId, 'quizzes', id)); if (!s.exists()) throw new Error('الاختبار غير موجود'); return { id, ...s.data() }; };
export async function saveQuiz(courseId, id, data) {
  invalidate(`quizzes:${courseId}`);
  if (id) return updateDoc(cDoc(courseId, 'quizzes', id), data);
  await addDoc(cCol(courseId, 'quizzes'), data);
  await updateDoc(cDoc(courseId), { quizzes: increment(1) });
}
export const deleteQuiz = async (courseId, id) => { invalidate(`quizzes:${courseId}`); await deleteDoc(cDoc(courseId, 'quizzes', id)); await updateDoc(cDoc(courseId), { quizzes: increment(-1) }); };
export async function completedQuizzes() {
  if (!uid()) return new Map();
  return new Map((await getDocs(collection(db, 'userStats', uid(), 'completedQuizzes'))).docs.map((d) => [d.id, d.data()]));
}
/** Marks a quiz as passed (≥50%) once and grants XP only on first pass — same rule as the legacy site. */
export async function recordQuizPass(quizId, pct, xp) {
  if (!uid()) return { first: false };
  const ref = doc(db, 'userStats', uid(), 'completedQuizzes', quizId);
  const first = await runTransaction(db, async (tx) => {
    if ((await tx.get(ref)).exists()) return false;
    tx.set(ref, { passedAt: serverTimestamp(), score: pct, xpEarned: xp });
    if (xp) await grantXp(tx, xp);
    return true;
  });
  return { first };
}

/* ---------------- Assignments ---------------- */
export const listAssignments = (courseId) => cached(`assign:${courseId}`, async () => rows(await getDocs(cCol(courseId, 'assignments'))), 15_000);
export async function submitAssignment(courseId, a, file) {
  const me = auth.currentUser; if (!me) throw new Error('سجّل الدخول أولاً');
  const imageUrl = await uploadFile(file);
  await updateDoc(cDoc(courseId, 'assignments', a.id), { submissions: arrayUnion({ userId: me.uid, userName: me.displayName || 'طالب', imageUrl, approved: false }) });
  invalidate(`assign:${courseId}`);
}
export async function reviewSubmission(courseId, a, sub, approved) {
  const next = (a.submissions || []).map((s) => (s.userId === sub.userId && s.imageUrl === sub.imageUrl ? { ...s, approved } : s));
  await updateDoc(cDoc(courseId, 'assignments', a.id), { submissions: next });
  if (approved && a.xpReward) {
    const ref = doc(db, 'userStats', sub.userId, 'completedAssignments', a.id);
    await runTransaction(db, async (tx) => {
      if ((await tx.get(ref)).exists()) return;
      tx.set(ref, { approvedAt: serverTimestamp(), xpEarned: a.xpReward });
      const sRef = doc(db, 'userStats', sub.userId); const s = await tx.get(sRef);
      s.exists() ? tx.update(sRef, { xp: increment(a.xpReward) }) : tx.set(sRef, { xp: a.xpReward, level: 1, rank: '#1', progress: 0, avgScore: '0%', awards: [] });
    });
  }
  invalidate(`assign:${courseId}`);
}

/* ---------------- Files ---------------- */
export const listFiles = async (courseId) => rows(await getDocs(query(cCol(courseId, 'files'), orderBy('uploadedAt', 'desc'))));
export async function addFile(courseId, file, lessonId = '', lessonTitle = '') {
  if (/\.(exe|js|html?|php|sh|bat|cmd|msi|apk|dmg)$/i.test(file.name)) throw new Error('نوع الملف غير مسموح');
  const url = await uploadFile(file);
  await addDoc(cCol(courseId, 'files'), { name: file.name, url, mime: file.type || '', size: file.size || 0, lessonId, lessonTitle, uploadedAt: serverTimestamp(), uploadedBy: uid() });
}
export const deleteFile = (courseId, id) => deleteDoc(cDoc(courseId, 'files', id));

/* ---------------- Chat ---------------- */
export const chatLockDoc = (courseId) => cDoc(courseId, 'settings', 'chat');
export const watchChatLock = (courseId, cb) => onSnapshot(chatLockDoc(courseId), (s) => cb(s.exists() ? s.data() : {}), () => cb({}));
export const watchChat = (courseId, cb) => onSnapshot(query(cCol(courseId, 'chat'), orderBy('createdAt', 'desc'), limit(100)), (s) => cb(rows(s).reverse()), (e) => console.warn(e));
export const sendChat = (courseId, data) => addDoc(cCol(courseId, 'chat'), { ...data, userId: uid(), userName: auth.currentUser?.displayName || 'طالب', createdAt: serverTimestamp() });
export const hideChat = (courseId, id) => updateDoc(cDoc(courseId, 'chat', id), { deleted: true, deletedBy: uid() });
export const setChatLock = (courseId, locked, reason = '') => setDoc(chatLockDoc(courseId), { locked, reason, startAt: null, endAt: null, updatedAt: serverTimestamp() }, { merge: true });

/* ---------------- Profile ---------------- */
export async function profileOverview() {
  const [stats, lessons, quizzes] = await Promise.all([myStats(), completedLessonIds(), completedQuizzes()]);
  return { stats, lessons: lessons.size, quizzes: quizzes.size };
}
