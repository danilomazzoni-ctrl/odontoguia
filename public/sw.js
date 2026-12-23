/*
 * Service worker básico do Portal do Paciente.
 * - Navegação: rede primeiro, com a casca em cache para abrir sem internet.
 * - Assets com hash: cache primeiro (são imutáveis).
 * - Áudios e modelo 3D: cache com atualização em segundo plano (podem ser regenerados).
 * Nada de dados do paciente passa por aqui.
 */
const VERSION = 'portal-v2'
const SHELL = ['/', '/manifest.webmanifest', '/icons/favicon.svg']

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', event => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== location.origin) return
  // Áudio com Range (iOS): deixa a rede responder direto.
  if (req.headers.has('range')) return

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(res => {
        const copy = res.clone()
        caches.open(VERSION).then(c => c.put('/', copy))
        return res
      }).catch(() => caches.match('/')),
    )
    return
  }

  const save = res => {
    if (res.ok && res.type === 'basic') {
      const copy = res.clone()
      caches.open(VERSION).then(c => c.put(req, copy))
    }
    return res
  }

  // Arquivos com hash no nome nunca mudam: cache primeiro.
  if (/^\/(assets|icons)\//.test(url.pathname)) {
    event.respondWith(caches.match(req).then(hit => hit || fetch(req).then(save)))
    return
  }

  // Áudios, modelo 3D e fotos da clínica têm nome fixo e podem ser atualizados: usa o cache e atualiza por trás.
  if (/^\/(audio|models|clinics)\//.test(url.pathname)) {
    event.respondWith(
      caches.match(req).then(hit => {
        const fresh = fetch(req).then(save)
        if (hit) {
          event.waitUntil(fresh.catch(() => undefined))
          return hit
        }
        return fresh
      }),
    )
  }
})
