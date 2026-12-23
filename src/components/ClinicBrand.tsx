import {useState, type FormEvent} from 'react'
import {Eye, EyeOff, Lock} from 'lucide-react'
import {clinicCroLine, clinicLine, findClinicMember, type Clinic} from '../data/clinics.ts'
import {ClinicMark, HeroMark} from './svg.tsx'
import {buttonClass, STROKE} from './ui.tsx'

import {loginClinic, membersWithLogin, TEAM_PROFILE, type ClinicSession} from '../lib/clinicAuth.ts'

export type {ClinicSession}

/**
 * Herói da marca na Home do paciente: logo animado, nome na tipografia da clínica
 * e linha de dentista(s) / CRO.
 */
export function ClinicHeroBrand({clinic, memberId}: {clinic: Clinic; memberId?: string}) {
  const isRounded = clinic.brandFont === 'rounded'
  const croText = clinicCroLine(clinic, memberId)

  return (
    <>
      <div className="rise-in relative">
        {clinic.marca === 'monograma' && !clinic.logoUrl
          ? <div className="grid size-[104px] place-items-center"><ClinicMark initials={clinic.iniciaisMonograma} marca="monograma" size={50} /></div>
          : <HeroMark size={114} logoUrl={clinic.logoUrl} marca={clinic.marca} />}
      </div>

      {isRounded ? (
        <p className="rise-in rise-in-1 relative -mt-1 font-brand text-[1.45rem] font-medium tracking-[-0.01em] text-primary">
          {clinic.nome}
        </p>
      ) : (
        <p className="eyebrow rise-in rise-in-1 relative -mt-1 text-ink">Portal do Paciente</p>
      )}

      <p className="rise-in rise-in-1 relative mt-0.5 text-[0.8rem] text-muted">
        {isRounded ? `Portal do Paciente · ${clinic.subtitulo}` : clinicLine(clinic)}
      </p>

      {croText && (
        <p className="rise-in rise-in-1 relative mt-1 max-w-[360px] text-[0.68rem] leading-snug text-muted/85">
          {croText}
        </p>
      )}
    </>
  )
}

/**
 * Versão enxuta da marca para o painel do dentista e tela de senha:
 * menor, estática (sem animação) e mostrando apenas quem está logado
 * (evita truncar a lista com todas as profissionais).
 */
export function ClinicCompactBrand({clinic, session}: {clinic: Clinic; session?: ClinicSession | null}) {
  const isRounded = clinic.brandFont === 'rounded'
  const loggedMember = session?.role === 'member' ? findClinicMember(clinic, session.memberId) : undefined

  let subtitle: string
  if (loggedMember) {
    subtitle = `${loggedMember.nome} · CRO ${loggedMember.cro}`
  } else if (session?.role === 'team' && clinic.equipe?.length) {
    subtitle = 'Equipe de atendimento'
  } else if (clinic.equipe?.length) {
    subtitle = clinic.subtitulo
  } else {
    subtitle = clinic.croResumo || clinic.subtitulo
  }

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-3.5 py-2.5">
      <ClinicMark
        initials={clinic.iniciaisMonograma}
        logoUrl={clinic.logoUrl}
        marca={clinic.marca}
        size={34}
      />
      <div className="min-w-0 flex-1">
        <p className={`truncate text-[0.94rem] leading-tight text-primary ${isRounded ? 'font-brand font-semibold' : 'font-semibold text-ink'}`}>
          {clinic.nome}
        </p>
        <p className="mt-0.5 truncate text-[0.72rem] text-muted">
          {subtitle}
        </p>
      </div>
    </div>
  )
}

/** Tela de login da área da clínica (/:slug/clinica), com seleção opcional de profissional. */
export function ClinicAuthGate({clinic, onUnlock, notice}: {clinic: Clinic; onUnlock: (session: ClinicSession) => void; notice?: string}) {
  const members = membersWithLogin(clinic)
  const hasIndividualLogins = members.length > 0 && !(clinic.isDemo && clinic.senhaDemo)

  const [selected, setSelected] = useState<string>(hasIndividualLogins ? members[0].id : TEAM_PROFILE)
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [remember, setRemember] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    const result = await loginClinic(clinic, hasIndividualLogins ? selected : TEAM_PROFILE, password, remember)
    setBusy(false)
    if (result.ok) {
      setPassword('')
      onUnlock(result.session)
      return
    }
    setError(result.erro)
  }

  return (
    <section className="flex flex-1 flex-col justify-center px-6 py-10">
      <div className="mb-5">
        <ClinicCompactBrand clinic={clinic} />
      </div>

      {notice && (
        <p className="mb-3 rounded-xl border border-alert-line bg-alert-bg px-3.5 py-2.5 text-[0.8rem] text-alert-ink" role="status">
          {notice}
        </p>
      )}

      <form onSubmit={handleSubmit} className="rounded-2xl border border-line bg-surface p-5">
        <div className="flex items-center gap-2 text-primary">
          <Lock className="size-4" strokeWidth={STROKE} />
          <h2 className="text-[0.98rem] font-semibold text-ink">Acesso restrito da equipe</h2>
        </div>
        <p className="mt-1 text-[0.8rem] text-muted">
          {hasIndividualLogins
            ? 'Selecione quem está acessando e digite sua senha.'
            : 'Digite a senha da clínica para montar roteiros e compartilhar links com os pacientes.'}
        </p>

        {hasIndividualLogins && (
          <label className="mt-4 block">
            <span className="mb-1.5 block text-[0.74rem] font-medium text-muted">Profissional</span>
            <select
              value={selected}
              onChange={e => {
                setSelected(e.target.value)
                if (error) setError('')
              }}
              aria-label="Selecionar profissional"
              className="min-h-12 w-full rounded-xl border border-line bg-bg px-3.5 text-[0.9rem] text-ink outline-none focus:border-accent"
            >
              {members.map(m => (
                <option key={m.id} value={m.id}>
                  {m.nomeCurto} · CRO {m.cro}
                </option>
              ))}
              {clinic.loginEquipe && <option value={TEAM_PROFILE}>Equipe de atendimento</option>}
            </select>
          </label>
        )}

        <div className={`relative ${hasIndividualLogins ? 'mt-3' : 'mt-4'}`}>
          <input
            type={show ? 'text' : 'password'}
            value={password}
            onChange={e => {
              setPassword(e.target.value)
              if (error) setError('')
            }}
            autoComplete="current-password"
            placeholder="Senha"
            aria-label="Senha"
            className="min-h-12 w-full rounded-xl border border-line bg-bg pr-11 pl-3.5 text-[0.92rem] text-ink outline-none focus:border-accent"
          />
          <button
            type="button"
            onClick={() => setShow(s => !s)}
            className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted hover:text-ink"
            aria-label={show ? 'Ocultar senha' : 'Mostrar senha'}
          >
            {show ? <EyeOff className="size-4" strokeWidth={STROKE} /> : <Eye className="size-4" strokeWidth={STROKE} />}
          </button>
        </div>

        <label className="mt-3 flex cursor-pointer items-center gap-2 text-[0.8rem] text-muted">
          <input
            type="checkbox"
            checked={remember}
            onChange={e => setRemember(e.target.checked)}
            className="size-4 rounded border-line accent-primary"
          />
          Manter conectado neste aparelho
        </label>

        {error && (
          <p className="mt-3 rounded-lg bg-alert-bg px-3 py-2 text-[0.8rem] text-alert-ink" role="alert">
            {error}
          </p>
        )}

        <button type="submit" disabled={!password || busy} className={`${buttonClass.primary} mt-4 w-full`}>
          {busy ? 'Conferindo…' : 'Entrar no painel'}
        </button>

        {clinic.isDemo && clinic.senhaDemo && (
          <p className="mt-3 text-center text-[0.72rem] text-muted">
            Ambiente de demonstração · senha: <span className="font-mono text-ink">{clinic.senhaDemo}</span>
          </p>
        )}
      </form>
    </section>
  )
}
