/**
 * Hands the lesson quizzes to the backend, which fills the question bank of each
 * exam in src/data/syllabus.js with them. Run it after changing lessons or the syllabus:
 *
 *   node scripts/export-syllabus.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { EXAMS, sectionLessons } from '../src/data/syllabus.js'

const here = (path) => new URL(path, import.meta.url)
const files = Object.fromEntries([...readFileSync(here('../src/data/learn/index.js'), 'utf8').matchAll(/id: '([^']+)'.*import\('\.\/([^']+)'\)/g)].map((m) => [m[1], m[2]]))
const lessons = {}
for (const key of new Set(EXAMS.flatMap((e) => e.sections.flatMap(sectionLessons)))) {
  const [course, id] = key.split('/')
  const lesson = (await import(`../src/data/learn/${files[course]}.js`)).default.lessons.find((l) => l.id === id)
  if (!lesson) throw new Error(`No lesson ${key}`)
  lessons[key] = { topic: lesson.title[0], level: { 1: 'easy', 2: 'medium', 3: 'hard' }[lesson.level], quiz: lesson.quiz }
}
const exams = Object.fromEntries(EXAMS.map((e) => [e.id, Object.fromEntries(e.sections.map((s) => [s.subject, sectionLessons(s)]))]))
const rows = [...Object.entries(lessons)].map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`)
writeFileSync(here('../../backend/database/seeders/data/syllabus.json'), `{"exams": ${JSON.stringify(exams)},\n"lessons": {\n${rows.join(',\n')}\n}}\n`)
for (const e of EXAMS) console.log(e.id, e.sections.map((s) => `${s.subject} ${sectionLessons(s).flatMap((k) => lessons[k].quiz).length}`).join(', '))
