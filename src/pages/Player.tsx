import {useEffect, useRef, useState} from 'react'
import {Bell, BellOff, Box, Captions, ChevronLeft, Maximize2, Minimize2, Music, Pause, Play, RotateCcw, RotateCw, Speech, TriangleAlert, Type as TextIcon, Wind} from 'lucide-react'
import type {Practice} from '../data/practices.ts'
import {usePracticeSession} from '../audio/usePracticeSession.ts'
import {formatTime} from '../audio/timeline.ts'
import {deviceVoiceAvailable} from '../audio/engine.ts'
import {FractalWaves} from '../components/svg.tsx'
import {STROKE} from '../components/ui.tsx'
import {PracticeScene, hasHoloScene} from '../scenes/PracticeScene.tsx'
import {ScenicVideo} from '../scenes/ScenicVideo.tsx'
import {HEAD_CREDIT} from '../holo/holo.ts'
import {usePreference} from '../lib/storage.ts'
import {useClinic} from '../lib/clinic.tsx'
import {track} from '../lib/analytics.ts'
import {useFullscreen} from '../lib/device.ts'

type Prefs = {guideTone: boolean; deviceVoice: boolean; captions: boolean; music: boolean; view: '3d' | 'ondas'}
const DEFAULT_PREFS: Prefs = {guideTone: true, deviceVoice: false, captions: true, music: true, view: '3d'}

/**
 * Player escuro imersivo (tela cheia): o corpo de vidro com os feixes de luz da prática sobre as
 * ondas fractais em bronze, que crescem e diminuem com a respiração.
 */
export default function Player({practice, onClose}: {practice: Practice; onClose: () => void}) {
  const {clinic, base} = useClinic()
  const stage = useRef<HTMLDivElement>(null)
  const [prefs, setPrefs] = usePreference<Prefs>('player.prefs', DEFAULT_PREFS)
  const [minutes, setMinutes] = usePreference<number>(`player.minutos.${practice.id}`, practice.configuravel?.padrao ?? practice.minutos)
  const [warned, setWarned] = useState(!practice.aviso)
  const fullscreen = useFullscreen()
  // Prática com música opcional (Pausa em Silêncio): começa sempre sem música; o botão liga, baixinho.
  const optionalMusic = practice.musica === 'opcional'
  const [extraMusic, setExtraMusic] = useState(false)
  const musicOn = optionalMusic ? extraMusic : (prefs.music ?? true)
  const toggleMusic = () => { if (optionalMusic) setExtraMusic(!extraMusic); else set({music: !musicOn}) }
  const video = practice.cena === 'represa'
  // Ajustes da prática em vídeo: desligar a voz da narração e esconder o texto (fica só a paisagem).
  const extras = Boolean(practice.ajustesVideo)
  const [voiceOn, setVoiceOn] = usePreference<boolean>(`player.voz.${practice.id}`, true)
  const [textOn, setTextOn] = usePreference<boolean>(`player.texto.${practice.id}`, true)
  const narration = extras ? voiceOn : true
  const showText = extras ? textOn : true
  const [kick, setKick] = useState(0)
  const session = usePracticeSession(practice, practice.configuravel ? minutes : undefined, stage, {guideTone: prefs.guideTone, deviceVoice: prefs.deviceVoice, music: musicOn, narration})
  const {state, elapsed, total, playing, finished, hasMp3} = session
  const holo = hasHoloScene(practice.cena) && prefs.view === '3d'
  const fresh = elapsed < 0.2 && !playing && !finished
  const set = (patch: Partial<Prefs>) => setPrefs({...prefs, ...patch})

  // Esc fecha; espaço toca/pausa.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === ' ' && warned && (e.target as HTMLElement)?.tagName !== 'BUTTON' && (e.target as HTMLElement)?.tagName !== 'INPUT') {
        e.preventDefault()
        if (playing) session.pause(); else session.play()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, playing, session, warned])

  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const meta = document.querySelector('meta[name="theme-color"]')
    const prevColor = meta?.getAttribute('content')
    meta?.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--player-bg').trim() || '#1C1E21')
    return () => { document.body.style.overflow = prev; if (prevColor) meta?.setAttribute('content', prevColor) }
  }, [])

  useEffect(() => { if (finished) track(clinic.slug, 'conclusao', `${base}/alivio/${practice.id}`) }, [finished, clinic.slug, base, practice.id])

  const toggle = () => {
    if (playing) { session.pause(); return }
    setKick(k => k + 1)
    if (fresh) track(clinic.slug, 'play', `${base}/alivio/${practice.id}`)
    session.play()
  }

  const pct = total ? Math.min(100, (elapsed / total) * 100) : 0
  const paced = state.phase === 'inhale' || state.phase === 'exhale' || state.phase === 'hold'
  const durationLabel = practice.configuravel ? `${minutes} min` : `${practice.minutos} min`

  return (
    <div
      ref={stage}
      className={`immersive fade-in fixed inset-0 z-50 flex flex-col overflow-y-auto ${video ? 'immersive--video' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={`${practice.titulo}, ${practice.tipo}`}
      data-phase="natural"
    >
      {video && <ScenicVideo src="/video/represa.mp4" poster="/video/represa.jpg" kick={kick} />}
      <div className="mx-auto flex min-h-full w-full max-w-[440px] flex-col">
        {/* Topo */}
        <header className="safe-top flex h-14 shrink-0 items-center border-b border-white/10 px-2">
          <button onClick={onClose} className="grid size-11 place-items-center rounded-full text-white/85 hover:bg-white/5" aria-label="Voltar ao Alívio Somático">
            <ChevronLeft strokeWidth={STROKE} className="size-6" />
          </button>
          <p className="flex-1 text-center text-[0.98rem] font-medium text-white/90">Alívio Somático</p>
          {hasHoloScene(practice.cena) ? (
            <button
              onClick={() => set({view: prefs.view === '3d' ? 'ondas' : '3d'})}
              className={`grid size-11 place-items-center rounded-full hover:bg-white/5 ${prefs.view === '3d' ? 'text-accent' : 'text-white/55'}`}
              aria-label={prefs.view === '3d' ? 'Mostrar só as ondas' : 'Mostrar o guia 3D'}
              aria-pressed={prefs.view === '3d'}
              title={prefs.view === '3d' ? 'Guia 3D ligado' : 'Guia 3D desligado'}
            >
              <Box strokeWidth={STROKE} className="size-5" />
            </button>
          ) : <span className="w-11" />}
        </header>

        {/* Palco da represa: o vídeo aparece; só um anel leve respira junto com o sopro */}
        {video ? (
          <div className="relative flex min-h-[240px] flex-1 flex-col items-center justify-center">
            <div className={`breath-ring ${playing || elapsed > 0 ? 'is-on' : ''}`} />
            <p className={`pointer-events-none absolute inset-x-0 bottom-1 text-center text-[0.78rem] tracking-[0.22em] text-white/80 uppercase transition-opacity duration-500 ${showText ? '' : 'opacity-0'}`} aria-live="polite">
              {finished ? 'Concluído' : fresh ? 'Toque para começar' : paced ? state.label : state.seg.titulo}
            </p>
          </div>
        ) : (
        /* Palco: ondas fractais atrás, corpo de vidro com feixes de luz à frente */
        <div className="relative flex shrink-0 items-center justify-center pt-3">
          <div className="pointer-events-none absolute inset-x-0 top-1/2 mx-auto aspect-square w-[min(96vw,400px)] -translate-y-1/2">
            <FractalWaves behind={holo} />
          </div>
          <div className="fx-stage" style={{opacity: holo ? 1 : 0, transition: 'opacity .8s'}}>
            {holo ? <PracticeScene cena={practice.cena} /> : null}
          </div>
          {/* Fase atual */}
          <div className="pointer-events-none absolute inset-x-0 bottom-1 text-center" aria-live="polite">
            <p className={`text-[0.78rem] tracking-[0.22em] uppercase transition-opacity duration-500 ${paced && (playing || elapsed > 0) ? 'text-accent opacity-100' : 'text-white/45 opacity-90'}`}>
              {finished ? 'Concluído' : fresh ? 'Toque para começar' : paced ? state.label : state.seg.titulo}
            </p>
          </div>
        </div>
        )}

        {/* Título */}
        <div className={`mt-3 shrink-0 px-6 text-center transition-opacity duration-500 ${showText ? '' : 'pointer-events-none opacity-0'}`} aria-hidden={!showText}>
          <h2 className="font-serif text-[1.9rem] leading-[1.12] font-normal text-balance text-white">{practice.titulo}</h2>
          <p className={`mt-0.5 text-[0.86rem] ${video ? 'text-white/75' : 'text-[color-mix(in_srgb,var(--fx-lilac)_75%,#fff)]'}`}>{practice.tipo} • {durationLabel}</p>
        </div>

        {/* Legenda da etapa */}
        <div className="mt-3 min-h-[3.6rem] shrink-0 px-8 text-center">
          {prefs.captions && showText && !fresh && state.seg.fala && (
            <p key={state.segIndex} className={`fade-in text-[0.86rem] leading-relaxed ${video ? 'text-white/85' : 'text-white/60'}`}>{state.seg.fala}</p>
          )}
          {fresh && practice.configuravel && (
            <div className="flex items-center justify-center gap-2" role="radiogroup" aria-label="Duração">
              {Array.from({length: practice.configuravel.max - practice.configuravel.min + 1}, (_, i) => practice.configuravel!.min + i).map(m => (
                <button
                  key={m}
                  role="radio"
                  aria-checked={m === minutes}
                  onClick={() => setMinutes(m)}
                  className={`min-h-11 min-w-12 rounded-full border px-3 text-[0.82rem] tabular transition-colors ${m === minutes ? 'border-accent bg-accent font-medium text-[var(--fx-ink)]' : 'border-white/15 text-white/70 hover:text-white'}`}
                >
                  {m} min
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Progresso */}
        <div className="mt-2 shrink-0 px-7">
          <input
            type="range"
            className="player-range"
            min={0}
            max={Math.round(total)}
            step={1}
            value={Math.round(elapsed)}
            onChange={e => session.seek(Number(e.target.value))}
            style={{'--fill': `${pct}%`} as React.CSSProperties}
            aria-label="Progresso da prática"
            aria-valuetext={`${formatTime(elapsed)} de ${formatTime(total)}`}
          />
          <div className="flex justify-between text-[0.72rem] text-white/50 tabular">
            <span>{formatTime(elapsed)}</span>
            <span>{formatTime(total)}</span>
          </div>
        </div>

        {/* Controles */}
        <div className="mt-3 flex shrink-0 items-center justify-center gap-9">
          <button onClick={() => session.skip(-10)} className="grid size-12 place-items-center rounded-full text-white/80 hover:bg-white/5" aria-label="Voltar 10 segundos">
            <RotateCcw strokeWidth={STROKE} className="size-6" />
          </button>
          <button
            onClick={toggle}
            disabled={!warned}
            className="grid size-[68px] place-items-center rounded-full bg-[linear-gradient(135deg,var(--fx-lilac),var(--fx-mint))] text-[var(--fx-ink)] shadow-[0_0_0_6px_rgba(185,160,255,0.12),0_14px_44px_-10px_rgba(108,232,186,0.55)] transition-transform duration-300 active:scale-95 disabled:opacity-40"
            aria-label={playing ? 'Pausar' : finished ? 'Repetir' : 'Tocar'}
          >
            {playing ? <Pause className="size-7" fill="currentColor" strokeWidth={0} /> : <Play className="ml-1 size-7" fill="currentColor" strokeWidth={0} />}
          </button>
          <button onClick={() => session.skip(10)} className="grid size-12 place-items-center rounded-full text-white/80 hover:bg-white/5" aria-label="Avançar 10 segundos">
            <RotateCw strokeWidth={STROKE} className="size-6" />
          </button>
        </div>

        {/* Ajustes discretos */}
        <div className="mt-3 flex shrink-0 items-center justify-center gap-2">
          <Toggle on={prefs.guideTone} onClick={() => set({guideTone: !prefs.guideTone})} label={video ? (prefs.guideTone ? 'Sopro guia ligado' : 'Sopro guia desligado') : prefs.guideTone ? 'Som guia ligado' : 'Som guia desligado'}>
            {video ? <Wind className="size-4" strokeWidth={STROKE} /> : prefs.guideTone ? <Bell className="size-4" strokeWidth={STROKE} /> : <BellOff className="size-4" strokeWidth={STROKE} />}
          </Toggle>
          <Toggle on={musicOn} onClick={toggleMusic} label={musicOn ? `Música: ${session.musicTrack.title} (ligada)` : optionalMusic ? 'Ligar música de fundo, baixa' : 'Música de fundo desligada'}>
            <Music className="size-4" strokeWidth={STROKE} />
          </Toggle>
          {extras ? (
            <>
              <Toggle on={voiceOn} onClick={() => setVoiceOn(!voiceOn)} label={voiceOn ? 'Voz da narração ligada' : 'Voz da narração desligada'}>
                <Speech className="size-4" strokeWidth={STROKE} />
              </Toggle>
              <Toggle on={textOn} onClick={() => setTextOn(!textOn)} label={textOn ? 'Texto na tela ligado' : 'Texto na tela desligado'}>
                <TextIcon className="size-4" strokeWidth={STROKE} />
              </Toggle>
            </>
          ) : (
            <Toggle on={prefs.captions} onClick={() => set({captions: !prefs.captions})} label={prefs.captions ? 'Legendas ligadas' : 'Legendas desligadas'}>
              <Captions className="size-4" strokeWidth={STROKE} />
            </Toggle>
          )}
          {!extras && hasMp3 === false && deviceVoiceAvailable() && (
            <Toggle on={prefs.deviceVoice} onClick={() => set({deviceVoice: !prefs.deviceVoice})} label={prefs.deviceVoice ? 'Voz do aparelho ligada' : 'Voz do aparelho desligada'}>
              <Speech className="size-4" strokeWidth={STROKE} />
            </Toggle>
          )}
          {fullscreen.supported && (
            <Toggle on={fullscreen.active} onClick={() => void fullscreen.toggle()} label={fullscreen.active ? 'Sair da tela cheia' : 'Tela cheia'}>
              {fullscreen.active ? <Minimize2 className="size-4" strokeWidth={STROKE} /> : <Maximize2 className="size-4" strokeWidth={STROKE} />}
            </Toggle>
          )}
        </div>

        {!video && <div className="flex-1" />}

        <footer className="safe-bottom shrink-0 px-6 pt-3 pb-2 text-center">
          {showText && <p className={`text-[0.8rem] ${video ? 'text-white/70' : 'text-white/55'}`}>{practice.nota}</p>}
          <p className={`mt-2 text-[0.64rem] leading-relaxed ${video ? 'text-white/50' : 'text-white/30'}`}>
            Apoio ao tratamento: não substitui avaliação clínica presencial.
            {holo && <><br />{HEAD_CREDIT}</>}
          </p>
        </footer>
      </div>

      {/* Aviso antes de começar (respiração alternada) */}
      {!warned && practice.aviso && (
        <div className="fade-in absolute inset-0 z-10 grid place-items-end bg-black/55 p-4 backdrop-blur-[2px] sm:place-items-center">
          <div className="w-full max-w-[400px] rounded-2xl border border-white/10 bg-[color-mix(in_srgb,var(--player-bg)_92%,#fff)] p-5 text-white shadow-2xl">
            <p className="flex items-center gap-2 text-[0.95rem] font-semibold"><TriangleAlert className="size-[18px] text-accent" strokeWidth={STROKE} /> Antes de começar</p>
            <p className="mt-2 text-[0.88rem] leading-relaxed text-white/75">{practice.aviso}</p>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button onClick={onClose} className="min-h-12 rounded-xl border border-white/15 text-[0.9rem] text-white/85 hover:bg-white/5">Pular</button>
              <button onClick={() => setWarned(true)} className="min-h-12 rounded-xl bg-accent text-[0.9rem] font-medium text-[var(--fx-ink)]">Entendi, continuar</button>
            </div>
          </div>
        </div>
      )}

      {/* Conclusão */}
      {finished && (
        <div className="fade-in pointer-events-none absolute inset-x-0 top-[22%] z-10 flex justify-center">
          <div className="pointer-events-auto rounded-2xl border border-white/10 bg-black/35 px-6 py-5 text-center text-white backdrop-blur-md">
            <p className="font-serif text-[1.6rem]">Prática concluída</p>
            <p className="mt-1 text-[0.82rem] text-white/65">Volte a ela sempre que notar o aperto.</p>
            <div className="mt-4 flex justify-center gap-2.5">
              <button onClick={() => session.play()} className="min-h-11 rounded-xl border border-white/15 px-4 text-[0.86rem] hover:bg-white/5">Repetir</button>
              <button onClick={onClose} className="min-h-11 rounded-xl bg-accent px-4 text-[0.86rem] font-medium text-[var(--fx-ink)]">Concluir</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function Toggle({on, onClick, label, children}: {on: boolean; onClick: () => void; label: string; children: React.ReactNode}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      aria-label={label}
      title={label}
      className={`grid size-11 place-items-center rounded-full border transition-colors ${on ? 'border-accent/50 text-accent' : 'border-white/10 text-white/40'} hover:bg-white/5`}
    >
      {children}
    </button>
  )
}
