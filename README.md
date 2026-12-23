# Portal do Paciente · OdontoGuia

PWA white-label que o dentista entrega ao paciente por link (`/dr-alencar`, `/:slug`) ou QR code:
guia pós-operatório com checklists, pausas de alívio somático com o “corpo de vidro” e feixes de luz
do Fractal, timer guiado de escovação e orientações de higiene. Sem login do paciente e sem coleta
de dados pessoais. É uma versão enxuta do **Fractal (Spanda)** (`../Fractal-Apk`).

## Rodar

```powershell
npm install
```

```powershell
npm run dev
```

Abre em `http://localhost:5173` (`/` mostra o Instituto Alencar, o tema padrão Grafite & Bronze).

```powershell
npm run build
```

Faz o typecheck e gera `dist/`. `npm run preview` serve o build localmente.

### Endereços

| Rota | Tela |
| --- | --- |
| `/` ou `/:slug` | Início “Cuidado Diário” (3 cartões, Agendar Retorno + WhatsApp) |
| `/:slug/pos-op?proc=extracao&fase=24h` | Guia Pós-Op (`proc`: extracao/siso, implante, canal, gengiva · `fase`: 24h, 48-72h, 7d) |
| `/:slug/alivio` · `?play=<id>` | Catálogo do Alívio Somático · player em tela cheia |
| `/:slug/higiene` · `?aba=guias` | Timer Guiado de 2 min · Guias & Placa (+ lembrete `.ics`) |
| `/:slug/primeira-consulta` | Primeira Consulta |
| `/:slug/clinica` | Painel da clínica (uso interno): Roteiro, Envio rápido (QR da recepção, busca, prévia da mensagem) e Métricas de uso |

Clínicas de exemplo: `/instituto-alencar` (alias `/dr-alencar`), `/dra-clara-mendes` (alias `/dra-clara`,
Verde Floresta + Ouro) e `/clinica-nobre`.

## Nova clínica (white-label)

Acrescente uma entrada em [src/data/clinics.ts](src/data/clinics.ts): `slug`, `nome`, `subtitulo`,
`iniciaisMonograma` (ou `logoUrl`), `whatsapp` (só dígitos, com DDI e DDD), `linkAgenda` (vazio = o
botão pede horário pelo WhatsApp), `linkGoogleAvaliacao`, `endereco`, `orientacoesChegada` e, se quiser,
`theme` com as cores (`bg`, `surface`, `primary`, `accent`, `accentSoft`, `text`…). O tema, o manifesto
do PWA e a cor da barra do navegador acompanham a clínica.

`estilo: 'ardosia'` liga o visual completo da Odonto Coriolano: Plus Jakarta Sans, cartões em grade com
sombra macia, saudação e status "Aberto agora" (a partir de `expediente`), logo perolado com aro dourado
e uma abertura animada na primeira visita (`odontoguia.splash.<slug>`; não aparece com movimento reduzido
nem na pré-visualização do dentista).

> Os números de WhatsApp e os links de avaliação das clínicas de exemplo são fictícios.

## Áudios das práticas (TTS offline)

O player toca `/audio/<id>.mp3` quando o arquivo existe; sem ele, segue com o timer, as fases na tela
(“Inspire pelo nariz” / “Solte devagar”), o som guia em Web Audio e, se a pessoa ligar, a voz do aparelho.
A voz sintética **nunca** é gerada a cada play: os MP3 saem de um script local.

1. Copie `.env.example` para `.env` e preencha `AZURE_SPEECH_KEY` (e `AZURE_SPEECH_REGION`) **ou**
   `GEMINI_API_KEY`. Essas chaves ficam só na sua máquina.
2. Tenha o `ffmpeg` no PATH (Windows: `winget install Gyan.FFmpeg`).
3. Veja o plano sem gastar nada:

```powershell
npm run audio:generate -- --dry-run
```

4. Gere tudo (ou passe ids, como `soltar-mandibula`):

```powershell
npm run audio:generate
```

Voz padrão (temporária): `pt-BR-YaraNeural` no Azure Speech com ritmo calmo, sereno e lento
(no futuro a narração definitiva será `Achernar` via Gemini TTS: `--provider=gemini --voice=Achernar`).
Outras opções Azure: `--voice=pt-BR-FranciscaNeural`, `--voice=pt-BR-AntonioNeural`,
`--voice=pt-BR-ThalitaMultilingualNeural`.
O player também sorteia uma música de fundo calma do Fractal entre 5 faixas em `public/audio/musicas/`
(`amanhecer`, `amanhecer-2`, `subgrave-profundo`, `dissolver-se`, `samurai-zen`), sem repetir as mais
recentes e com botão discreto para ligar/desligar.
O script lê os roteiros de [src/data/practices.ts](src/data/practices.ts) e a mesma linha do tempo do
player ([src/audio/timeline.ts](src/audio/timeline.ts)): cada fala entra no início da etapa, as deixas
curtas entram nos primeiros ciclos quando não atropelam uma fala, e o MP3 tem exatamente a duração da
prática (a Pausa em Silêncio gera `pausa-silencio-2.mp3` a `-5.mp3`). Trechos já sintetizados ficam em
cache em `scripts/.cache/` (fora do git) e arquivos sem mudança são pulados (`--force` refaz).

## Métricas

**Uso do painel (sempre ligado, sem servidor).** Cada envio feito no painel (roteiro, envio rápido, QR)
entra num histórico do próprio aparelho ([envios.ts](src/lib/envios.ts), `odontoguia.envios.v1`): o modelo
ou a mensagem, o conteúdo do roteiro em códigos (`po:extracao`, `al:soltar-mandibula`, `ret:7`…), o canal
e a hora. Nunca o paciente, o telefone digitado ou o recado. Daí saem a aba Métricas (pacientes orientados,
roteiros, dias com uso, ritmo de 12 semanas, mais enviados, conquistas), o "Mais enviados" e o aviso
"Enviado há 2 min" do Envio rápido, e as sugestões "Você costuma incluir…" do Roteiro.

**Uso dos pacientes (opcional, anônimo).** Os eventos do lado do paciente (aberturas, plays, cliques em
WhatsApp…) também vão para o `localStorage`; para ver o total de todos os aparelhos:

1. Rode [001_aberturas.sql](supabase/migrations/001_aberturas.sql) no projeto Supabase (tabela
   `aberturas`: slug, evento, rota sem query string, data; a chave anon só insere).
2. Rode [002_resumo_pacientes.sql](supabase/migrations/002_resumo_pacientes.sql): a função
   `resumo_pacientes` devolve só três contagens por clínica e mês (viram o roteiro, abriram os cuidados,
   fizeram uma pausa). Quem tem a chave anon consegue ler esses totais.
3. Defina `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` no ambiente do build (Vercel).

Com isso, a aba Métricas ganha o cartão "Como os pacientes usam". "Viram o roteiro" conta uma vez cada
roteiro aberto em cada aparelho (rota virtual `/<slug>/roteiro`). O resumo mensal completo continua na view
`aberturas_por_mes` (service role ou SQL editor).

## Acesso ao painel da clínica (senha no servidor)

O painel `/:slug/clinica` pede senha, conferida pela função `api/clinic-auth.js` (na Vercel) ou pelo
servidor de desenvolvimento. **Nenhuma senha fica no código do app nem no git**: o servidor guarda só
hashes scrypt em `CLINIC_PASSWORDS` e assina as sessões com `CLINIC_AUTH_SECRET`. O aparelho guarda
apenas o token assinado, revalidado a cada abertura; trocar uma senha encerra as sessões abertas dela.
Após 8 erros seguidos, o mesmo IP espera 15 minutos.

- Em `src/data/clinics.ts`, marque `loginEquipe: true` (senha compartilhada da recepção) e/ou
  `login: true` nos profissionais que terão senha própria.
- Crie ou troque cada senha (ela é pedida sem aparecer na tela e só o hash vai para o `.env`):

```powershell
npm.cmd run clinic:password -- odonto-coriolano equipe
```

```powershell
npm.cmd run clinic:password -- odonto-coriolano ana-paula
```

- Na Vercel, copie `CLINIC_PASSWORDS` (o script imprime o valor) e `CLINIC_AUTH_SECRET` (do `.env`)
  para Settings → Environment Variables e refaça o deploy.
- Clínicas de demonstração usam `senhaDemo` (pública, exibida na tela) e não passam pelo servidor.

## Deploy (Vercel)

Importe o repositório na Vercel (framework Vite, build `npm run build`, saída `dist`).
[vercel.json](vercel.json) reescreve as rotas da SPA para `index.html`, mas não arquivos com extensão
(um `/audio/x.mp3` ausente responde 404, e o player cai no modo timer). `/assets` tem cache imutável
(nomes com hash); `/audio` e `/models` revalidam em segundo plano, então um MP3 regenerado chega aos
pacientes em até um dia. O service worker (`public/sw.js`) guarda o shell e os arquivos estáticos para
uso offline básico.

## Privacidade (LGPD)

- Nenhum nome, CPF, telefone, e-mail ou prontuário é pedido ou guardado.
- Checklists e preferências ficam no `localStorage` do aparelho (`odontoguia.*`).
- O lembrete de calendário é um `.ics` criado no próprio aparelho; nada é enviado.
- As métricas remotas, se ligadas, levam só slug, evento e rota.
- O histórico de envios do painel fica no aparelho da clínica e não guarda paciente, telefone nem recado.
- O WhatsApp do Envio rápido abre sem número; se a clínica digitar um número, ele é usado só naquele
  link e não fica salvo.
- Nenhum relato do paciente vai para LLMs; não há chat com IA.

Pós-Op e Alívio exibem: “Este conteúdo apoia o acompanhamento do seu dentista e não substitui
avaliação clínica presencial.”

## Créditos

Cabeça 3D usada no corpo de vidro: Lee Perry-Smith, Infinite-Realities, licença
[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) (crédito exibido no player).
Fontes: Cormorant Garamond e Inter (Google Fonts, SIL OFL). Ícones: lucide-react.

---

## Do Fractal para o Portal: o que foi reaproveitado, removido e criado

### Reaproveitado (portado e adaptado)

| No Portal | Origem no Fractal | Adaptação |
| --- | --- | --- |
| [src/holo/holo.ts](src/holo/holo.ts) | `src/features/praticas/holo.ts` | Corpo de vidro: cabeça escaneada (GLB), shader fresnel, mandíbula articulada, tronco procedural. Cores do rig em pérola/bronze/champanhe. |
| [src/holo/HoloCanvas.tsx](src/holo/HoloCanvas.tsx) | `src/features/praticas/HoloCanvas.tsx` | Sem as mãos; entrada suave mesmo com a sessão pausada. |
| [src/holo/stage-canvas.ts](src/holo/stage-canvas.ts) | `src/features/praticas/stage-canvas.ts` | Lê o “contrato de palco” (`--breath`, fase, etapa) do player; ~30 fps. |
| [src/holo/kit.ts](src/holo/kit.ts) | `src/features/praticas/scene-kit.tsx` | Feixes, halos, rótulos (agora sempre dentro do quadro), câmera com deslize. |
| [src/scenes/*](src/scenes) | `src/features/praticas/HoloBody.tsx`, `HoloFace.tsx`, `nadi.ts` | Cenas pedagógicas: mandíbula/masseter/têmporas/ombros, zumbido (ex-Bhramari, sem mãos), narinas alternadas (ex-Nadi Shodhana), ritmo 4/4 e sono. |
| [src/audio/engine.ts](src/audio/engine.ts) | `src/features/praticas/audio.ts`, `guide.ts` | Desbloqueio de áudio no iOS no primeiro toque, `<audio>` compartilhado, sino/taça/carrilhão sintetizados, tom guia da respiração, Wake Lock, Media Session (tela bloqueada), voz do aparelho como reserva. |
| [src/audio/timeline.ts](src/audio/timeline.ts), [usePracticeSession.ts](src/audio/usePracticeSession.ts) | `src/features/praticas/plan.ts`, `session.ts` | Linha do tempo de etapas e ciclos contínuos; o MP3 é o relógio quando existe, senão o timer. |
| [scripts/generate-audio.mjs](scripts/generate-audio.mjs) | `scripts/generate-voice.mjs` | Azure AI Speech / Gemini TTS, `.env`, recorte de silêncio, normalização RMS, ffmpeg; agora monta um MP3 por prática no tempo exato do player. |
| Práticas (mapeamento 1:1, em [practices.ts](src/data/practices.ts), campo `origemFractal`) | `src/content/practices.ts` | Body Scan → **Soltar a Mandíbula** (3 min) · Sama Vritti → **Ansiedade Pré-Consulta** (2 min) · Bhramari → **Desacelerar com Zumbido Suave** (3 min) · Yoga Nidra → **Antes de Dormir** (10 min) · Zazen → **Pausa em Silêncio** (2–5 min) · Nadi Shodhana → **Respiração Alternada Nasal** (3 min, complementar, começa de pulmões vazios, sem retenção, aviso para congestão e pós-op nasal/seio maxilar). ACT/RFT só como micro-frases dentro dos roteiros. |
| `public/models/cabeca.glb` | `public/models/tutorial/cabeca.glb` | Mesmo arquivo. |

### Removido

- Os 13 módulos / 107 aulas, trilhas de estudo e “sabedoria diária”.
- Mestre IA (chat), diário de sonhos, registros emocionais longos e qualquer envio de relato a LLM.
- Práticas contraindicadas no contexto odontológico: Simhasana, Bhastrika, Kapalabhati, kumbhakas longos, Sitali/Sitkari, Ujjayi forçado.
- Linguagem esotérica e termos em sânscrito na interface (chakras, mantras, mudras, Svara Yoga, Spanda, Purusha, Pratibimba, Trika, Pranayama).
- Login obrigatório, perfis de voz por usuário, Capacitor e publicação em lojas.
- Mãos do corpo de vidro e o modelo de “visuais da cabeça” por prática.

### Criado

- Multi-clínica e tema por clínica: [clinics.ts](src/data/clinics.ts), [clinic.tsx](src/lib/clinic.tsx) (cores, manifesto e `theme-color` por slug).
- Conteúdo: [postOp.ts](src/data/postOp.ts) (4 procedimentos × 3 fases + sinais de atenção), [hygiene.ts](src/data/hygiene.ts) (quadrantes, guias, lembretes), [messages.ts](src/data/messages.ts) (Envio Rápido com links diretos).
- Telas: [Home](src/pages/Home.tsx), [PostOp](src/pages/PostOp.tsx), [Relief](src/pages/Relief.tsx) + [Player](src/pages/Player.tsx), [Hygiene](src/pages/Hygiene.tsx), [FirstVisit](src/pages/FirstVisit.tsx), [ClinicPanel](src/pages/ClinicPanel.tsx).
- SVGs próprios em [svg.tsx](src/components/svg.tsx): monograma geométrico em bronze, arcada em 4 quadrantes (toque para pular), ondas fractais concêntricas que respiram, anel do timer.
- [analytics.ts](src/lib/analytics.ts) (localStorage + Supabase opcional), [ics.ts](src/lib/ics.ts) (lembretes de calendário), [storage.ts](src/lib/storage.ts) (checklists locais), [links.ts](src/lib/links.ts) (WhatsApp/agenda com mensagem pronta).
- PWA: [manifest](public/manifest.webmanifest), [sw.js](public/sw.js), ícones gerados por [build-icons.mjs](scripts/build-icons.mjs); [vercel.json](vercel.json); migração Supabase.
