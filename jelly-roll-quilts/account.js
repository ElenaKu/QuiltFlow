// Sign in with Google or Facebook, so a purchase and the favorites open on every device. Everything works without it too.
// Runs on the free plan of Firebase: Authentication for the sign-in, Firestore for the data (access rules: firestore.rules).
// Leave firebase empty to turn accounts off. The values come from Project settings in the Firebase console, and they are not secret.
const ACCOUNT = {
  firebase: null,                      // { apiKey, authDomain, projectId, appId }
  providers: ['google', 'facebook'],   // the sign-in buttons to show, each has to be enabled in Firebase
  sdk: 'https://www.gstatic.com/firebasejs/13.5.1/',
};

const account = (() => {
  const on = () => !!ACCOUNT.firebase && !window.claude, FLAG = 'quiltflow-signed-in', CHUNK = 900000;   // a Firestore document holds 1 MiB
  const flag = v => { try { return v === undefined ? localStorage.getItem(FLAG) : v ? localStorage.setItem(FLAG, '1') : localStorage.removeItem(FLAG); } catch { return null; } };
  let sdk = null, user = null, ready = null, changed = () => {};

  // The library is loaded only for people who sign in
  const load = () => ready ||= (async () => {
    const [app, auth, fs] = await Promise.all(['app', 'auth', 'firestore-lite'].map(n => import(`${ACCOUNT.sdk}firebase-${n}.js`)));
    const a = app.initializeApp(ACCOUNT.firebase); sdk = { auth, fs, a: auth.getAuth(a), db: fs.getFirestore(a) };
    if (ACCOUNT.emulator) { auth.connectAuthEmulator(sdk.a, 'http://127.0.0.1:9099', { disableWarnings: true }); fs.connectFirestoreEmulator(sdk.db, '127.0.0.1', 8080); }
    await sdk.a.authStateReady(); user = sdk.a.currentUser;
  })().catch(e => { ready = null; throw e; });

  const ref = (...path) => sdk.fs.doc(sdk.db, 'users', user.uid, ...path);
  const list = async name => (await sdk.fs.getDocs(sdk.fs.collection(sdk.db, 'users', user.uid, name))).docs;
  const idOf = h => `${hash(h.key)}-${h.key.length}`;

  async function putPhoto(id) {
    const text = id === 'sample' ? null : await vault.get('photo:' + id); if (!text) return;
    const of = Math.ceil(text.length / CHUNK);
    for (let i = 0; i < of; i++) await sdk.fs.setDoc(ref('photos', `${id}-${i}`), { of, text: text.slice(i * CHUNK, (i + 1) * CHUNK) });
  }
  async function getPhoto(id) {
    if (id === 'sample' || await vault.get('photo:' + id)) return;
    let text = '';
    for (let i = 0, of = 1; i < of; i++) { const d = await sdk.fs.getDoc(ref('photos', `${id}-${i}`)); if (!d.exists()) return; of = d.data().of; text += d.data().text; }
    await vault.set('photo:' + id, text);
  }
  async function dropPhoto(id) { for (const d of await list('photos')) if (d.id.startsWith(id + '-')) await sdk.fs.deleteDoc(d.ref); }

  async function save(h) {
    await putPhoto(h.photo);
    const { synced, ...rest } = h; await sdk.fs.setDoc(ref('hearts', idOf(h)), { json: JSON.stringify(rest), at: Date.now() });
    h.synced = true;
  }
  async function remove(h, lastOfPhoto) {
    const gone = await vault.get('gone') || []; gone.push(idOf(h)); await vault.set('gone', gone);   // stays on the list if the connection is lost
    if (!user) return;
    await sdk.fs.deleteDoc(ref('hearts', idOf(h))); if (lastOfPhoto && h.photo !== 'sample') await dropPhoto(h.photo);
    await vault.set('gone', (await vault.get('gone') || []).filter(id => id !== idOf(h)));
  }
  // Joins the favorites of this browser with the account and returns the new list, newest first.
  // A favorite that was in the account before and is missing now was deleted on another device
  async function sync(hearts) {
    for (const id of await vault.get('gone') || []) await sdk.fs.deleteDoc(ref('hearts', id));
    await vault.set('gone', []);
    const far = (await list('hearts')).sort((a, b) => b.data().at - a.data().at), ids = new Set(far.map(d => d.id)), near = new Set(hearts.map(idOf));
    const kept = hearts.filter(h => ids.has(idOf(h)) || !h.synced);
    for (const h of kept) if (ids.has(idOf(h))) h.synced = true; else await save(h);
    const added = far.filter(d => !near.has(d.id)).map(d => ({ ...JSON.parse(d.data().json), synced: true }));
    for (const p of new Set(added.map(h => h.photo))) await getPhoto(p);
    return [...kept, ...added];
  }
  // The license key travels with the account
  async function syncKey() {
    const far = (await sdk.fs.getDoc(ref())).data()?.key, near = till.key();
    if (near) { if (near !== far) await sdk.fs.setDoc(ref(), { key: near }); } else if (far) await till.unlock(far);
  }

  async function signIn(name) {
    await load();
    const P = { google: sdk.auth.GoogleAuthProvider, facebook: sdk.auth.FacebookAuthProvider }[name];
    user = (await sdk.auth.signInWithPopup(sdk.a, new P())).user; flag(true); await changed();
  }
  async function signOut() { await sdk.auth.signOut(sdk.a); user = null; flag(false); }
  // Deletes the data and then the account itself. Firebase asks for a fresh sign-in first
  async function erase() {
    const P = { 'google.com': sdk.auth.GoogleAuthProvider, 'facebook.com': sdk.auth.FacebookAuthProvider }[user.providerData[0]?.providerId];
    if (P) await sdk.auth.reauthenticateWithPopup(user, new P());
    for (const name of ['hearts', 'photos']) for (const d of await list(name)) await sdk.fs.deleteDoc(d.ref);
    await sdk.fs.deleteDoc(ref()); await sdk.auth.deleteUser(user); user = null; flag(false);
  }
  async function start(fn) { changed = fn; if (on() && flag()) { await load(); if (user) await changed(); else flag(false); } }

  return { on, load, start, signIn, signOut, erase, save, remove, sync, syncKey, user: () => user, _sdk: () => sdk };
})();
