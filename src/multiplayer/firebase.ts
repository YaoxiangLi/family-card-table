import { initializeApp } from 'firebase/app';
import { getAuth, setPersistence, browserLocalPersistence, signInAnonymously, connectAuthEmulator } from 'firebase/auth';
import { getDatabase, connectDatabaseEmulator } from 'firebase/database';
const e = import.meta.env;
export const configured = !!(e.VITE_FIREBASE_API_KEY && e.VITE_FIREBASE_PROJECT_ID && e.VITE_FIREBASE_DATABASE_URL && e.VITE_FIREBASE_APP_ID);
async function connect() {
  if (!configured) throw Error('unconfigured');
  const app = initializeApp({
    apiKey: e.VITE_FIREBASE_API_KEY,
    authDomain: e.VITE_FIREBASE_AUTH_DOMAIN,
    databaseURL: e.VITE_FIREBASE_DATABASE_URL,
    projectId: e.VITE_FIREBASE_PROJECT_ID,
    appId: e.VITE_FIREBASE_APP_ID,
    messagingSenderId: e.VITE_FIREBASE_MESSAGING_SENDER_ID
  });
  const auth = getAuth(app),
    db = getDatabase(app);
  if (e.VITE_USE_EMULATOR === 'true') {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', {
      disableWarnings: true
    });
    connectDatabaseEmulator(db, '127.0.0.1', 9000);
  }
  await setPersistence(auth, browserLocalPersistence);
  await auth.authStateReady();
  const user = auth.currentUser ?? (await signInAnonymously(auth)).user;
  return {
    db,
    uid: user.uid
  };
}
let session: ReturnType<typeof connect> | undefined;
export const identity = () => session ??= connect().catch(err => {
  session = undefined;
  throw err;
});
