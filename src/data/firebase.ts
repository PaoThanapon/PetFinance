import { initializeApp, type FirebaseOptions } from 'firebase/app'
import {
  GoogleAuthProvider,
  browserLocalPersistence,
  browserPopupRedirectResolver,
  connectAuthEmulator,
  indexedDBLocalPersistence,
  initializeAuth,
  signInWithCredential,
} from 'firebase/auth'
import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore'

const EMULATED = import.meta.env.MODE === 'emulator'

const config: FirebaseOptions = EMULATED
  ? { apiKey: 'demo', projectId: 'demo-pet', authDomain: 'localhost' }
  : JSON.parse(import.meta.env.VITE_FIREBASE_CONFIG ?? '{}')

export const isConfigured = Boolean(config.apiKey)
/** Sign-in works on every browser only when the page is served from the auth domain itself. */
export const canonicalHost = EMULATED ? null : (config.authDomain ?? null)

const app = initializeApp(isConfigured ? config : { apiKey: 'missing', projectId: 'missing' })

export const auth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence],
  popupRedirectResolver: browserPopupRedirectResolver,
})
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
})

if (EMULATED) {
  connectAuthEmulator(auth, 'http://localhost:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, 'localhost', 8080)
  Object.assign(window, {
    signInAs: (person: string) =>
      signInWithCredential(
        auth,
        GoogleAuthProvider.credential(
          JSON.stringify({ sub: person, email: `${person}@example.com`, email_verified: true, name: person }),
        ),
      ),
  })
}
