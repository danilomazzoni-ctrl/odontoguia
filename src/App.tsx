import {lazy, Suspense, useEffect} from 'react'
import {BrowserRouter, Link, Outlet, Route, Routes, useLocation, useParams} from 'react-router'
import {DEFAULT_CLINIC_SLUG, DEFAULT_THEME, clinics, findClinic} from './data/clinics.ts'
import {applyTheme, ClinicProvider} from './lib/clinic.tsx'
import Home from './pages/Home.tsx'

const PostOp = lazy(() => import('./pages/PostOp.tsx'))
const Relief = lazy(() => import('./pages/Relief.tsx'))
const Hygiene = lazy(() => import('./pages/Hygiene.tsx'))
const FirstVisit = lazy(() => import('./pages/FirstVisit.tsx'))
const ClinicPanel = lazy(() => import('./pages/ClinicPanel.tsx'))
const ClinicAbout = lazy(() => import('./pages/ClinicAbout.tsx'))

/** Resolve a clínica pelo slug (ou a padrão em /) e aplica o tema dela. */
function ClinicLayout() {
  const {slug} = useParams()
  const clinic = findClinic(slug ?? DEFAULT_CLINIC_SLUG)
  if (!clinic) return <NotFound slug={slug} />
  return (
    <ClinicProvider clinic={clinic}>
      <div className="app-shell">
        <Suspense fallback={<div className="flex-1" />}>
          <Outlet />
        </Suspense>
      </div>
    </ClinicProvider>
  )
}

function ScrollToTop() {
  const {pathname} = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return null
}

function NotFound({slug}: {slug?: string}) {
  useEffect(() => { applyTheme(DEFAULT_THEME) }, [])
  return (
    <main className="app-shell items-center justify-center px-8 text-center">
      <p className="eyebrow text-muted">Portal do Paciente</p>
      <h1 className="mt-4 font-serif text-[2.2rem] leading-tight text-ink">Endereço não encontrado</h1>
      <p className="mt-2 text-[0.9rem] text-muted">
        {slug ? <>Não há uma clínica em <span className="text-ink">/{slug}</span>. </> : null}
        Confira o link recebido da sua clínica.
      </p>
      <div className="mt-6 flex flex-col gap-2 text-[0.86rem]">
        {Object.values(clinics).map(c => (
          <Link key={c.slug} to={`/${c.slug}`} className="text-accent-strong underline-offset-4 hover:underline">/{c.slug}</Link>
        ))}
      </div>
    </main>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        <Route element={<ClinicLayout />}>
          <Route index element={<Home />} />
        </Route>
        <Route path=":slug" element={<ClinicLayout />}>
          <Route index element={<Home />} />
          <Route path="pos-op" element={<PostOp />} />
          <Route path="alivio" element={<Relief />} />
          <Route path="higiene" element={<Hygiene />} />
          <Route path="primeira-consulta" element={<FirstVisit />} />
          <Route path="sobre" element={<ClinicAbout />} />
          <Route path="clinica" element={<ClinicPanel />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  )
}
