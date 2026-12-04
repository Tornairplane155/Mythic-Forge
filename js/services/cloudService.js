// Cloud save via a Google account — Firebase Authentication (Google
// sign-in) plus Firestore storage of the character roster.
//
// All Firebase modules load lazily via dynamic import() so this file
// works in the zero-build static app AND the offline standalone build
// (where the network import fails and cloud features turn themselves
// off gracefully).
export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyAlUi_w-jw2oCO7P3IOqkiLXKqUW85fEeI',
  authDomain: 'mythic-forge-4af50.firebaseapp.com',
  projectId: 'mythic-forge-4af50',
  storageBucket: 'mythic-forge-4af50.firebasestorage.app',
  messagingSenderId: '915243924798',
  appId: '1:915243924798:web:7e13a4d003045278ec806f',
  measurementId: 'G-YFZMXXBJQH'
};

let fbCache = null;
let loadPromise = null;

export function isCloudConfigured() {
  return !!(FIREBASE_CONFIG && FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId);
}

async function ensureFirebase() {
  if (fbCache) return fbCache;
  if (!isCloudConfigured()) return null;
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    const V = '10.12.2';
    const appMod = await import('https://www.gstatic.com/firebasejs/' + V + '/firebase-app.js');
    const authMod = await import('https://www.gstatic.com/firebasejs/' + V + '/firebase-auth.js');
    const fsMod = await import('https://www.gstatic.com/firebasejs/' + V + '/firebase-firestore.js');
    const app = appMod.initializeApp(FIREBASE_CONFIG);
    fbCache = { appMod, authMod, fsMod, app };
    return fbCache;
  })();
  try {
    return await loadPromise;
  } catch (err) {
    console.error('Cloud save unavailable (offline or blocked):', err);
    loadPromise = null;
    return null;
  }
}

export async function signInWithGoogle() {
  const f = await ensureFirebase();
  if (!f) throw new Error('Cloud save is not set up on this copy of the app yet.');
  const auth = f.authMod.getAuth(f.app);
  const provider = new f.authMod.GoogleAuthProvider();
  const cred = await f.authMod.signInWithPopup(auth, provider);
  return { uid: cred.user.uid, email: cred.user.email, displayName: cred.user.displayName };
}

export async function signOutCloud() {
  const f = await ensureFirebase();
  if (!f) return;
  await f.authMod.signOut(f.authMod.getAuth(f.app));
}

export async function getCloudUser() {
  const f = await ensureFirebase();
  if (!f) return null;
  const auth = f.authMod.getAuth(f.app);
  return new Promise((resolve) => {
    f.authMod.onAuthStateChanged(auth, (u) => {
      resolve(u ? { uid: u.uid, email: u.email, displayName: u.displayName } : null);
    });
  });
}

// Upload the roster (and profile username) to the signed-in user's
// own Firestore document.
export async function saveRosterToCloud(roster, username) {
  const f = await ensureFirebase();
  if (!f) throw new Error('Cloud save is not set up on this copy of the app yet.');
  const u = await getCloudUser();
  if (!u) throw new Error('Please sign in with Google first.');
  const db = f.fsMod.getFirestore(f.app);
  await f.fsMod.setDoc(f.fsMod.doc(db, 'users', u.uid), {
    username: username || '',
    email: u.email,
    roster: JSON.stringify(roster || []),
    updatedAt: new Date().toISOString()
  });
  return { count: (roster || []).length };
}

// Download the signed-in user's cloud backup.
export async function loadRosterFromCloud() {
  const f = await ensureFirebase();
  if (!f) throw new Error('Cloud save is not set up on this copy of the app yet.');
  const u = await getCloudUser();
  if (!u) throw new Error('Please sign in with Google first.');
  const db = f.fsMod.getFirestore(f.app);
  const snap = await f.fsMod.getDoc(f.fsMod.doc(db, 'users', u.uid));
  if (!snap.exists()) return null;
  const data = snap.data();
  let roster = [];
  try { roster = JSON.parse(data.roster || '[]'); } catch (err) { roster = []; }
  return { roster, username: data.username || '', updatedAt: data.updatedAt || null };
}
