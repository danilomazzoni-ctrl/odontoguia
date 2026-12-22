import {useCallback, useEffect, useState} from 'react'

/**
 * Progresso dos checklists e preferências, só no aparelho (localStorage).
 * Simplificação do tracker do Fractal: sem histórico, sem nuvem, sem identificação.
 */

const PREFIX = 'odontoguia.'

export function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

export function writeJSON(key: string, value: unknown) {
  try { localStorage.setItem(PREFIX + key, JSON.stringify(value)) } catch { /* armazenamento indisponível */ }
}

/** Conjunto de itens marcados, salvo por chave (clínica + procedimento + fase, por exemplo). */
export function useChecklist(key: string) {
  const [checked, setChecked] = useState<string[]>(() => readJSON<string[]>(key, []))
  useEffect(() => { setChecked(readJSON<string[]>(key, [])) }, [key])
  const toggle = useCallback((id: string) => {
    setChecked(prev => {
      const next = prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
      writeJSON(key, next)
      return next
    })
  }, [key])
  const reset = useCallback(() => { setChecked([]); writeJSON(key, []) }, [key])
  return {checked, toggle, reset, isChecked: (id: string) => checked.includes(id)}
}

export function usePreference<T>(key: string, fallback: T) {
  const [value, setValue] = useState<T>(() => readJSON<T>(key, fallback))
  const update = useCallback((next: T) => { setValue(next); writeJSON(key, next) }, [key])
  return [value, update] as const
}
