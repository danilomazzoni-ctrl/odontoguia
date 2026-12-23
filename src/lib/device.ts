import {useCallback, useEffect, useState} from 'react'

export type DevicePlatform =
  | 'standalone'
  | 'ios-safari'
  | 'ios-other'
  | 'android-inapp'
  | 'android'
  | 'desktop'

export type DeviceInfo = {
  platform: DevicePlatform
  isStandalone: boolean
  isIOS: boolean
  isAndroid: boolean
  isInApp: boolean
  isIOSSafari: boolean
  canFullscreen: boolean
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{outcome: 'accepted' | 'dismissed'; platform: string}>
}

interface WebkitDocument extends Document {
  webkitFullscreenElement?: Element | null
  webkitExitFullscreen?: () => Promise<void> | void
}

interface WebkitElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void
}

export function detectDevice(): DeviceInfo {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      platform: 'desktop',
      isStandalone: false,
      isIOS: false,
      isAndroid: false,
      isInApp: false,
      isIOSSafari: false,
      canFullscreen: false,
    }
  }

  const ua = navigator.userAgent || ''
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & {standalone?: boolean}).standalone === true

  const isIOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

  const isAndroid = /Android/i.test(ua)
  const isInApp = /WhatsApp|FBAN|FBAV|Instagram|Line\/|MicroMessenger|wv\)/i.test(ua)
  const isIOSSafari =
    isIOS &&
    /Safari/i.test(ua) &&
    !/CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/i.test(ua) &&
    !isInApp

  const docEl = document.documentElement as WebkitElement
  const canFullscreen =
    !isIOS &&
    !isStandalone &&
    Boolean(docEl.requestFullscreen || docEl.webkitRequestFullscreen)

  let platform: DevicePlatform
  if (isStandalone) platform = 'standalone'
  else if (isIOSSafari) platform = 'ios-safari'
  else if (isIOS) platform = 'ios-other'
  else if (isAndroid && isInApp) platform = 'android-inapp'
  else if (isAndroid) platform = 'android'
  else platform = 'desktop'

  return {
    platform,
    isStandalone,
    isIOS,
    isAndroid,
    isInApp,
    isIOSSafari,
    canFullscreen,
  }
}

/* ── Captura global de beforeinstallprompt ──────────────────────────── */

let deferredPrompt: BeforeInstallPromptEvent | null = null
let appInstalled = false
let captureInitialized = false
const listeners = new Set<() => void>()

function emit() {
  for (const fn of listeners) fn()
}

export function initInstallCapture() {
  if (captureInitialized || typeof window === 'undefined') return
  captureInitialized = true

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault()
    deferredPrompt = event as BeforeInstallPromptEvent
    emit()
  })

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    appInstalled = true
    emit()
  })
}

export function useInstallPrompt() {
  const [, setTick] = useState(0)

  useEffect(() => {
    initInstallCapture()
    const bump = () => setTick(t => t + 1)
    listeners.add(bump)
    return () => {
      listeners.delete(bump)
    }
  }, [])

  const promptInstall = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    const ev = deferredPrompt
    if (!ev) return 'unavailable'
    deferredPrompt = null
    emit()
    try {
      await ev.prompt()
      const choice = await ev.userChoice
      if (choice.outcome === 'accepted') appInstalled = true
      emit()
      return choice.outcome
    } catch {
      return 'dismissed'
    }
  }, [])

  return {
    canNativeInstall: Boolean(deferredPrompt),
    installed: appInstalled,
    promptInstall,
  }
}

/* ── Fullscreen (Android e PC no navegador; nunca no iOS) ───────────── */

function isFullscreenActive(): boolean {
  if (typeof document === 'undefined') return false
  const doc = document as WebkitDocument
  return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement)
}

export function useFullscreen() {
  const [supported] = useState(() => detectDevice().canFullscreen)
  const [active, setActive] = useState(() => isFullscreenActive())

  useEffect(() => {
    if (!supported) return
    const sync = () => setActive(isFullscreenActive())
    document.addEventListener('fullscreenchange', sync)
    document.addEventListener('webkitfullscreenchange', sync)
    return () => {
      document.removeEventListener('fullscreenchange', sync)
      document.removeEventListener('webkitfullscreenchange', sync)
    }
  }, [supported])

  const toggle = useCallback(async () => {
    if (!supported) return
    const doc = document as WebkitDocument
    const el = document.documentElement as WebkitElement
    try {
      if (isFullscreenActive()) {
        if (doc.exitFullscreen) await doc.exitFullscreen()
        else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen()
      } else {
        if (el.requestFullscreen) await el.requestFullscreen()
        else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen()
      }
    } catch { /* navegador bloqueou ou não permitiu tela cheia */ }
  }, [supported])

  return {supported, active, toggle}
}
