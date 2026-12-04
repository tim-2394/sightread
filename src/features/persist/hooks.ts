import { isBrowser } from '@/utils'
import { useCallback, useEffect, useRef, useState } from 'react'
import Storage from './storage'

const CHANGE_EVENT = 'sightread:persisted-state-change'

export function usePersistedState<T>(key: string, init: T): [T, (state: T) => void] {
  const initRef = useRef(init)
  initRef.current = init
  const [state, setState] = useState<T>(() => {
    if (!isBrowser()) {
      return init
    }
    return Storage.get<T | null>(key) ?? init
  })
  const setPersistedState = useCallback(
    (s: T) => {
      setState(s)
      Storage.set(key, s)
      window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: { key, value: s } }))
    },
    [key],
  )

  useEffect(() => {
    const syncSameTab = (event: Event) => {
      const detail = (event as CustomEvent<{ key: string; value: T }>).detail
      if (detail?.key === key) setState(detail.value)
    }
    const syncOtherTab = (event: StorageEvent) => {
      if (event.key !== key) return
      Storage.cache.delete(key)
      setState(Storage.get<T>(key) ?? initRef.current)
    }
    window.addEventListener(CHANGE_EVENT, syncSameTab)
    window.addEventListener('storage', syncOtherTab)
    return () => {
      window.removeEventListener(CHANGE_EVENT, syncSameTab)
      window.removeEventListener('storage', syncOtherTab)
    }
  }, [key])

  if (!isBrowser()) {
    return [init, () => {}]
  }

  return [state, setPersistedState]
}
