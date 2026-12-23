import {useEffect, useMemo} from 'react'
import {useSearchParams} from 'react-router'
import {CalendarDays, Star, TriangleAlert} from 'lucide-react'
import {useClinic} from '../lib/clinic.tsx'
import {useChecklist} from '../lib/storage.ts'
import {agendaUrl, MESSAGES, whatsappUrl} from '../lib/links.ts'
import {track} from '../lib/analytics.ts'
import {parsePhase, parseProcedure, PHASES, procedures, type PhaseId, type ProcedureId} from '../data/postOp.ts'
import {clinicProcedures} from '../data/clinics.ts'
import {buttonClass, CheckItem, Chips, Disclaimer, Header, Segmented, STROKE, WhatsGlyph} from '../components/ui.tsx'

export default function PostOp() {
  const {clinic, base} = useClinic()
  const [params, setParams] = useSearchParams()
  const allowedProcs = useMemo(() => clinicProcedures(clinic), [clinic])
  const parsedProc = parseProcedure(params.get('proc'))
  const proc: ProcedureId = (parsedProc && allowedProcs.includes(parsedProc) ? parsedProc : allowedProcs[0]) ?? 'extracao'
  const fase: PhaseId = parsePhase(params.get('fase')) ?? '24h'
  const procedure = procedures[proc]
  const phase = procedure.fases[fase]
  const {isChecked, toggle, checked} = useChecklist(`posop.${clinic.slug}.${proc}.${fase}`)

  const select = (next: {proc?: ProcedureId; fase?: PhaseId}) => {
    const p = new URLSearchParams(params)
    p.set('proc', next.proc ?? proc)
    p.set('fase', next.fase ?? fase)
    setParams(p, {replace: true})
  }

  // Normaliza o link recebido (ex.: ?proc=siso&fase=48h) para a forma canônica.
  useEffect(() => {
    if (params.get('proc') !== proc || params.get('fase') !== fase) {
      const p = new URLSearchParams(params)
      p.set('proc', proc)
      p.set('fase', fase)
      setParams(p, {replace: true})
    }
  }, [params, proc, fase, setParams])

  const done = phase.itens.filter(i => checked.includes(i.id)).length
  const phaseLabel = PHASES.find(p => p.id === fase)?.rotulo ?? fase
  const whatsMessage = useMemo(() => MESSAGES.posOp(clinic, procedure.nome, phaseLabel), [clinic, procedure.nome, phaseLabel])

  return (
    <main className="flex flex-1 flex-col">
      <Header title="Guia Pós-Op" back={base} />
      <div className="flex flex-col gap-4 px-5 pt-5 pb-8">
        <Segmented
          label="Procedimento"
          size="sm"
          options={allowedProcs.map(id => ({id, label: procedures[id].rotulo}))}
          value={proc}
          onChange={id => select({proc: id})}
        />
        <Chips label="Fase da recuperação" options={PHASES} value={fase} onChange={id => select({fase: id})} />

        <section key={`${proc}-${fase}`} className="fade-in" aria-live="polite">
          <div className="mt-1 mb-3 flex items-baseline justify-between gap-3">
            <h2 className="font-serif text-[1.55rem] leading-tight text-ink">{phase.titulo}</h2>
            <span className="shrink-0 text-[0.75rem] text-muted tabular">{done}/{phase.itens.length}</span>
          </div>
          <div className="flex flex-col gap-2.5">
            {phase.itens.map(item => (
              <CheckItem key={item.id} checked={isChecked(item.id)} onToggle={() => toggle(item.id)} title={item.titulo} detail={item.detalhe} />
            ))}
          </div>
        </section>

        {fase === '7d' && (
          <section className="fade-in rounded-2xl border border-alert-line/70 bg-alert-bg/60 p-5 text-center">
            <h3 className="font-serif text-[1.45rem] leading-tight text-ink">Como foi sua experiência?</h3>
            <p className="mt-1 text-[0.8rem] text-muted">Sua opinião ajuda a nossa equipe a cuidar cada vez melhor.</p>
            <div className="mt-4 flex flex-col gap-2.5">
              <a
                href={clinic.linkGoogleAvaliacao}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => track(clinic.slug, 'avaliacao', `${base}/pos-op`)}
                className={buttonClass.outline}
              >
                <Star className="size-[18px] text-accent" strokeWidth={STROKE} />
                Avaliar no Google
              </a>
              <a href={agendaUrl(clinic)} target="_blank" rel="noopener noreferrer" onClick={() => track(clinic.slug, 'agenda', `${base}/pos-op`)} className={buttonClass.primary}>
                <CalendarDays className="size-[18px]" strokeWidth={STROKE} />
                Agendar Retorno
              </a>
            </div>
          </section>
        )}

        <section className="rounded-2xl border border-alert-line bg-alert-bg p-5" aria-labelledby="sinais">
          <h3 id="sinais" className="flex items-center gap-2 text-[0.95rem] font-semibold text-alert-ink">
            <TriangleAlert className="size-[18px]" strokeWidth={STROKE} />
            Sinais de atenção
          </h3>
          <p className="mt-1 text-[0.8rem] text-alert-ink/85">Fale com a clínica se notar:</p>
          <ul className="mt-2 space-y-1.5">
            {procedure.sinais.map(s => (
              <li key={s} className="flex gap-2 text-[0.84rem] leading-snug text-alert-ink">
                <span aria-hidden="true" className="mt-[0.5em] size-1 shrink-0 rounded-full bg-alert-ink/60" />
                {s}
              </li>
            ))}
          </ul>
          <a
            href={whatsappUrl(clinic, whatsMessage)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track(clinic.slug, 'whatsapp', `${base}/pos-op`)}
            className={`${buttonClass.whatsapp} mt-4 w-full`}
          >
            <WhatsGlyph className="size-[18px]" />
            Falar com a Clínica no WhatsApp
          </a>
          <p className="mt-2 text-center text-[0.72rem] text-alert-ink/80">Em caso de emergência, procure atendimento imediato.</p>
        </section>

        <Disclaimer className="mt-2" />
      </div>
    </main>
  )
}
