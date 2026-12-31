import {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signOut as authSignOut,
} from 'firebase/auth'
import { clearIndexedDbPersistence, terminate, waitForPendingWrites } from 'firebase/firestore'
import { auth, db } from './firebase'

const provider = new GoogleAuthProvider()
provider.setCustomParameters({ prompt: 'select_account' })

const isInstalledApp = () => matchMedia('(display-mode: standalone)').matches

export async function signIn(): Promise<void> {
  if (isInstalledApp()) return signInWithRedirect(auth, provider)
  try {
    await signInWithPopup(auth, provider)
  } catch (e) {
    const code = (e as { code?: string }).code
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return
    if (code === 'auth/popup-blocked') return signInWithRedirect(auth, provider)
    throw e
  }
}

let leaving = false
/** Another tab signed out: reload to let go of the offline copy, so that tab can erase it. */
export function leaveAfterOtherTab() {
  if (!leaving) location.replace('/')
}

export class UnsentWrites extends Error {}

/** Erases the offline copy so the next person on this device cannot read it. */
export async function signOut(): Promise<void> {
  const sent = await Promise.race([
    waitForPendingWrites(db).then(() => true),
    new Promise<false>((done) => setTimeout(done, 4000, false)),
  ])
  if (!sent) throw new UnsentWrites()
  leaving = true
  localStorage.clear()
  await authSignOut(auth)
  await terminate(db)
  await clearIndexedDbPersistence(db)
  location.replace('/')
}
