import { existsSync } from 'node:fs'
import path from 'node:path'
import fastifyStatic from '@fastify/static'
import Fastify from 'fastify'
import { DATA_DIR, db } from './db.ts'

export function buildApp() {
  const app = Fastify({ logger: { level: 'warn' } })

  app.register(fastifyStatic, { root: DATA_DIR, prefix: '/images/' })

  // Serve the built frontend in production (pnpm build in web/)
  const WEB_DIST = path.resolve(DATA_DIR, '../web/dist')
  if (existsSync(WEB_DIST)) {
    app.register(fastifyStatic, { root: WEB_DIST, prefix: '/', decorateReply: false })
  }

  type QuestionRow = {
    id: string
    source: string
    ticket: number | null
    number: string
    question_es: string
    question_ru: string
    options: string
    correct: string
    images: string
    image_answer: number
    category: string
    eliminatory: number
    notes: string
    review: number
  caba: number
    attempts: number
    correct_count: number
    last_correct: number | null
    translation_count: number
  }

  const QUESTION_SELECT = `
  SELECT q.*,
    COUNT(a.id)                         AS attempts,
    COALESCE(SUM(a.is_correct), 0)      AS correct_count,
    COALESCE(SUM(a.used_translation),0) AS translation_count,
    (SELECT is_correct FROM answers WHERE question_id = q.id ORDER BY id DESC LIMIT 1) AS last_correct
  FROM questions q
  LEFT JOIN answers a ON a.question_id = q.id
`

  const toQuestion = (r: QuestionRow) => ({
    id: r.id,
    source: r.source,
    ticket: r.ticket,
    number: r.number,
    questionEs: r.question_es,
    questionRu: r.question_ru,
    options: JSON.parse(r.options),
    correct: JSON.parse(r.correct) as string[],
    images: JSON.parse(r.images) as string[],
    imageAnswer: !!r.image_answer,
    category: r.category,
    eliminatory: !!r.eliminatory,
    notes: r.notes,
    review: !!r.review,
  caba: !!r.caba,
    stats: {
      attempts: r.attempts,
      correct: r.correct_count,
      wrong: r.attempts - r.correct_count,
      usedTranslation: r.translation_count,
      lastCorrect: r.last_correct === null ? null : !!r.last_correct,
    },
  })

  type ListQuery = {
    source?: string
    ticket?: string
    category?: string
    status?: 'new' | 'wrong' | 'weak' | 'learned'
    image?: 'with' | 'without'
    caba?: 'hide' | 'only'
  }

  app.get<{ Querystring: ListQuery }>('/api/questions', async (req) => {
    const { source, ticket, category, status, image, caba } = req.query
    const where: string[] = []
    const params: (string | number)[] = []
    if (source) {
      where.push('q.source = ?')
      params.push(source)
    }
    if (ticket) {
      where.push('q.ticket = ?')
      params.push(Number(ticket))
    }
    if (category) {
      where.push('q.category = ?')
      params.push(category)
    }
    if (image === 'with') where.push("q.images != '[]'")
    if (image === 'without') where.push("q.images = '[]'")
    if (caba === 'hide') where.push('q.caba = 0')
    if (caba === 'only') where.push('q.caba = 1')

    const having: Record<string, string> = {
      new: 'attempts = 0',
      wrong: 'last_correct = 0',
      // last answer wrong, or less than 80% correct
      weak: 'attempts > 0 AND (last_correct = 0 OR correct_count * 1.0 / attempts < 0.8)',
      learned: 'attempts > 0 AND last_correct = 1 AND correct_count * 1.0 / attempts >= 0.8',
    }
    const sql = `${QUESTION_SELECT}
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
    GROUP BY q.id
    ${status && having[status] ? `HAVING ${having[status]}` : ''}
    ORDER BY q.source = 'pdf', q.ticket, q.sort_key`
    return (db.prepare(sql).all(...params) as QuestionRow[]).map(toQuestion)
  })

  app.get<{ Params: { id: string } }>('/api/questions/:id', async (req, reply) => {
    const row = db.prepare(`${QUESTION_SELECT} WHERE q.id = ? GROUP BY q.id`).get(req.params.id) as
      QuestionRow | undefined
    if (!row) return reply.code(404).send({ error: 'not found' })
    const history = db
      .prepare(
        'SELECT chosen, is_correct, used_translation, created_at FROM answers WHERE question_id = ? ORDER BY id DESC LIMIT 50',
      )
      .all(req.params.id) as { chosen: string; is_correct: number; used_translation: number; created_at: string }[]
    return {
      ...toQuestion(row),
      history: history.map((h) => ({
        chosen: JSON.parse(h.chosen),
        isCorrect: !!h.is_correct,
        usedTranslation: !!h.used_translation,
        createdAt: h.created_at,
      })),
    }
  })

  app.post<{ Params: { id: string }; Body: { chosen: string[]; usedTranslation?: boolean } }>(
    '/api/questions/:id/answer',
    {
      schema: {
        body: {
          type: 'object',
          required: ['chosen'],
          properties: {
            chosen: { type: 'array', items: { type: 'string' }, minItems: 1 },
            usedTranslation: { type: 'boolean' },
          },
        },
      },
    },
    async (req, reply) => {
      const row = db.prepare('SELECT correct FROM questions WHERE id = ?').get(req.params.id) as
        { correct: string } | undefined
      if (!row) return reply.code(404).send({ error: 'not found' })
      const correct = JSON.parse(row.correct) as string[]
      const chosen = [...new Set(req.body.chosen)].sort()
      const isCorrect = correct.length > 0 && chosen.join() === [...correct].sort().join()
      db.prepare('INSERT INTO answers (question_id, chosen, is_correct, used_translation) VALUES (?, ?, ?, ?)').run(
        req.params.id,
        JSON.stringify(chosen),
        isCorrect ? 1 : 0,
        req.body.usedTranslation ? 1 : 0,
      )
      return { isCorrect, correct }
    },
  )

  app.get('/api/stats', async () => {
    const perQuestion = `
    SELECT q.id, q.source, q.ticket, q.category, q.images != '[]' AS has_image,
      COUNT(a.id) AS attempts, COALESCE(SUM(a.is_correct),0) AS correct,
      COALESCE(SUM(a.used_translation),0) AS used_translation
    FROM questions q LEFT JOIN answers a ON a.question_id = q.id GROUP BY q.id`
    const group = (key: string) =>
      db
        .prepare(
          `
      SELECT ${key} AS key, COUNT(*) AS questions, SUM(attempts > 0) AS answered,
        SUM(attempts) AS attempts, SUM(correct) AS correct, SUM(used_translation) AS used_translation
      FROM (${perQuestion}) GROUP BY ${key} ORDER BY ${key}`,
        )
        .all()
    return {
      total: db
        .prepare(
          `
      SELECT COUNT(*) AS questions, SUM(attempts > 0) AS answered, SUM(attempts) AS attempts,
        SUM(correct) AS correct, SUM(used_translation) AS used_translation
      FROM (${perQuestion})`,
        )
        .get(),
      bySource: group("source || COALESCE('-' || ticket, '')"),
      byCategory: group('category'),
      byImage: group('has_image'),
    }
  })

  return app
}
