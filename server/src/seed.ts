// Load data/mandatory/ticket-*.json and data/pdf/questions.json into SQLite.
// Questions are upserted, so answer history survives re-seeding.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { DATA_DIR, db } from './db.ts'

type Option = { key: string; text_es: string; text_ru: string }
type RawQuestion = {
  ticket?: number
  number: string
  question_es: string
  question_ru: string
  options: Option[]
  correct: string[]
  image?: string | null
  images?: string[]
  image_answer?: boolean
  category: string
  eliminatory?: boolean
  notes?: string
  confidence?: 'high' | 'medium' | 'low'
  caba?: boolean
}

const upsert = db.prepare(`
  INSERT INTO questions (id, source, ticket, number, sort_key, question_es, question_ru, options,
                         correct, images, image_answer, category, eliminatory, notes, review, caba)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET
    source=excluded.source, ticket=excluded.ticket, number=excluded.number, sort_key=excluded.sort_key,
    question_es=excluded.question_es, question_ru=excluded.question_ru, options=excluded.options,
    correct=excluded.correct, images=excluded.images, image_answer=excluded.image_answer,
    category=excluded.category, eliminatory=excluded.eliminatory, notes=excluded.notes,
    review=excluded.review, caba=excluded.caba
`)

// "2a" -> 2*100 + 1, so sub-questions sort right after their parent number
const sortKey = (n: string) => {
  const m = n.match(/^(\d+)([a-z]?)$/)
  if (!m) return 0
  return Number(m[1]) * 100 + (m[2] ? m[2].charCodeAt(0) - 96 : 0)
}

function insert(source: 'mandatory' | 'pdf', q: RawQuestion, imagePrefix: string) {
  const id = source === 'mandatory' ? `m${q.ticket}-${q.number}` : `pdf-${q.number}`
  const images = (q.images ?? (q.image ? [q.image] : [])).map((p) => `${imagePrefix}/${p}`)
  upsert.run(
    id, source, q.ticket ?? null, q.number, sortKey(q.number), q.question_es, q.question_ru,
    JSON.stringify(q.options), JSON.stringify(q.correct), JSON.stringify(images),
    q.image_answer ? 1 : 0, q.category, q.eliminatory ? 1 : 0, q.notes ?? '',
    q.correct.length === 0 || (q.confidence !== undefined && q.confidence !== 'high') ? 1 : 0,
    q.caba ? 1 : 0,
  )
}

const count = { mandatory: 0, pdf: 0 }
db.exec('BEGIN')
const mandatoryDir = path.join(DATA_DIR, 'mandatory')
for (const file of readdirSync(mandatoryDir).filter((f) => /^ticket-\d+\.json$/.test(f)).sort()) {
  const questions: RawQuestion[] = JSON.parse(readFileSync(path.join(mandatoryDir, file), 'utf8'))
  for (const q of questions) {
    insert('mandatory', q, '/images/mandatory')
    count.mandatory++
  }
}
const pdfFile = path.join(DATA_DIR, 'pdf', 'questions.json')
if (existsSync(pdfFile)) {
  for (const q of JSON.parse(readFileSync(pdfFile, 'utf8')) as RawQuestion[]) {
    insert('pdf', q, '/images/pdf')
    count.pdf++
  }
}
db.exec('COMMIT')
console.log(`seeded: ${count.mandatory} mandatory, ${count.pdf} pdf`)
