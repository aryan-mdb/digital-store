import { studyApi } from '../services/studyService'

const WANTED = 'studyhub_push' // '1': on. 'wait': allowed, but the browser has not finished connecting

export const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
export const isInstalled = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true

/** 'on', 'off', 'blocked' (in the browser's settings), 'install' (iPhone needs the home screen app first) or 'none'. */
export function pushState() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return isApple() && !isInstalled() ? 'install' : 'none'
  if (Notification.permission === 'denied') return 'blocked'
  return Notification.permission === 'granted' && localStorage.getItem(WANTED) === '1' ? 'on' : 'off'
}

export const startWorker = () => ('serviceWorker' in navigator ? navigator.serviceWorker.register('/sw.js').catch(() => null) : Promise.resolve(null))

const bytes = (key) => Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(key.length / 4) * 4, '=')), (c) => c.charCodeAt(0))
const same = (a, b) => a && a.byteLength === b.byteLength && new Uint8Array(a).every((x, i) => x === b[i])

async function register() {
  await startWorker()
  const worker = await navigator.serviceWorker.ready
  const key = bytes((await studyApi.get('/push/key')).key)
  let device = await worker.pushManager.getSubscription()
  if (device && !same(device.options.applicationServerKey, key)) {
    await device.unsubscribe()
    device = null
  }
  // The first connection to the browser's notification service can take half a minute, or fail once.
  for (let left = 3; !device; left--) {
    try {
      device = await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
    } catch (e) {
      if (left <= 1 || e.name === 'NotAllowedError') throw e
      await new Promise((done) => setTimeout(done, 2000))
    }
  }
  const { endpoint, keys } = device.toJSON()
  await studyApi.post('/push/subscribe', { endpoint, keys })
  localStorage.setItem(WANTED, '1')
  return worker
}

/** The browser's question. It can also be answered from the bell or lock next to the address, which some browsers do not report back. */
function askBrowser() {
  let stop = () => {}
  const elsewhere = new Promise((done) => { stop = onPermissionChange(() => Notification.permission !== 'default' && done(Notification.permission)) })
  return Promise.race([Notification.requestPermission(), elsewhere]).finally(stop)
}

/** Must be called from a click: browsers ignore the question otherwise. */
export async function turnOnPush(hello, onAllowed) {
  if ((await askBrowser()) !== 'granted') return pushState()
  onAllowed?.()
  localStorage.setItem(WANTED, 'wait')
  const worker = await register()
  await worker.showNotification('AB Study Hub', { body: hello, icon: '/icon-192.png', badge: '/badge-96.png', tag: 'hello', data: { link: '/updates' } })
  return 'on'
}

export async function turnOffPush() {
  localStorage.removeItem(WANTED)
  const device = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()
  if (device) {
    await studyApi.post('/push/unsubscribe', { endpoint: device.endpoint }).catch(() => {})
    await device.unsubscribe()
  }
  return pushState()
}

/** Ties this device to whoever is signed in now, so a shared phone never shows the last person's messages. */
export const syncPush = () => ('Notification' in window && 'PushManager' in window && Notification.permission === 'granted' && localStorage.getItem(WANTED) ? register().catch(() => {}) : Promise.resolve())

const LATER = 'studyhub_push_later'
export const askLater = () => localStorage.setItem(LATER, String(Date.now()))

/** Whether to bring notifications up now. Not again for two days after "Later", and never once they were allowed: then they are off by choice. */
export const shouldAsk = () => pushState() !== 'on' && !('Notification' in window && Notification.permission === 'granted') && Date.now() - Number(localStorage.getItem(LATER) ?? 0) > 2 * 86400000

/** Calls back when the person changes the permission in the browser's settings. Returns a function that stops it. */
export function onPermissionChange(change) {
  let status
  let stopped = false
  navigator.permissions?.query({ name: 'notifications' }).then((s) => { if (!stopped) { status = s; s.addEventListener('change', change) } }, () => {})
  return () => { stopped = true; status?.removeEventListener('change', change) }
}
