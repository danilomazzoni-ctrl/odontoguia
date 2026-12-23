import {Link} from 'react-router'
import {Clock, ExternalLink, MapPin, Play} from 'lucide-react'
import {useClinic} from '../lib/clinic.tsx'
import {useChecklist} from '../lib/storage.ts'
import {MESSAGES, whatsappUrl} from '../lib/links.ts'
import {track} from '../lib/analytics.ts'
import {clinicHasAbout, clinicLine, mapsUrl} from '../data/clinics.ts'
import {ClinicMark} from '../components/svg.tsx'
import {buttonClass, CheckItem, Header, STROKE, WhatsGlyph} from '../components/ui.tsx'

const LEVAR = [
  {id: 'documento', titulo: 'Documento com foto (RG ou CNH)'},
  {id: 'exames', titulo: 'Exames ou receitas recentes'},
  {id: 'placa', titulo: 'Sua placa, se já utilizar'},
  {id: 'remedios', titulo: 'Lista dos remédios que você usa'},
]

export default function FirstVisit() {
  const {clinic, base} = useClinic()
  const {isChecked, toggle} = useChecklist(`primeira.${clinic.slug}`)
  const maps = mapsUrl(clinic.endereco)
  const hasAbout = clinicHasAbout(clinic)
  return (
    <main className="flex flex-1 flex-col">
      <Header title="" back={base} />
      <section className="flex flex-col items-center px-6 pt-2 text-center">
        <ClinicMark initials={clinic.iniciaisMonograma} logoUrl={clinic.logoUrl} marca={clinic.marca} size={42} />
        <p className="eyebrow mt-3 text-ink">{clinic.nome}</p>
        <p className="mt-0.5 text-[0.78rem] text-muted">{clinicLine(clinic)}</p>
        <h1 className="mt-6 font-serif text-[2.3rem] leading-tight text-ink">Primeira Consulta</h1>
        <p className="mt-1 text-[0.92rem] text-muted">Bem-vindo ao {clinic.nome}</p>
      </section>

      <div className="mt-6 flex flex-col gap-3 px-5 pb-6">
        <Link
          to={`${base}/alivio?play=ansiedade-pre-consulta`}
          className="flex min-h-[84px] items-center gap-4 rounded-2xl border border-alert-line/70 bg-accent-soft/70 px-4 py-4 transition-colors hover:border-accent"
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-white">
            <Play className="ml-0.5 size-5" fill="currentColor" strokeWidth={0} />
          </span>
          <span className="min-w-0">
            <span className="block text-[0.8rem] font-medium text-muted">Antes de entrar</span>
            <span className="block text-[0.98rem] font-semibold text-ink">Ansiedade Pré-Consulta · 2 min</span>
            <span className="block text-[0.8rem] text-muted">Pausa rápida de respiração para acalmar</span>
          </span>
        </Link>

        <section className="rounded-2xl border border-line bg-surface px-4 pt-4 pb-2">
          <h2 className="text-[0.95rem] font-semibold text-ink">O que levar</h2>
          <div className="mt-1 flex flex-col">
            {LEVAR.map(i => <CheckItem key={i.id} framed={false} checked={isChecked(i.id)} onToggle={() => toggle(i.id)} title={i.titulo} />)}
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-surface p-4">
          <h2 className="text-[0.95rem] font-semibold text-ink">Como chegar</h2>
          <a href={maps} target="_blank" rel="noopener noreferrer" className="mt-2 flex items-start gap-2 text-[0.86rem] text-ink underline-offset-4 hover:underline">
            <MapPin className="mt-0.5 size-4 shrink-0 text-accent" strokeWidth={STROKE} />
            {clinic.endereco}
          </a>
          <p className="mt-1.5 pl-6 text-[0.8rem] leading-snug text-muted">{clinic.orientacoesChegada}</p>
          {clinic.horarios && clinic.horarios.length > 0 && (
            <div className="mt-3 flex items-start gap-2 border-t border-line/70 pt-3">
              <Clock className="mt-0.5 size-4 shrink-0 text-accent" strokeWidth={STROKE} />
              <ul className="space-y-0.5 text-[0.8rem] text-ink tabular">
                {clinic.horarios.map(h => <li key={h}>{h}</li>)}
              </ul>
            </div>
          )}
          <a
            href={maps}
            target="_blank"
            rel="noopener noreferrer"
            className={`${buttonClass.outline} mt-3 min-h-10 w-full text-[0.82rem]`}
          >
            <ExternalLink className="size-4 text-accent-strong" strokeWidth={STROKE} />
            Abrir no Google Maps
          </a>
        </section>

        {hasAbout && (
          <Link
            to={`${base}/sobre`}
            className="rounded-2xl border border-line bg-surface px-4 py-3 text-center text-[0.84rem] font-medium text-accent-strong hover:border-accent"
          >
            Conhecer nossa equipe e tratamentos
          </Link>
        )}
      </div>

      <div className="flex-1" />
      <footer className="safe-bottom sticky bottom-0 border-t border-line bg-bg/92 px-5 pt-4 backdrop-blur-md">
        <a
          href={whatsappUrl(clinic, MESSAGES.recepcao(clinic))}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => track(clinic.slug, 'whatsapp', `${base}/primeira-consulta`)}
          className={`${buttonClass.whatsapp} w-full`}
        >
          <WhatsGlyph className="size-[18px]" />
          WhatsApp da Recepção
        </a>
      </footer>
    </main>
  )
}
