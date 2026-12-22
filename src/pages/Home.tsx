import {Link} from 'react-router'
import {CalendarDays} from 'lucide-react'
import {useClinic} from '../lib/clinic.tsx'
import {ClinicMark} from '../components/svg.tsx'
import {ClipboardIcon, Toothbrush, WavesIcon} from '../components/icons.tsx'
import {buttonClass, NavCard, STROKE, WhatsGlyph} from '../components/ui.tsx'
import {agendaUrl, MESSAGES, whatsappUrl} from '../lib/links.ts'
import {track} from '../lib/analytics.ts'
import {clinicLine} from '../data/clinics.ts'

export default function Home() {
  const {clinic, base} = useClinic()
  return (
    <main className="flex flex-1 flex-col">
      <section className="safe-top flex flex-col items-center px-6 pt-10 text-center">
        <div className="rise-in">
          <ClinicMark initials={clinic.iniciaisMonograma} logoUrl={clinic.logoUrl} size={46} />
        </div>
        <p className="eyebrow rise-in rise-in-1 mt-4 text-ink">Portal do Paciente</p>
        <p className="rise-in rise-in-1 mt-1 text-[0.8rem] text-muted">{clinicLine(clinic)}</p>
        <h1 className="rise-in rise-in-2 mt-9 font-serif text-[2.7rem] leading-[1.05] font-normal text-ink">{clinic.headline ?? 'Cuidado Diário'}</h1>
        <p className="rise-in rise-in-2 mt-2 text-[0.92rem] text-muted">Acompanhamento e bem-estar clínico</p>
      </section>

      <nav aria-label="Seções" className="mt-8 flex flex-col gap-3 px-5">
        <NavCard className="rise-in rise-in-2" to={`${base}/pos-op`} icon={ClipboardIcon} title="Guia Pós-Op" description="Orientações e cuidados pós-procedimento" />
        <NavCard className="rise-in rise-in-3" to={`${base}/alivio`} icon={WavesIcon} title="Alívio Somático" description="Pausas de descompressão mandibular e calma" />
        <NavCard className="rise-in rise-in-4" to={`${base}/higiene`} icon={Toothbrush} title="Higiene & Placa" description="Timer guiado e cuidados com placas e alinhadores" />
      </nav>

      <div className="flex-1" />

      <footer className="safe-bottom sticky bottom-0 mt-8 border-t border-line bg-bg/92 px-5 pt-4 backdrop-blur-md">
        <div className="grid grid-cols-2 gap-3">
          <a
            href={agendaUrl(clinic)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track(clinic.slug, 'agenda', `${base}`)}
            className={buttonClass.outline}
          >
            <CalendarDays className="size-[18px]" strokeWidth={STROKE} />
            Agendar Retorno
          </a>
          <a
            href={whatsappUrl(clinic, MESSAGES.home(clinic))}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track(clinic.slug, 'whatsapp', `${base}`)}
            className={buttonClass.primary}
          >
            <WhatsGlyph className="size-[18px]" />
            WhatsApp
          </a>
        </div>
        <div className="mt-2 flex items-center justify-center gap-3 text-[0.72rem] text-muted">
          <Link to={`${base}/primeira-consulta`} className="inline-flex min-h-9 items-center px-2 underline-offset-4 hover:text-ink hover:underline">
            Primeira Consulta
          </Link>
          <span aria-hidden="true">·</span>
          <span className="opacity-80">via OdontoGuia</span>
        </div>
      </footer>
    </main>
  )
}
