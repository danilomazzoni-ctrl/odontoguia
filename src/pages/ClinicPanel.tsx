import {useMemo, useState} from 'react'
import {Check, Copy, RotateCcw} from 'lucide-react'
import {useClinic} from '../lib/clinic.tsx'
import {clearLocalStats, localMonthStats, remoteAnalytics, track} from '../lib/analytics.ts'
import {messageText, quickMessages, type QuickMessage} from '../data/messages.ts'
import {Header, STROKE, WhatsGlyph} from '../components/ui.tsx'

const ROUTE_NAMES: Record<string, string> = {
  '/': 'Início',
  '/pos-op': 'Guia Pós-Op',
  '/alivio': 'Alívio Somático',
  '/higiene': 'Higiene & Placa',
  '/primeira-consulta': 'Primeira Consulta',
  '/clinica': 'Painel da clínica',
}

/**
 * Cartão interno de envio rápido, para dentista ou secretária: copia a mensagem pronta
 * (com o link direto) ou abre o WhatsApp com ela preenchida. O WhatsApp abre sem número:
 * a pessoa escolhe o contato do paciente no próprio aplicativo (nada de telefone aqui).
 */
export default function ClinicPanel() {
  const {clinic, base} = useClinic()
  const origin = typeof location !== 'undefined' ? location.origin : 'https://odontoguia.app'
  const [copied, setCopied] = useState<string>('')
  const [version, setVersion] = useState(0)
  const stats = useMemo(() => localMonthStats(clinic.slug), [clinic.slug, version])

  const copy = async (m: QuickMessage) => {
    const text = messageText(m, clinic, origin)
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.setAttribute('readonly', '')
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
    }
    setCopied(m.id)
    track(clinic.slug, 'copiar', `/${clinic.slug}/clinica`)
    setTimeout(() => setCopied(c => (c === m.id ? '' : c)), 1800)
  }

  const whats = (m: QuickMessage) => `https://wa.me/?text=${encodeURIComponent(messageText(m, clinic, origin))}`
  const month = new Date().toLocaleDateString('pt-BR', {month: 'long'})

  return (
    <main className="flex flex-1 flex-col">
      <Header title="Painel da clínica" serif={false} back={base || '/'} />
      <section className="px-6 pt-1 text-center">
        <h2 className="font-serif text-[2.4rem] leading-tight text-ink">Envio Rápido</h2>
        <p className="mt-1 text-[0.84rem] text-muted">Escolha a orientação para enviar no WhatsApp</p>
      </section>

      <ul className="mt-6 flex flex-col gap-2.5 px-5">
        {quickMessages.map(m => (
          <li key={m.id} className="flex min-h-16 items-center gap-3 rounded-2xl border border-line bg-surface py-2.5 pr-2.5 pl-4">
            <span className="min-w-0 flex-1 text-[0.92rem] font-medium leading-snug text-ink">{m.rotulo}</span>
            <button
              onClick={() => copy(m)}
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3 text-[0.78rem] font-medium transition-colors ${copied === m.id ? 'border-accent bg-accent text-white' : 'border-accent/60 text-accent-strong hover:border-accent'}`}
              aria-label={`Copiar mensagem: ${m.rotulo}`}
            >
              {copied === m.id ? <Check className="size-3.5" strokeWidth={2} /> : <Copy className="size-3.5" strokeWidth={STROKE} />}
              {copied === m.id ? 'Copiado!' : 'Copiar'}
            </button>
            <a
              href={whats(m)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => track(clinic.slug, 'whatsapp', `/${clinic.slug}/clinica`)}
              className="grid size-11 shrink-0 place-items-center rounded-lg bg-primary text-on-primary"
              aria-label={`Abrir WhatsApp com: ${m.rotulo}`}
            >
              <WhatsGlyph className="size-[18px]" />
            </a>
          </li>
        ))}
      </ul>

      <section className="mx-5 mt-5 mb-8 rounded-2xl border border-line bg-surface p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[0.9rem] font-semibold text-ink">Métricas locais <span className="font-normal text-muted">(demo · {month})</span></h2>
          <button onClick={() => { clearLocalStats(); setVersion(v => v + 1) }} className="grid size-9 place-items-center rounded-full text-muted hover:bg-accent-soft/60" aria-label="Zerar métricas locais">
            <RotateCcw className="size-4" strokeWidth={STROKE} />
          </button>
        </div>
        <p className="mt-1 text-[0.78rem] text-muted">
          {stats.opens} aberturas neste aparelho{stats.routes[0] ? ` · ${ROUTE_NAMES[stats.routes[0].rota] ?? stats.routes[0].rota} em destaque` : ''}
        </p>
        {stats.routes.length > 0 && (
          <ul className="mt-3 space-y-1.5">
            {stats.routes.map(r => (
              <li key={r.rota} className="flex items-center gap-3 text-[0.8rem]">
                <span className="w-32 shrink-0 truncate text-ink">{ROUTE_NAMES[r.rota] ?? r.rota}</span>
                <span className="h-1 flex-1 overflow-hidden rounded-full bg-accent-soft">
                  <span className="block h-full rounded-full bg-accent" style={{width: `${(r.total / stats.routes[0].total) * 100}%`}} />
                </span>
                <span className="w-7 text-right text-muted tabular">{r.total}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-[0.7rem] leading-relaxed text-muted">
          Só contamos slug, evento e rota. Nenhum dado do paciente é coletado.
          {remoteAnalytics ? ' Envio ao Supabase ativo.' : ' Pronto para Supabase (defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY).'}
        </p>
      </section>
    </main>
  )
}
