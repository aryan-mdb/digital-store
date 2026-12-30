import api from './api'

const data = (promise) => promise.then((r) => r.data.data)

/** Thin helper over the shared axios client: every call resolves to the `data` part of the API envelope. */
export const studyApi = {
  get: (url, params) => data(api.get(url, { params })),
  post: (url, body) => data(api.post(url, body)),
  put: (url, body) => data(api.put(url, body)),
  patch: (url, body) => data(api.patch(url, body)),
  del: (url) => data(api.delete(url)),
  /** Protected files need the auth header, so they are fetched rather than linked. */
  blob: async (url, params) => {
    try {
      return (await api.get(url, { params, responseType: 'blob' })).data
    } catch (error) {
      if (error.response?.data instanceof Blob) {
        error.response.data = await error.response.data.text().then(JSON.parse).catch(() => null)
      }
      throw error
    }
  },
}

/** A lesson made in the admin panel, as a PDF in the reader's language. */
export const lessonPdf = (slug, lang) => `${api.defaults.baseURL}/lessons/${slug}/pdf?lang=${lang}`

export function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function toForm(values) {
  const form = new FormData()
  Object.entries(values).forEach(([key, value]) => {
    if (value === undefined || value === null) return
    if (Array.isArray(value)) value.forEach((v) => form.append(`${key}[]`, v))
    else form.append(key, typeof value === 'boolean' ? (value ? '1' : '0') : value)
  })
  return form
}
