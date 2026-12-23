import {useEffect, useMemo, useState} from 'react'
import {
  Download,
  Maximize2,
  Minimize2,
  MoreVertical,
  Share,
  Smartphone,
  X,
} from 'lucide-react'
import type {Clinic} from '../data/clinics.ts'
import {detectDevice, useFullscreen, useInstallPrompt} from '../lib/device.ts'
import {ClinicMark} from './svg.tsx'
import {buttonClass, STROKE} from './ui.tsx'

const DISMISS_KEY = 'odontoguia.install.dismissedAt'
const DISMISS_TTL_MS = 14 * 24 * 60 * 60 * 1000

function wasRecentlyDismissed(): boolean {
  try {
    const raw = localStorage.getItem(DISMISS_KEY)
    if (!raw) return false
    const ts = Number(raw)
    if (!Number.isFinite(ts)) return false
    return Date.now() - ts < DISMISS_TTL_MS
  } catch {
    return false
  }
}

function markDismissed() {
  try {
    localStorage.setItem(DISMISS_KEY, String(Date.now()))
  } catch { /* armazenamento indisponível */ }
}

/**
 * Botões discretos no canto superior direito da Home:
 * - Tela cheia: apenas em Android/PC no navegador (escondido no iOS e quando instalado).
 * - Instalar: permite reabrir o guia de instalação fora do modo standalone.
 */
export function HomeChromeActions({onOpenInstall}: {onOpenInstall: () => void}) {
  const device = useMemo(() => detectDevice(), [])
  const fullscreen = useFullscreen()
  const {canNativeInstall, installed} = useInstallPrompt()

  const showInstall =
    !device.isStandalone &&
    !installed &&
    (canNativeInstall || device.isIOS || device.isAndroid)

  if (!fullscreen.supported && !showInstall) return null

  return (
    <div className="safe-top absolute top-0 right-3 z-20 flex items-center gap-1.5 pt-3">
      {showInstall && (
        <button
          type="button"
          onClick={onOpenInstall}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-surface/85 px-2.5 text-[0.72rem] font-medium text-ink backdrop-blur-sm transition-colors hover:border-accent"
          aria-label="Instalar na tela inicial"
          title="Instalar na tela inicial"
        >
          {canNativeInstall
            ? <Download className="size-3.5 text-accent-strong" strokeWidth={STROKE + 0.15} />
            : <Smartphone className="size-3.5 text-accent-strong" strokeWidth={STROKE + 0.15} />}
          <span>Instalar</span>
        </button>
      )}
      {fullscreen.supported && (
        <button
          type="button"
          onClick={() => void fullscreen.toggle()}
          className="grid size-9 place-items-center rounded-full border border-line bg-surface/85 text-muted backdrop-blur-sm transition-colors hover:border-accent hover:text-ink"
          aria-label={fullscreen.active ? 'Sair da tela cheia' : 'Abrir em tela cheia'}
          title={fullscreen.active ? 'Sair da tela cheia' : 'Tela cheia'}
        >
          {fullscreen.active
            ? <Minimize2 className="size-4" strokeWidth={STROKE} />
            : <Maximize2 className="size-4" strokeWidth={STROKE} />}
        </button>
      )}
    </div>
  )
}

/**
 * Guia/prompt de instalação na 1ª visita, adaptado ao SO/navegador:
 * - Nunca aparece em standalone, já instalado ou ?preview=1.
 * - No desktop só aparece automaticamente se o navegador suportar instalação nativa.
 */
export function InstallPromptModal({
  clinic,
  isPreview,
  forceOpen,
  onCloseForce,
}: {
  clinic: Clinic
  isPreview?: boolean
  forceOpen: boolean
  onCloseForce: () => void
}) {
  const device = useMemo(() => detectDevice(), [])
  const {canNativeInstall, installed, promptInstall} = useInstallPrompt()
  const [autoOpen, setAutoOpen] = useState(false)

  const eligibleAuto =
    !isPreview &&
    !device.isStandalone &&
    !installed &&
    !wasRecentlyDismissed() &&
    (canNativeInstall || device.platform === 'ios-safari' || device.platform === 'ios-other' || device.platform === 'android' || device.platform === 'android-inapp')

  useEffect(() => {
    if (!eligibleAuto) return
    const timer = setTimeout(() => setAutoOpen(true), 1200)
    return () => clearTimeout(timer)
  }, [eligibleAuto])

  const open = (forceOpen || autoOpen) && !device.isStandalone && !installed
  if (!open) return null

  const dismiss = () => {
    if (!forceOpen) markDismissed()
    setAutoOpen(false)
    onCloseForce()
  }

  const handleNativeInstall = async () => {
    const outcome = await promptInstall()
    if (outcome === 'accepted') {
      setAutoOpen(false)
      onCloseForce()
    } else {
      dismiss()
    }
  }

  return (
    <div className="fade-in fixed inset-0 z-40 flex items-end justify-center bg-black/35 p-4 backdrop-blur-[2px] sm:items-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="install-title"
        className="safe-bottom w-full max-w-[400px] rounded-2xl border border-line bg-surface p-5 shadow-2xl"
      >
        <div className="flex items-start gap-3">
          <ClinicMark
            initials={clinic.iniciaisMonograma}
            logoUrl={clinic.logoUrl}
            marca={clinic.marca}
            size={40}
          />
          <div className="min-w-0 flex-1">
            <h2 id="install-title" className="text-[1rem] font-semibold leading-snug text-ink">
              Instalar {clinic.nome}
            </h2>
            <p className="mt-0.5 text-[0.8rem] text-muted">
              Tenha seu roteiro e orientações direto na tela inicial, em tela cheia.
            </p>
          </div>
          <button
            type="button"
            onClick={dismiss}
            className="grid size-8 shrink-0 place-items-center rounded-full text-muted hover:bg-accent-soft/60 hover:text-ink"
            aria-label="Fechar aviso de instalação"
          >
            <X className="size-4" strokeWidth={STROKE} />
          </button>
        </div>

        <div className="mt-4">
          {canNativeInstall ? (
            <button
              type="button"
              onClick={() => void handleNativeInstall()}
              className={`${buttonClass.primary} w-full`}
            >
              <Download className="size-[18px]" strokeWidth={STROKE} />
              Instalar na tela inicial
            </button>
          ) : device.platform === 'ios-safari' ? (
            <ol className="space-y-2 rounded-xl border border-line bg-bg p-3.5 text-[0.82rem] leading-snug text-ink">
              <li className="flex items-center gap-2.5">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent-soft text-[0.74rem] font-semibold text-accent-strong">1</span>
                <span>
                  Toque em <strong className="inline-flex items-center gap-1 font-semibold">Compartilhar <Share className="inline size-3.5 text-accent-strong" strokeWidth={STROKE + 0.2} /></strong> na barra do Safari.
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent-soft text-[0.74rem] font-semibold text-accent-strong">2</span>
                <span>
                  Selecione <strong className="font-semibold">“Adicionar à Tela de Início”</strong> para abrir em tela cheia.
                </span>
              </li>
            </ol>
          ) : device.platform === 'ios-other' ? (
            <p className="rounded-xl border border-line bg-bg p-3.5 text-[0.82rem] leading-relaxed text-ink">
              No iPhone/iPad, abra este link no <strong className="font-semibold">Safari</strong> e depois toque em{' '}
              <strong className="font-semibold">Compartilhar → Adicionar à Tela de Início</strong>.
            </p>
          ) : device.platform === 'android-inapp' ? (
            <p className="rounded-xl border border-line bg-bg p-3.5 text-[0.82rem] leading-relaxed text-ink">
              Toque no menu{' '}
              <MoreVertical className="inline size-4 align-text-bottom text-accent-strong" strokeWidth={STROKE + 0.2} />{' '}
              e escolha <strong className="font-semibold">“Abrir no navegador”</strong> (Chrome) para adicionar à tela inicial em tela cheia.
            </p>
          ) : device.platform === 'android' ? (
            <p className="rounded-xl border border-line bg-bg p-3.5 text-[0.82rem] leading-relaxed text-ink">
              Toque no menu{' '}
              <MoreVertical className="inline size-4 align-text-bottom text-accent-strong" strokeWidth={STROKE + 0.2} />{' '}
              do navegador e escolha <strong className="font-semibold">“Adicionar à tela inicial”</strong> ou{' '}
              <strong className="font-semibold">“Instalar aplicativo”</strong>.
            </p>
          ) : (
            <p className="rounded-xl border border-line bg-bg p-3.5 text-[0.82rem] leading-relaxed text-muted">
              Seu navegador atual não oferece instalação rápida. Você pode salvar este endereço nos favoritos ou abrir pelo celular.
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={dismiss}
          className={`${buttonClass.ghost} mt-2.5 min-h-10 w-full text-[0.82rem] text-muted`}
        >
          Agora não
        </button>
      </div>
    </div>
  )
}
