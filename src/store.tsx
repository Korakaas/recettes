import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { createDemoBackend } from './backend/demo'
import { createFirebaseBackend } from './backend/firebase'
import type { Backend, RecipeData } from './backend/types'
import { guessAisle, type AisleId } from './aisles'
import { useSettings } from './settings'
import { planWeekAdd, planWeekRemove } from './shopping'
import { emptyDraft, type LogEntry, type Recipe, type RecipeDraft, type ShoppingItem, type ShoppingOp } from './types'

export type AuthState = 'loading' | 'signedOut' | 'denied' | 'ready'
/** État de lecture de la liste de courses : « denied » = règles Firestore pas encore mises à jour. */
export type ShoppingStatus = 'ok' | 'denied' | 'error'

export interface Store {
  mode: 'firebase' | 'demo'
  auth: AuthState
  email: string
  recipes: Recipe[]
  loaded: boolean
  error: string
  shopping: ShoppingItem[]
  shoppingStatus: ShoppingStatus
  signIn(): Promise<string>
  signOut(): Promise<void>
  create(draft: Partial<RecipeDraft> & { name: string }): Promise<string>
  save(recipe: Recipe): Promise<void>
  patch(id: string, patch: Partial<RecipeData>): Promise<void>
  remove(id: string): Promise<void>
  addMany(drafts: (Partial<RecipeDraft> & { name: string })[]): Promise<string[]>
  patchMany(items: { id: string; patch: Partial<RecipeData> }[]): Promise<void>
  logMade(id: string, entry: LogEntry): Promise<void>
  removeLog(id: string, index: number): Promise<void>
  /** Choisit des plats pour la semaine et ajoute leurs ingrédients à la liste de courses. */
  addToWeek(items: { id: string; weekAt?: number }[]): Promise<void>
  /** Ajoute (ou met à jour) les ingrédients d'une recette dans la liste de courses, sans la mettre dans la semaine. */
  addIngredientsToShopping(id: string, servings: number): Promise<void>
  /** Retire des plats de la semaine et leurs lignes non cochées de la liste de courses. */
  removeFromWeek(ids: string[]): Promise<void>
  addShoppingItem(text: string, aisle?: AisleId): Promise<void>
  setShoppingChecked(id: string, checked: boolean): Promise<void>
  setShoppingAisle(id: string, aisle: AisleId): Promise<void>
  removeShoppingItem(id: string): Promise<void>
  clearCheckedShopping(): Promise<void>
}

const StoreContext = createContext<Store | null>(null)

let backendSingleton: Backend | null = null

function getBackend(): Backend {
  if (!backendSingleton) {
    const demo = new URLSearchParams(window.location.search).has('demo')
    backendSingleton = demo ? createDemoBackend() : createFirebaseBackend()
  }
  return backendSingleton
}

function signInMessage(e: unknown): string {
  const code = (e as { code?: string })?.code ?? ''
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return ''
  if (code === 'auth/popup-blocked') return 'Le navigateur a bloqué la fenêtre de connexion. Autorise-la et réessaie.'
  if (code === 'auth/unauthorized-domain') {
    return 'Cette adresse n’est pas autorisée dans Firebase (Authentication, Settings, Authorized domains).'
  }
  if (code === 'auth/network-request-failed') return 'Pas de connexion. Réessaie quand le réseau est revenu.'
  return 'La connexion a échoué. Réessaie.'
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const backend = getBackend()
  const [auth, setAuth] = useState<AuthState>('loading')
  const [email, setEmail] = useState('')
  const [recipes, setRecipes] = useState<Recipe[]>([])
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')
  const [shopping, setShopping] = useState<ShoppingItem[]>([])
  const [shoppingStatus, setShoppingStatus] = useState<ShoppingStatus>('ok')
  const { settings } = useSettings()
  const ref = useRef<Recipe[]>([])
  ref.current = recipes
  const shoppingRef = useRef<ShoppingItem[]>([])
  shoppingRef.current = shopping

  useEffect(() => {
    let unsub: (() => void) | null = null
    let unsubShopping: (() => void) | null = null
    const off = backend.onAuth((user) => {
      unsub?.()
      unsub = null
      unsubShopping?.()
      unsubShopping = null
      if (!user) {
        setEmail('')
        setRecipes([])
        setShopping([])
        setLoaded(false)
        setAuth('signedOut')
        return
      }
      setEmail(user.email)
      setAuth('ready')
      setError('')
      unsub = backend.subscribe(
        (list) => {
          setRecipes(list)
          setLoaded(true)
          setError('')
        },
        (e) => {
          if (e.code === 'permission-denied') setAuth('denied')
          else setError('Impossible de lire les recettes pour le moment.')
        },
      )
      // Lecture à part : si les règles Firestore n'ont pas encore la liste de courses, les recettes restent accessibles.
      unsubShopping = backend.subscribeShopping(
        (list) => {
          setShopping(list)
          setShoppingStatus('ok')
        },
        (e) => setShoppingStatus(e.code === 'permission-denied' ? 'denied' : 'error'),
      )
    })
    return () => {
      off()
      unsub?.()
      unsubShopping?.()
    }
  }, [backend])

  const signIn = useCallback(async () => {
    try {
      await backend.signIn()
      return ''
    } catch (e) {
      return signInMessage(e)
    }
  }, [backend])

  const signOut = useCallback(() => backend.signOut(), [backend])

  const create = useCallback(
    async (draft: Partial<RecipeDraft> & { name: string }) => {
      const id = backend.newId()
      const now = Date.now()
      await backend.set(id, { ...emptyDraft(), ...draft, createdAt: now, updatedAt: now })
      return id
    },
    [backend],
  )

  const save = useCallback(
    async (recipe: Recipe) => {
      const { id, ...data } = recipe
      await backend.set(id, { ...data, updatedAt: Date.now() })
    },
    [backend],
  )

  const patch = useCallback(
    (id: string, p: Partial<RecipeData>) => backend.merge(id, { ...p, updatedAt: Date.now() }),
    [backend],
  )

  const remove = useCallback((id: string) => backend.remove(id), [backend])

  const addMany = useCallback(
    async (drafts: (Partial<RecipeDraft> & { name: string })[]) => {
      const now = Date.now()
      const items = drafts.map((d, i) => ({
        id: backend.newId(),
        data: { ...emptyDraft(), ...d, createdAt: now + i, updatedAt: now } as RecipeData,
      }))
      await backend.batchSet(items)
      return items.map((it) => it.id)
    },
    [backend],
  )

  const patchMany = useCallback(
    async (items: { id: string; patch: Partial<RecipeData> }[]) => {
      const now = Date.now()
      await backend.batchMerge(items.map((it) => ({ id: it.id, patch: { ...it.patch, updatedAt: now } })))
    },
    [backend],
  )

  const logMade = useCallback(
    async (id: string, entry: LogEntry) => {
      const r = ref.current.find((x) => x.id === id)
      if (!r) return
      const journal = [...r.journal, entry].sort((a, b) => (a.date < b.date ? -1 : 1))
      await patch(id, { journal, rating: entry.rating ?? r.rating, toTry: false, weekAt: 0 })
    },
    [patch],
  )

  const removeLog = useCallback(
    async (id: string, index: number) => {
      const r = ref.current.find((x) => x.id === id)
      if (!r) return
      await patch(id, { journal: r.journal.filter((_, i) => i !== index) })
    },
    [patch],
  )

  const runShopping = useCallback(
    async (ops: ShoppingOp[]) => {
      if (ops.length) await backend.shoppingBatch(ops)
    },
    [backend],
  )

  const addToWeek = useCallback(
    async (items: { id: string; weekAt?: number }[]) => {
      const now = Date.now()
      const ops: ShoppingOp[] = []
      for (const it of items) {
        const r = ref.current.find((x) => x.id === it.id)
        if (r) ops.push(...planWeekAdd(r, shoppingRef.current, settings.servings, () => backend.newId(), now))
      }
      // Les deux écritures sont indépendantes : l'échec de la liste ne doit pas empêcher de choisir le plat.
      const results = await Promise.allSettled([
        patchMany(items.map((it) => ({ id: it.id, patch: { weekAt: it.weekAt ?? now } }))),
        runShopping(ops),
      ])
      const failed = results.find((r) => r.status === 'rejected')
      if (failed) throw (failed as PromiseRejectedResult).reason
    },
    [backend, patchMany, runShopping, settings.servings],
  )

  const addIngredientsToShopping = useCallback(
    async (id: string, servings: number) => {
      const r = ref.current.find((x) => x.id === id)
      if (!r) return
      await runShopping(planWeekAdd(r, shoppingRef.current, servings, () => backend.newId(), Date.now()))
    },
    [backend, runShopping],
  )

  const removeFromWeek = useCallback(
    async (ids: string[]) => {
      const ops = ids.flatMap((id) => planWeekRemove(id, shoppingRef.current))
      const results = await Promise.allSettled([
        patchMany(ids.map((id) => ({ id, patch: { weekAt: 0 } }))),
        runShopping(ops),
      ])
      const failed = results.find((r) => r.status === 'rejected')
      if (failed) throw (failed as PromiseRejectedResult).reason
    },
    [patchMany, runShopping],
  )

  const addShoppingItem = useCallback(
    async (text: string, aisle?: AisleId) => {
      const clean = text.trim()
      if (!clean) return
      await runShopping([
        {
          op: 'set',
          id: backend.newId(),
          data: {
            text: clean,
            aisle: aisle ?? guessAisle(clean),
            recipeId: '',
            recipeName: '',
            checked: false,
            createdAt: Date.now(),
          },
        },
      ])
    },
    [backend, runShopping],
  )

  const setShoppingChecked = useCallback(
    (id: string, checked: boolean) => runShopping([{ op: 'merge', id, patch: { checked } }]),
    [runShopping],
  )

  const setShoppingAisle = useCallback(
    (id: string, aisle: AisleId) => runShopping([{ op: 'merge', id, patch: { aisle } }]),
    [runShopping],
  )

  const removeShoppingItem = useCallback((id: string) => runShopping([{ op: 'delete', id }]), [runShopping])

  const clearCheckedShopping = useCallback(
    () => runShopping(shoppingRef.current.filter((i) => i.checked).map((i) => ({ op: 'delete', id: i.id }))),
    [runShopping],
  )

  const value = useMemo<Store>(
    () => ({
      mode: backend.mode,
      auth,
      email,
      recipes,
      loaded,
      error,
      shopping,
      shoppingStatus,
      signIn,
      signOut,
      create,
      save,
      patch,
      remove,
      addMany,
      patchMany,
      logMade,
      removeLog,
      addToWeek,
      addIngredientsToShopping,
      removeFromWeek,
      addShoppingItem,
      setShoppingChecked,
      setShoppingAisle,
      removeShoppingItem,
      clearCheckedShopping,
    }),
    [
      backend, auth, email, recipes, loaded, error, shopping, shoppingStatus, signIn, signOut, create, save, patch, remove,
      addMany, patchMany, logMade, removeLog, addToWeek, addIngredientsToShopping, removeFromWeek, addShoppingItem, setShoppingChecked,
      setShoppingAisle, removeShoppingItem, clearCheckedShopping,
    ],
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore(): Store {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('StoreProvider manquant')
  return ctx
}
