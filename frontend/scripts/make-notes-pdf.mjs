/**
 * Prints the Learn courses to PDF with Chrome, which shapes Hindi and Punjabi
 * correctly. Run it after changing anything in src/data/learn:
 *
 *   npx vite build && npx vite preview --port 4173
 *   node scripts/make-notes-pdf.mjs [http://127.0.0.1:4173]
 *
 * Writes public/notes/<course>-<lang>.pdf for the Learn pages, and all-language
 * copies in backend/resources/notes that StudyHubSeeder gives to the products.
 */
import { execFile } from 'node:child_process'
import { existsSync, mkdtempSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { COURSES } from '../src/data/learn/index.js'

const run = promisify(execFile)
const site = process.argv[2] ?? 'http://127.0.0.1:4173'
const chrome = process.env.CHROME ?? ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome'].find(existsSync)
const here = (path) => fileURLToPath(new URL(path, import.meta.url))
const PRODUCTS = {
  'maths-tricks': 'ssc-quant-quick-notes', reasoning: 'banking-reasoning-notes', polity: 'indian-polity-revision', punjab: 'punjab-gk-notes', english: 'english-error-spotting',
}

const jobs = COURSES.flatMap(({ id }) => [
  ...['en', 'hi', 'pa'].map((lang) => [id, lang, here(`../public/notes/${id}-${lang}.pdf`)]),
  ...(PRODUCTS[id] ? [[id, 'all', here(`../../backend/resources/notes/${PRODUCTS[id]}.pdf`)]] : []),
])
const worker = async () => {
  for (let job; (job = jobs.shift());) {
    const [id, lang, file] = job
    await run(chrome, ['--headless=new', '--disable-gpu', '--no-first-run', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'notes-'))}`, '--no-pdf-header-footer', '--virtual-time-budget=8000', `--print-to-pdf=${file}`, `${site}/learn/${id}/print?lang=${lang}`], { timeout: 90000 })
    console.log(`${id} ${lang} ${Math.round(statSync(file).size / 1024)} KB`)
  }
}
await Promise.all(Array.from({ length: 5 }, worker))
