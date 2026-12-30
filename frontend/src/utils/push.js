import { studyApi } from '../services/studyService'

const WANTED = 'studyhub_push' // this phone or computer has notifications switched on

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
  device ??= await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
  const { endpoint, keys } = device.toJSON()
  await studyApi.post('/push/subscribe', { endpoint, keys })
}

/** Must be called from a click: browsers ignore the question otherwise. */
export async function turnOnPush() {
  if ((await Notification.requestPermission()) !== 'granted') return pushState()
  await register()
  localStorage.setItem(WANTED, '1')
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
export const syncPush = () => (pushState() === 'on' ? register().catch(() => {}) : Promise.resolve())
