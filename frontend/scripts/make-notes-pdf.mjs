/**
 * Prints the Learn courses to PDF with Chrome, which shapes Hindi and Punjabi
 * correctly. Run it after changing anything in src/data/learn:
 *
 *   npx vite build && npx vite preview --port 4173
 *   node scripts/make-notes-pdf.mjs [http://127.0.0.1:4173] [only these ids, e.g. punjab,railway-ntpc]
 *
 * Writes public/notes/<course>-<lang>.pdf for the Learn pages, and all-language
 * copies in backend/resources/notes that StudyHubSeeder gives to the products.
 */
import { execFile } from 'node:child_process'
import { copyFileSync, existsSync, mkdtempSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { COURSES } from '../src/data/learn/index.js'
import { EXAMS } from '../src/data/syllabus.js'

const run = promisify(execFile)
const site = process.argv[2] ?? 'http://127.0.0.1:4173'
const chrome = process.env.CHROME ?? ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome'].find(existsSync)
const here = (path) => fileURLToPath(new URL(path, import.meta.url))
const PRODUCTS = {
  'maths-tricks': 'ssc-quant-quick-notes', reasoning: 'banking-reasoning-notes', polity: 'indian-polity-revision', punjab: 'punjab-gk-notes', english: 'english-error-spotting',
}

const only = process.argv[3]?.split(',')
const LANGS = ['en', 'hi', 'pa']
const jobs = [
  // Whole syllabus books, the same file for the site and for the product. Longest first.
  ...EXAMS.flatMap(({ id }) => LANGS.map((lang) => [id, lang, here(`../public/notes/${id}-${lang}.pdf`), 'syllabus', here(`../../backend/resources/notes/${id}-notes-${lang}.pdf`)])),
  ...COURSES.flatMap(({ id }) => [
    ...LANGS.map((lang) => [id, lang, here(`../public/notes/${id}-${lang}.pdf`), 'learn']),
    ...(PRODUCTS[id] ? [[id, 'all', here(`../../backend/resources/notes/${PRODUCTS[id]}.pdf`), 'learn']] : []),
  ]),
].filter(([id]) => !only || only.includes(id))
const worker = async () => {
  for (let job; (job = jobs.shift());) {
    const [id, lang, file, kind, copy] = job
    await run(chrome, ['--headless=new', '--disable-gpu', '--no-first-run', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'notes-'))}`, '--no-pdf-header-footer', '--virtual-time-budget=8000', `--print-to-pdf=${file}`, `${site}/${kind}/${id}/print?lang=${lang}`], { timeout: 180000 })
    if (copy) copyFileSync(file, copy)
    console.log(`${id} ${lang} ${Math.round(statSync(file).size / 1024)} KB`)
  }
}
await Promise.all(Array.from({ length: 5 }, worker))
