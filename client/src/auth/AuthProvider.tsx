import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from 'firebase/auth'
import { api, errorMessage } from '../lib/api'
import { notify } from '../lib/toast'
import { auth } from '../lib/firebase'
import type { AuthMe, Permission } from '../types/api'
import { AuthContext, type AuthState } from './context'

/** Cache entries that belong to the signed-in person. Public pages (catalogue, museum, team…) are left alone. */
const PRIVATE_ROOTS = new Set(['orders', 'consultations', 'closet', 'inbox', 'support', 'users', 'admin', 'payments', 'order-map-private', 'piece-map-private', 'products', 'product', 'collections', 'collection', 'catalog-trash'])

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<AuthState['status']>('loading')
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null)
  const [me, setMe] = useState<AuthMe | null>(null)
  const [bootError, setBootError] = useState<string | null>(null)
  // While sign-up is running it registers the profile itself (with the chosen name),
  // so the auth listener must not race it.
  const signingUp = useRef(false)
  // True once someone has been signed in during this visit, so we only wipe private data on a real sign-out.
  const hadUser = useRef(false)
  const lastUid = useRef<string | null>(null)
  const lastScope = useRef<string | null>(null)

  const loadMe = useCallback(async (displayName?: string | null): Promise<void> => {
    const uid = auth.currentUser?.uid
    let res = await api.get<AuthMe>('/auth/me')
    if (auth.currentUser?.uid !== uid) return
    if (!res.data.profile) {
      // First sign-in: create the customer profile on the server (safe to repeat).
      await api.post('/auth/register', displayName ? { displayName } : {})
      res = await api.get<AuthMe>('/auth/me')
    }
    if (auth.currentUser?.uid !== uid) return
    const catalogPrivate = (q: { queryKey: readonly unknown[] }) => ['products','product','collections','collection','catalog-trash'].includes(String(q.queryKey[0])) && q.queryKey[1] !== 'public'
    const scope = JSON.stringify([uid, res.data.role, [...res.data.permissions].sort()])
    if (lastScope.current !== scope) {
      await queryClient.cancelQueries({ predicate: catalogPrivate })
      queryClient.removeQueries({ predicate: catalogPrivate })
    }
    if (auth.currentUser?.uid !== uid) return
    if (res.data.role === 'customer' || !res.data.permissions.includes('orders:read')) {
      void queryClient.cancelQueries({ queryKey: ['order-map-private'] })
      queryClient.removeQueries({ queryKey: ['order-map-private'] })
    }
    if (res.data.role === 'customer' || !res.data.permissions.includes('authenticity:manage')) {
      void queryClient.cancelQueries({ queryKey: ['piece-map-private'] })
      queryClient.removeQueries({ queryKey: ['piece-map-private'] })
    }
    if (!res.data.permissions.includes('community:moderate')) {
      void queryClient.cancelQueries({ queryKey: ['posts', 'moderation'] })
      queryClient.removeQueries({ queryKey: ['posts', 'moderation'] })
    }
    lastScope.current = scope
    setMe(res.data)
  }, [queryClient])

  useEffect(() => {
    return onAuthStateChanged(auth, async (user) => {
      if (signingUp.current) return
      if (lastUid.current !== (user?.uid ?? null)) {
        void queryClient.cancelQueries({ queryKey: ['order-map-private'] })
        queryClient.removeQueries({ queryKey: ['order-map-private'] })
        void queryClient.cancelQueries({ queryKey: ['piece-map-private'] })
        queryClient.removeQueries({ queryKey: ['piece-map-private'] })
        void queryClient.cancelQueries({ queryKey: ['posts', 'moderation'] })
        queryClient.removeQueries({ queryKey: ['posts', 'moderation'] })
        lastScope.current = null
        setMe(null)
        setStatus('loading')
        const privateQuery = (q: { queryKey: readonly unknown[] }) => PRIVATE_ROOTS.has(String(q.queryKey[0])) && q.queryKey[1] !== 'public'
        await queryClient.cancelQueries({ predicate: privateQuery })
        queryClient.removeQueries({ predicate: privateQuery })
        if (auth.currentUser?.uid !== user?.uid) return
        lastUid.current = user?.uid ?? null
      }
      setFirebaseUser(user)
      if (!user) {
        setMe(null)
        setBootError(null)
        // Do NOT clear the whole cache here: this callback also fires on every fresh page load for signed-out
        // visitors, and clearing would cancel the page's own in-flight requests (leaving it stuck on "Loading…").
        if (hadUser.current) {
          queryClient.removeQueries({
            predicate: (q) => (PRIVATE_ROOTS.has(String(q.queryKey[0])) && q.queryKey[1] !== 'public') || (q.queryKey[0] === 'authenticity' && q.queryKey[1] === 'codes'),
          })
        }
        hadUser.current = false
        setStatus('signedOut')
        return
      }
      hadUser.current = true
      try {
        await loadMe(user.displayName)
        setBootError(null)
      } catch (err) {
        if (auth.currentUser?.uid !== user.uid) return
        setMe(null)
        setBootError(errorMessage(err))
        notify('error', 'Unable to load your account', 'You are signed in. Reload to reconnect to Aradam.', 'auth:profile')
      }
      if (auth.currentUser?.uid === user.uid) setStatus('signedIn')
    })
  }, [loadMe, queryClient])

  const signIn = useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email, password)
  }, [])

  const signUp = useCallback<AuthState['signUp']>(
    async ({ email, password, displayName }) => {
      signingUp.current = true
      try {
        const cred = await createUserWithEmailAndPassword(auth, email, password)
        await updateProfile(cred.user, { displayName })
        await cred.user.getIdToken(true)
        setFirebaseUser(cred.user)
        await loadMe(displayName)
        setBootError(null)
        setStatus('signedIn')
      } finally {
        signingUp.current = false
      }
    },
    [loadMe],
  )

  const signInWithGoogle = useCallback(async () => {
    await signInWithPopup(auth, new GoogleAuthProvider())
  }, [])

  const resetPassword = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email)
  }, [])

  const signOut = useCallback(async () => {
    try {
      await firebaseSignOut(auth)
      notify('info', 'Signed out')
    } catch { notify('error', 'Unable to sign out', 'Please try again.') }
  }, [])

  const refresh = useCallback(async () => {
    if (!auth.currentUser) return
    await auth.currentUser.getIdToken(true)
    await loadMe(auth.currentUser.displayName)
  }, [loadMe])

  useEffect(() => {
    if (!firebaseUser) return
    const refreshOnFocus = () => { void loadMe(firebaseUser.displayName).catch(() => undefined) }
    window.addEventListener('focus', refreshOnFocus)
    return () => window.removeEventListener('focus', refreshOnFocus)
  }, [firebaseUser, loadMe])

  const can = useCallback((permission: Permission) => me?.permissions.includes(permission) ?? false, [me])

  const value = useMemo<AuthState>(
    () => ({
      status,
      firebaseUser,
      me,
      bootError,
      isStaff: !!me && me.role !== 'customer',
      can,
      signIn,
      signUp,
      signInWithGoogle,
      resetPassword,
      signOut,
      refresh,
    }),
    [status, firebaseUser, me, bootError, can, signIn, signUp, signInWithGoogle, resetPassword, signOut, refresh],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
