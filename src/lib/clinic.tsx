import {createContext, useContext, useEffect, useLayoutEffect, type ReactNode} from 'react'
import {useLocation} from 'react-router'
import {themeOf, type Clinic, type ClinicTheme} from '../data/clinics.ts'
import {track} from './analytics.ts'

type ClinicCtx = {clinic: Clinic; base: string}

const Ctx = createContext<ClinicCtx | null>(null)

export function useClinic() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useClinic fora do ClinicProvider')
  return ctx
}

const VARS: Record<keyof ClinicTheme, string> = {
  bg: '--bg',
  surface: '--surface',
  border: '--border',
  primary: '--primary',
  onPrimary: '--on-primary',
  accent: '--accent',
  accentStrong: '--accent-strong',
  accentSoft: '--accent-soft',
  text: '--text',
  muted: '--muted',
  alertBg: '--alert-bg',
  alertBorder: '--alert-border',
  alertText: '--alert-text',
  playerBg: '--player-bg',
}

/** Grava o tema da clínica nas CSS variables do :root (troca instantânea). */
export function applyTheme(theme: ClinicTheme) {
  const root = document.documentElement.style
  for (const [key, cssVar] of Object.entries(VARS)) root.setProperty(cssVar, theme[key as keyof ClinicTheme])
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.bg)
}

/**
 * Manifesto por clínica: ao instalar na tela inicial (Android/Chrome), o atalho abre direto
 * a página da clínica, com o nome e as cores dela.
 */
function applyManifest(clinic: Clinic, theme: ClinicTheme) {
  document.title = `${clinic.nome} · Portal do Paciente`
  document
    .querySelector('meta[name="apple-mobile-web-app-title"]')
    ?.setAttribute('content', clinic.nome)

  const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')
  if (!link) return
  const origin = location.origin
  const manifest = {
    name: `Portal do Paciente · ${clinic.nome}`,
    short_name: clinic.nome.length > 16 ? clinic.nome.slice(0, 16).trim() : clinic.nome,
    description: `Orientações e cuidados de ${clinic.nome}.`,
    lang: 'pt-BR',
    start_url: `${origin}/${clinic.slug}`,
    scope: `${origin}/`,
    display: 'standalone',
    background_color: theme.bg,
    theme_color: theme.bg,
    icons: [
      {src: `${origin}/icons/icon-192.png`, sizes: '192x192', type: 'image/png'},
      {src: `${origin}/icons/icon-512.png`, sizes: '512x512', type: 'image/png'},
      {src: `${origin}/icons/icon-maskable-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable'},
    ],
  }
  link.href = 'data:application/manifest+json,' + encodeURIComponent(JSON.stringify(manifest))
}

export function ClinicProvider({clinic, children}: {clinic: Clinic; children: ReactNode}) {
  const base = `/${clinic.slug}`
  const location = useLocation()

  useLayoutEffect(() => {
    const theme = themeOf(clinic)
    applyTheme(theme)
    applyManifest(clinic, theme)
    // Estilo visual completo da clínica (tipografia, cartões, logo): o CSS lê data-estilo.
    const root = document.documentElement
    if (clinic.estilo) root.dataset.estilo = clinic.estilo
    else delete root.dataset.estilo
  }, [clinic])

  // Uma abertura por rota visitada (sem query string: nada de parâmetros na métrica).
  useEffect(() => {
    const rota = location.pathname === '/' ? base : location.pathname
    track(clinic.slug, 'abertura', rota)
  }, [clinic.slug, base, location.pathname])

  return <Ctx.Provider value={{clinic, base}}>{children}</Ctx.Provider>
}
