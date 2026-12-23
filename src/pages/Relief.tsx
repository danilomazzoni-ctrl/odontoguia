import {lazy, Suspense, useCallback, useRef} from 'react'
import {useNavigate, useSearchParams} from 'react-router'
import {useClinic} from '../lib/clinic.tsx'
import {clinicPractices} from '../data/clinics.ts'
import {findPractice} from '../data/practices.ts'
import {PracticeGlyph} from '../components/icons.tsx'
import {Disclaimer, Header} from '../components/ui.tsx'

const Player = lazy(() => import('./Player.tsx'))

export default function Relief() {
  const {clinic, base} = useClinic()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const allowed = clinicPractices(clinic)
  const current = findPractice(params.get('play'))

  // Aberto por um toque aqui: o player é uma entrada no histórico (o voltar do celular fecha).
  // Aberto por link direto (?play=…): fechar só remove o parâmetro.
  const openedHere = useRef(false)
  const open = useCallback((id: string) => {
    const p = new URLSearchParams(params)
    p.set('play', id)
    openedHere.current = true
    setParams(p)
  }, [params, setParams])

  const close = useCallback(() => {
    if (openedHere.current) {
      openedHere.current = false
      navigate(-1)
      return
    }
    const p = new URLSearchParams(params)
    p.delete('play')
    setParams(p, {replace: true})
  }, [params, setParams, navigate])

  const main = allowed.filter(p => !p.complementar)
  const extra = allowed.filter(p => p.complementar)

  return (
    <main className="flex flex-1 flex-col">
      <Header title="Alívio Somático" back={base} />
      <div className="px-5 pt-5 pb-8">
        <p className="mb-4 text-center text-[0.9rem] text-muted">Pausas rápidas para desacelerar</p>
        <ul className="flex flex-col gap-3">
          {main.map((p, i) => (
            <li key={p.id} className={`rise-in rise-in-${Math.min(4, i + 1)}`}>
              <PracticeCard id={p.id} onOpen={open} />
            </li>
          ))}
        </ul>
        {extra.length > 0 && (
          <>
            <p className="eyebrow mt-7 mb-3 text-center text-muted">Complementar</p>
            <ul className="flex flex-col gap-3">
              {extra.map(p => (
                <li key={p.id}>
                  <PracticeCard id={p.id} onOpen={open} />
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="mt-6 text-center text-[0.8rem] text-muted">Dentes desencostados • Apoio ao tratamento</p>
        <Disclaimer className="mt-3" />
      </div>
      {current && (
        <Suspense fallback={<div className="immersive fixed inset-0 z-50" />}>
          <Player key={current.id} practice={current} onClose={close} />
        </Suspense>
      )}
    </main>
  )
}

function PracticeCard({id, onOpen}: {id: string; onOpen: (id: string) => void}) {
  const p = findPractice(id)!
  const duration = p.configuravel ? `${p.configuravel.min}–${p.configuravel.max} min` : `${p.minutos} min`
  return (
    <button
      onClick={() => onOpen(p.id)}
      className="flex min-h-[76px] w-full items-center gap-4 rounded-2xl border border-line bg-surface px-4 py-3.5 text-left transition-[border-color,box-shadow] duration-500 hover:border-accent/60 hover:shadow-[0_10px_30px_-22px_rgba(28,30,33,0.35)]"
      aria-label={`${p.titulo}, ${duration}. ${p.resumo}`}
    >
      <span className="grid size-10 shrink-0 place-items-center text-accent">
        <PracticeGlyph icon={p.icone} className="size-7" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[0.98rem] font-semibold leading-snug text-ink">{p.titulo}</span>
        <span className="mt-0.5 block text-[0.8rem] leading-snug text-muted">{p.resumo}</span>
      </span>
      <span className="shrink-0 self-start rounded-full bg-accent-soft px-2.5 py-1 text-[0.72rem] font-medium text-accent-strong tabular">{duration}</span>
    </button>
  )
}
