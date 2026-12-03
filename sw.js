// Basic service worker — app shell cache karta hai taake app install ho sakay
// aur dobara khulne par tez load ho. Firestore/API requests cache NAHI hotay.
const CACHE = 'chatcall-v2'
const APP_SHELL = ['./', './index.html', './manifest.json', './icons/icon-192.png', './icons/icon-512.png']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

// Notification par tap — notification band karo, khuli hui app window ko
// focus karo, warna app ko root ('./') par khol do.
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const targetUrl = new URL('./', self.registration.scope).href
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((windowClients) => {
        for (const client of windowClients) {
          if (client.url.startsWith(self.registration.scope) && 'focus' in client) {
            return client.focus()
          }
        }
        if (self.clients.openWindow) return self.clients.openWindow(targetUrl)
        return undefined
      })
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  // Sirf apni origin ki requests handle karo — Firebase/Google APIs network se hi jayengi
  if (url.origin !== self.location.origin) return
  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone()
            caches.open(CACHE).then((cache) => cache.put(request, copy))
          }
          return res
        })
        .catch(() => cached)
      // Navigation ke liye cache pehle, baqi ke liye network pehle wala result bhi chalega
      return cached && request.mode !== 'navigate' ? network.then((r) => r || cached) : network.then((r) => r || cached)
    })
  )
})
