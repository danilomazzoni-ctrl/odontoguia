# CLAUDE.md · OdontoGuia (Portal do Paciente)

Guia rápido para manter sintonia neste repositório. O **OdontoGuia** é um PWA white-label (React 19 + Vite + TypeScript + Tailwind v4 + Three.js, deploy estático + serverless na Vercel) derivado do **Fractal (Spanda)**, adaptado para clínicas odontológicas.

## 1. Visão do produto e modelo comercial
- **Multi-clínica (1 app, várias clínicas):**
  - A raiz `/` (`instituto-alencar`, alias `/matriz`) é a **Matriz / vitrine completa** para demonstrações comerciais.
  - Cada clínica cliente tem sua própria rota (`/:slug` e aliases), tema (CSS vars), marca/logo, fonte, WhatsApp, endereço, horários, áreas habilitadas (`posOp`, `alivio`, `higiene`, `primeiraConsulta` + subconjuntos de procedimentos, práticas e guias) e acesso próprio ao painel.
  - **Primeira clínica real:** **Odonto Coriolano** (`/odonto-coriolano`, alias `/coriolano`), WhatsApp `5511916919400`, endereço `R. Coriolano, 287 - Vila Romana, São Paulo`, horários `Seg à Sex · 9:00 - 19:00*` e `Sáb · 10:00 - 14:00`, 3 dentistas (Dra. Ana Paula CRO `63119`, Dra. Maria Amália CRO `53929`, Dra. Juliana CRO `77754`), 8 tratamentos e 7 fotos reais em `public/clinics/odonto-coriolano/`.

## 2. Sistema "Dupla Face" (Dentista ↔ Paciente)
- **Privacidade / LGPD by design:** zero cadastro/login de paciente, zero nome/CPF/telefone/receita médica em servidor ou analytics, e sem chat/IA. Checklists, roteiro salvo do paciente e presets editáveis do dentista ficam no `localStorage` (`odontoguia.*`).
- **Lado do Dentista (`/:slug/clinica`):**
  - Acesso apenas por link direto (sem link na Home do paciente), protegido por login individual (profissional ou `Equipe de atendimento`).
  - **Autenticação no servidor:** conferida por `api/clinic-auth.js` e `server/`, usando hashes em `CLINIC_PASSWORDS` e assinatura em `CLINIC_AUTH_SECRET` (variáveis no `.env` local e na Vercel). Gere/atualize senhas com:
    ```powershell
    npm.cmd run clinic:password -- <slug> <equipe|id-do-profissional>
    ```
  - **Montador de Roteiro:** presets editáveis, Pós-Op (procedimento + fase), práticas de Alívio Somático, Higiene (Timer 2 min, guia dedicado "Como usar o fio dental", Escovação, Placa, Alinhadores, Prótese), Primeira Consulta, data/hora de retorno (`+7/+15/+30 dias`), assinatura (`dr`), título e recado curto. Gera link stateless (`src/lib/plan.ts`), mensagem pronta para WhatsApp (botão verde `#1FA855`, sem número) e modo `?preview=1` (não sobrescreve o `localStorage`).
  - Também conta com histórico/apoio de envios (`src/lib/envios.ts`), QR Code (`src/components/QrCode.tsx` via `uqr`) e métricas anônimas (`src/lib/analytics.ts`, `supabase/migrations/`).
- **Lado do Paciente (`/:slug` e sub-rotas):**
  - **Via link personalizado:** salva o roteiro em `odontoguia.plano.<slug>` para continuar visível ao abrir pelo ícone PWA instalado; mostra recado da clínica, retorno com `.ics` de 1 toque (`src/lib/ics.ts`), cards recomendados + progresso do checklist, e o bloco "Explorar todo o portal".
  - **Via QR Code / sem link:** exibe a Home limpa com logo animado (`ClinicHeroBrand`), módulos habilitados, e os cards de **Primeira Consulta** e **Equipe & Serviços** no final.
  - **Página `/:slug/sobre` (`src/pages/ClinicAbout.tsx`):** condensada em 3 abas sem rolagem longa — carrossel deslizante da Equipe (foto, CRO, destaques, currículo expansível e WhatsApp direto), grade de Tratamentos com detalhe animado, e galeria de fotos + endereço/horários/Google Maps.

## 3. Áudios, músicas e player 3D
- **Voz offline (nunca gerada em runtime):** `scripts/generate-audio.mjs` lê `src/data/practices.ts` e `src/audio/timeline.ts` e gera os MP3 em `public/audio/`.
  - Provedor padrão configurado localmente: Azure (`AZURE_SPEECH_KEY` / `AZURE_SPEECH_REGION`, voz temporária `pt-BR-YaraNeural`). Voz definitiva planejada: Gemini TTS (`--provider=gemini --voice=Achernar`).
  - Requer `ffmpeg` no PATH (ou `FFMPEG_PATH`). Cache em `scripts/.cache/tts/` (fora do git).
  - Comando: `npm.cmd run audio:generate` (ou `-- --dry-run` para prévia).
- **Músicas ambientes:** arquivos em `public/audio/musicas/`, integrados por `src/audio/music.ts`, `src/audio/engine.ts` e `src/pages/Player.tsx`.
- **Corpo de vidro 3D:** `src/holo/*`, `src/scenes/*` e `public/models/cabeca.glb` (Lee Perry-Smith, CC BY 3.0).

## 4. PWA, navegador e detecção de SO
- `src/lib/device.ts` + `src/components/PwaChrome.tsx`: detecta `standalone`, `ios-safari`, `ios-other`, `android-inapp`, `android` e `desktop`.
- Prompt de instalação na 1ª visita adaptado ao SO (nativo via `beforeinstallprompt` no Android/Chrome; passo a passo *Compartilhar → Adicionar à Tela de Início* no Safari iOS; orientação para abrir no navegador em WebViews).
- Botão de **Tela Cheia** somente onde funciona fora de `standalone` (oculto no iOS e quando já instalado).
- Splash de primeira abertura (`src/components/FirstOpenSplash.tsx`), manifesto/título dinâmicos (`src/lib/clinic.tsx`) e service worker (`public/sw.js`).

## 5. Mapa rápido dos arquivos
- `src/data/clinics.ts` — cadastro das clínicas, temas, áreas, equipe, tratamentos, fotos e helpers.
- `src/lib/plan.ts` — modelo `CarePlan`, codec de URL, persistência local, presets e mensagem WhatsApp.
- `src/lib/ics.ts` — gerador de `.ics` (use sempre `parseLocalDate`, nunca `new Date('YYYY-MM-DD')`).
- `src/lib/hours.ts` — helpers de horário de funcionamento.
- `src/lib/envios.ts` — registro/apoio de envios no painel.
- `src/lib/analytics.ts` — métricas anônimas (localStorage + Supabase opcional em `supabase/migrations/`).
- `src/lib/device.ts` & `src/components/PwaChrome.tsx` — SO, instalação PWA e fullscreen.
- `src/components/svg.tsx` & `src/components/ClinicBrand.tsx` — logos (incluindo Odonto Coriolano animada), versão compacta do painel e gate de login.
- `src/components/QrCode.tsx` — geração de QR Code em SVG/componente (`uqr`).
- `api/clinic-auth.js` & `server/` — verificação de senha do painel no servidor.
- `scripts/generate-audio.mjs`, `scripts/clinic-password.mjs`, `scripts/build-icons.mjs`.
- `src/pages/` — `Home.tsx`, `ClinicPanel.tsx`, `ClinicAbout.tsx`, `PostOp.tsx`, `Relief.tsx`, `Player.tsx`, `Hygiene.tsx`, `FirstVisit.tsx`.

## 6. Convenções e deploy
- **Build e checagem no Windows PowerShell:** use `npm.cmd run build` (`tsc --noEmit && vite build`), pois `npm.ps1` pode ser bloqueado pela Execution Policy.
- **Datas:** sempre usar `parseLocalDate('YYYY-MM-DD')` de `src/lib/ics.ts` para evitar deslocamento de fuso UTC-3.
- **Segredos:** nunca commitar `.env` nem chaves/senhas em texto puro no front-end.
- **Repositório / Deploy:** GitHub `danilomazzoni-ctrl/odontoguia` (branch `master`) conectado à Vercel; `vercel.json` já define rewrites SPA e cache para `/assets`, `/audio`, `/models` e `/clinics`.
- **Estilo:** manter UI editorial limpa, mobile-first (`max-w-[440px]`), funcional e acessível.
