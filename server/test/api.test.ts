// Runs against a throwaway DB: DB_PATH is set before the app (and db.ts) is imported.
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

process.env.DB_PATH = path.join(mkdtempSync(path.join(tmpdir(), 'conducir-')), 'test.sqlite')
await import('../src/seed.ts')
const { buildApp } = await import('../src/app.ts')
const app = buildApp()

test('lists mandatory questions first, then pdf', async () => {
  const res = await app.inject('/api/questions')
  const qs = res.json()
  assert.equal(res.statusCode, 200)
  assert.equal(qs.length, 556)
  assert.equal(qs[0].id, 'm1-1')
  assert.equal(qs.at(-1).id, 'pdf-460')
})

test('filters by ticket and category', async () => {
  const t3 = (await app.inject('/api/questions?source=mandatory&ticket=3')).json()
  assert.equal(t3.length, 12)
  const signs = (await app.inject('/api/questions?category=signs')).json()
  assert.ok(signs.every((q: { category: string }) => q.category === 'signs'))
})

test('records answers and updates stats', async () => {
  const q = (await app.inject('/api/questions/m3-1')).json()
  const right = q.correct
  const wrong = q.options.map((o: { key: string }) => o.key).filter((k: string) => !right.includes(k)).slice(0, 1)

  const ok = await app.inject({ method: 'POST', url: '/api/questions/m3-1/answer', payload: { chosen: right } })
  assert.equal(ok.json().isCorrect, true)
  const bad = await app.inject({
    method: 'POST', url: '/api/questions/m3-1/answer', payload: { chosen: wrong, usedTranslation: true },
  })
  assert.equal(bad.json().isCorrect, false)

  const after = (await app.inject('/api/questions/m3-1')).json()
  assert.deepEqual(
    { attempts: after.stats.attempts, correct: after.stats.correct, lastCorrect: after.stats.lastCorrect },
    { attempts: 2, correct: 1, lastCorrect: false },
  )
  assert.equal(after.history.length, 2)
  assert.equal(after.history[0].usedTranslation, true)

  const wrongList = (await app.inject('/api/questions?status=wrong')).json()
  assert.deepEqual(wrongList.map((x: { id: string }) => x.id), ['m3-1'])

  const stats = (await app.inject('/api/stats')).json()
  assert.equal(stats.total.attempts, 2)
  assert.equal(stats.total.used_translation, 1)
})

test('multi-answer question needs all keys', async () => {
  const q = (await app.inject('/api/questions/m1-4')).json()
  assert.ok(q.correct.length > 1)
  const partial = await app.inject({ method: 'POST', url: '/api/questions/m1-4/answer', payload: { chosen: [q.correct[0]] } })
  assert.equal(partial.json().isCorrect, false)
  const full = await app.inject({ method: 'POST', url: '/api/questions/m1-4/answer', payload: { chosen: [...q.correct].reverse() } })
  assert.equal(full.json().isCorrect, true)
})

test('serves question images', async () => {
  const q = (await app.inject('/api/questions/pdf-1')).json()
  const img = await app.inject(q.images[0])
  assert.equal(img.statusCode, 200)
})
