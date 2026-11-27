// Tiny reactive store for session state (user, profile, admin flag).
export const session = { user: null, profile: null, isAdmin: false, ready: false };
const subs = new Set();
export const onSession = (fn) => (subs.add(fn), () => subs.delete(fn));
export const setSession = (patch) => { Object.assign(session, patch); subs.forEach((fn) => fn(session)); };
