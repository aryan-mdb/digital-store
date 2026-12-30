/* Shows notifications while the site is closed. It keeps no copies of pages, so the site is always up to date. */
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

const pages = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true })

self.addEventListener('push', (event) => {
  let note = {}
  try { note = event.data.json() } catch { /* shown with the default title */ }
  event.waitUntil((async () => {
    const open = await pages()
    open.forEach((page) => page.postMessage({ type: 'studyhub:push' }))
    // Someone looking at the site sees the message there instead.
    if (open.some((page) => page.focused && page.visibilityState === 'visible') && note.tag !== 'test') return
    await self.registration.showNotification(note.title || 'StudyHub', {
      body: note.body || '', tag: note.tag || undefined, renotify: !!note.tag, icon: '/icon-192.png', badge: '/badge-96.png', data: { link: note.link || '/' },
    })
  })())
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = new URL(event.notification.data?.link || '/', self.location.origin)
  if (target.origin !== self.location.origin) return
  event.waitUntil((async () => {
    const [page] = await pages()
    if (!page) return self.clients.openWindow(target.href)
    await page.focus()
    page.postMessage({ type: 'studyhub:open', link: target.pathname + target.search })
  })())
})
