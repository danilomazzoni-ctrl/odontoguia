import {useCallback, useEffect, useRef, useState} from 'react'
import {useSearchParams} from 'react-router'
import {CalendarPlus, Pause, Play, SkipBack, SkipForward, Volume2, VolumeX} from 'lucide-react'
import {useClinic} from '../lib/clinic.tsx'
import {clinicHygieneIds} from '../data/clinics.ts'
import {useChecklist, usePreference} from '../lib/storage.ts'
import {addMonths, buildIcs, downloadIcs} from '../lib/ics.ts'
import {track} from '../lib/analytics.ts'
import {BRUSH_SECONDS, FINISH_TIP, guides, QUADRANT_SECONDS, QUADRANTS, REMINDERS, type QuadrantId} from '../data/hygiene.ts'
import {ArchDiagram, RingTimer} from '../components/svg.tsx'
import {GuideGlyph} from '../components/icons.tsx'
import {Accordion, buttonClass, CheckItem, Disclaimer, Header, Segmented, STROKE} from '../components/ui.tsx'
import {chime, done, keepAwake, setMuted, unlockAudio, vibrate} from '../audio/engine.ts'

type Tab = 'timer' | 'guias'

export default function Hygiene() {
  const {base} = useClinic()
  const [params, setParams] = useSearchParams()
  const tab: Tab = params.get('aba') === 'guias' ? 'guias' : 'timer'
  const setTab = (t: Tab) => {
    const p = new URLSearchParams(params)
    if (t === 'guias') p.set('aba', 'guias'); else p.delete('aba')
    setParams(p, {replace: true})
  }
  return (
    <main className="flex flex-1 flex-col">
      <Header title={tab === 'timer' ? 'Timer Guiado' : 'Higiene & Placa'} close={base} />
      <div className="px-5 pt-4">
        <Segmented label="Seções de higiene" value={tab} onChange={setTab} options={[{id: 'timer', label: 'Timer 2 min'}, {id: 'guias', label: 'Guias & Placa'}]} />
      </div>
      {tab === 'timer' ? <BrushTimer /> : <Guides />}
    </main>
  )
}

/* ── Timer de escovação ─────────────────────────────────────────────── */

function BrushTimer() {
  const [muted, setMutedPref] = usePreference('higiene.mudo', false)
  const [elapsed, setElapsed] = useState(0)
  const [running, setRunning] = useState(false)
  const clock = useRef({base: 0, startedAt: 0})
  const lastQ = useRef<QuadrantId>(1)

  useEffect(() => { setMuted(muted) }, [muted])
  useEffect(() => () => { setMuted(false); void keepAwake(false) }, [])

  const now = useCallback(() => clock.current.base + (running ? (performance.now() - clock.current.startedAt) / 1000 : 0), [running])

  useEffect(() => {
    if (!running) return
    let frame = 0
    let painted = -1
    const tick = () => {
      frame = requestAnimationFrame(tick)
      const t = Math.min(BRUSH_SECONDS, now())
      // ~20 quadros/s bastam para o anel; poupa bateria durante os 2 minutos.
      if (t - painted >= 0.05 || t >= BRUSH_SECONDS) { painted = t; setElapsed(t) }
      const q = Math.min(4, Math.floor(t / QUADRANT_SECONDS) + 1) as QuadrantId
      if (q !== lastQ.current && t < BRUSH_SECONDS) {
        lastQ.current = q
        chime(0.16, 660 + q * 60)
        vibrate(30)
      }
      if (t >= BRUSH_SECONDS) {
        clock.current = {base: BRUSH_SECONDS, startedAt: 0}
        setRunning(false)
        void keepAwake(false)
        done()
        vibrate([40, 80, 40])
      }
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [running, now])

  const toggle = () => {
    unlockAudio(false)
    if (running) {
      clock.current = {base: now(), startedAt: 0}
      setRunning(false)
      void keepAwake(false)
    } else {
      if (clock.current.base >= BRUSH_SECONDS) { clock.current.base = 0; setElapsed(0); lastQ.current = 1 }
      if (clock.current.base === 0) chime(0.14, 720)
      clock.current.startedAt = performance.now()
      setRunning(true)
      void keepAwake(true)
    }
  }

  const jumpTo = (q: QuadrantId) => {
    unlockAudio(false)
    const t = (q - 1) * QUADRANT_SECONDS
    lastQ.current = q
    clock.current = {base: t, startedAt: performance.now()}
    setElapsed(t)
    chime(0.12, 660 + q * 60)
  }

  const finished = elapsed >= BRUSH_SECONDS
  const remaining = Math.max(0, Math.ceil(BRUSH_SECONDS - elapsed))
  const q = Math.min(4, Math.floor(elapsed / QUADRANT_SECONDS) + 1) as QuadrantId
  const quadrant = QUADRANTS[q - 1]
  const qLeft = Math.max(0, Math.ceil(QUADRANT_SECONDS - (elapsed - (q - 1) * QUADRANT_SECONDS)))
  const mm = String(Math.floor(remaining / 60)).padStart(2, '0')
  const ss = String(remaining % 60).padStart(2, '0')

  return (
    <section className="flex flex-1 flex-col items-center px-5 pt-6 pb-6">
      <RingTimer progress={elapsed / BRUSH_SECONDS} size={212}>
        <p className="font-serif text-[3.4rem] leading-none text-ink tabular" aria-live="off">{mm}:{ss}</p>
        <p className="mt-1.5 text-[0.82rem] text-muted">{finished ? 'Escovação completa' : 'Movimentos suaves'}</p>
      </RingTimer>

      <ArchDiagram
        active={finished ? 0 : (running || elapsed > 0 ? q : 1)}
        onSelect={jumpTo}
        className="mt-5 h-[188px] w-auto"
      />

      <p className="mt-2 text-[0.92rem] font-medium text-ink tabular" aria-live="polite">
        {finished ? 'Pronto!' : <>Quadrante {q} • {qLeft}s <span className="font-normal text-muted">— {quadrant.nome}</span></>}
      </p>

      <div className="mt-4 flex items-center justify-center gap-7">
        <button onClick={() => jumpTo(Math.max(1, q - 1) as QuadrantId)} className="grid size-12 place-items-center rounded-full text-muted hover:bg-accent-soft/60 hover:text-ink" aria-label="Quadrante anterior">
          <SkipBack strokeWidth={STROKE} className="size-5" />
        </button>
        <button onClick={toggle} className="grid size-16 place-items-center rounded-full bg-accent text-white shadow-[0_12px_34px_-16px_var(--accent)] active:scale-95" aria-label={running ? 'Pausar' : finished ? 'Recomeçar' : 'Começar'}>
          {running ? <Pause className="size-6" fill="currentColor" strokeWidth={0} /> : <Play className="ml-0.5 size-6" fill="currentColor" strokeWidth={0} />}
        </button>
        <button onClick={() => jumpTo(Math.min(4, q + 1) as QuadrantId)} className="grid size-12 place-items-center rounded-full text-muted hover:bg-accent-soft/60 hover:text-ink" aria-label="Próximo quadrante">
          <SkipForward strokeWidth={STROKE} className="size-5" />
        </button>
      </div>

      <div className="flex-1" />
      <div className="mt-6 flex w-full items-start gap-3 border-t border-line pt-4">
        <p className="flex-1 text-center text-[0.8rem] leading-snug text-muted">{finished ? FINISH_TIP : `${quadrant.dica} • 30s por área`}</p>
        <button onClick={() => setMutedPref(!muted)} className="grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-accent-soft/60" aria-pressed={muted} aria-label={muted ? 'Ativar som' : 'Silenciar som'}>
          {muted ? <VolumeX className="size-5" strokeWidth={STROKE} /> : <Volume2 className="size-5" strokeWidth={STROKE} />}
        </button>
      </div>
    </section>
  )
}

/* ── Guias & Placa ──────────────────────────────────────────────────── */

function Guides() {
  const {clinic, base} = useClinic()
  const [params] = useSearchParams()
  const allowedIds = clinicHygieneIds(clinic)
  const visibleGuides = guides.filter(g => allowedIds.includes(g.id))
  const list = visibleGuides.length > 0 ? visibleGuides : guides
  const requestedGuide = params.get('guia')
  const validRequested = requestedGuide && list.some(g => g.id === requestedGuide) ? requestedGuide : null
  const fallbackGuide = list.some(g => g.id === 'placa') ? 'placa' : (list[0]?.id ?? 'placa')
  const [open, setOpen] = useState<string>(validRequested ?? fallbackGuide)
  const {isChecked, toggle, checked} = useChecklist(`higiene.${clinic.slug}`)
  const [reminder, setReminder] = useState<(typeof REMINDERS)[number]['id']>('escova-3m')

  useEffect(() => {
    if (validRequested) setOpen(validRequested)
  }, [validRequested])

  const save = () => {
    const r = REMINDERS.find(x => x.id === reminder)!
    const data = addMonths(new Date(), r.meses)
    downloadIcs(`lembrete-${r.id}.ics`, buildIcs({titulo: r.titulo, data, clinic}))
    track(clinic.slug, 'ics', `${base}/higiene`)
  }

  return (
    <section className="flex flex-1 flex-col px-5 pt-5 pb-6">
      <div className="flex flex-col gap-3">
        {list.map(guide => {
          const n = guide.itens.filter(i => checked.includes(`${guide.id}.${i.id}`)).length
          return (
            <Accordion
              key={guide.id}
              title={guide.titulo}
              icon={<GuideGlyph icon={guide.icone} className="size-6" />}
              open={open === guide.id}
              onToggle={() => setOpen(open === guide.id ? '' : guide.id)}
              meta={n > 0 ? <span className="text-[0.72rem] text-muted tabular">{n}/{guide.itens.length}</span> : null}
            >
              <div className="flex flex-col">
                {guide.itens.map(item => (
                  <CheckItem key={item.id} framed={false} checked={isChecked(`${guide.id}.${item.id}`)} onToggle={() => toggle(`${guide.id}.${item.id}`)} title={item.titulo} detail={item.detalhe} />
                ))}
              </div>
            </Accordion>
          )
        })}
      </div>

      <div className="flex-1" />
      <div className="mt-8 rounded-2xl border border-line bg-surface p-4">
        <p className="text-[0.86rem] font-medium text-ink">Lembrete no calendário</p>
        <div className="mt-3 flex gap-2" role="radiogroup" aria-label="Tipo de lembrete">
          {REMINDERS.map(r => (
            <button
              key={r.id}
              role="radio"
              aria-checked={reminder === r.id}
              onClick={() => setReminder(r.id)}
              className={`min-h-11 flex-1 rounded-xl border px-2 text-[0.78rem] leading-tight transition-colors ${reminder === r.id ? 'border-accent bg-accent-soft text-ink' : 'border-line text-muted'}`}
            >
              {r.rotulo}
            </button>
          ))}
        </div>
        <button onClick={save} className={`${buttonClass.outline} mt-3 w-full`}>
          <CalendarPlus className="size-[18px] text-accent" strokeWidth={STROKE} />
          Salvar lembrete no calendário
        </button>
        <p className="mt-2 text-center text-[0.7rem] text-muted">O arquivo .ics é criado no seu aparelho; nada é enviado.</p>
      </div>
      <Disclaimer className="mt-5" />
    </section>
  )
}
