const cacheName = 'taska-__VERSION__'
const assets = __ASSETS__
self.addEventListener('install', (event) =>
  event.waitUntil(caches.open(cacheName).then((c) => c.addAll(assets))),
)
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys())
        if (name.startsWith('taska-') && name !== cacheName) await caches.delete(name)
      await clients.claim()
    })(),
  ),
)
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || !assets.includes(url.pathname))
    return
  event.respondWith(
    caches
      .open(cacheName)
      .then(
        async (c) =>
          (await c.match(url.pathname)) ||
          fetch(event.request),
      ),
  )
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    clients.matchAll({ type: 'window' }).then((list) => {
      if (!list.length) return clients.openWindow('/#planner')
      list[0].postMessage('planner')
      return list[0].focus()
    }),
  )
})
