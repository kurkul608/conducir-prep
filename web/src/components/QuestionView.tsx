import { useEffect, useState } from 'react'
import { AlertTriangle, Check, Languages, X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { api, type QuestionDetail } from '@/lib/api'
import { categoryLabel, pct } from '@/lib/labels'
import { cn } from '@/lib/utils'

type Props = {
  id: string
  position: string
  onAnswered: () => void
  onNext: () => void
  onPrev: () => void
}

export function QuestionView({ id, position, onAnswered, onNext, onPrev }: Props) {
  const [q, setQ] = useState<QuestionDetail | null>(null)
  const [selected, setSelected] = useState<string[]>([])
  const [result, setResult] = useState<{ isCorrect: boolean; correct: string[] } | null>(null)
  const [showRu, setShowRu] = useState(false)
  const [usedTranslation, setUsedTranslation] = useState(false)

  const load = () => api.get(id).then(setQ)

  // parent remounts this component per question (key={id}), so state starts fresh
  useEffect(() => {
    api.get(id).then(setQ)
  }, [id])

  const multi = (q?.correct.length ?? 0) > 1
  const answerable = (q?.correct.length ?? 0) > 0

  const submit = async (chosen: string[]) => {
    if (!q || result || chosen.length === 0 || !answerable) return
    const r = await api.answer(q.id, chosen, usedTranslation)
    setResult(r)
    load()
    onAnswered()
  }

  const pick = (key: string) => {
    if (result) return
    if (multi) setSelected((s) => (s.includes(key) ? s.filter((k) => k !== key) : [...s, key]))
    else {
      setSelected([key])
      submit([key])
    }
  }

  const toggleRu = () => {
    setShowRu((v) => !v)
    if (!result) setUsedTranslation(true)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!q || e.metaKey || e.ctrlKey || (e.target as HTMLElement).tagName === 'INPUT') return
      const k = e.key.toUpperCase()
      // options can be keyed by letter (A, B…) or by number (sign questions 1…5); digits also pick by position
      const opt = q.options.find((o) => o.key === k) ?? (/^[1-9]$/.test(k) ? q.options[Number(k) - 1] : undefined)
      if (opt) pick(opt.key)
      else if (k === 'T') toggleRu()
      else if (e.key === 'Enter') {
        if (result) onNext()
        else if (multi) submit(selected)
      }
      else if (e.key === 'ArrowRight') onNext()
      else if (e.key === 'ArrowLeft') onPrev()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!q) return <div className="p-8 text-muted-foreground">Загрузка…</div>

  const accuracy = pct(q.stats.correct, q.stats.attempts)
  const correctKeys = result?.correct ?? []

  return (
    <Card className="mx-auto w-full max-w-3xl">
      <CardHeader className="gap-2">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-medium">
            {q.source === 'mandatory' ? `Билет ${q.ticket} · №${q.number}` : `PDF · №${q.number}`}
          </span>
          <span className="text-muted-foreground">{position}</span>
          <Badge variant="secondary">{categoryLabel(q.category)}</Badge>
          {q.images.length > 0 && <Badge variant="outline">с картинкой</Badge>}
          {q.eliminatory && <Badge variant="destructive">(*) eliminatorio</Badge>}
          {q.caba && (
            <Badge variant="outline" title="Вопрос про Буэнос-Айрес (CABA): в Неукене может не встретиться или правило другое">
              только CABA
            </Badge>
          )}
          <span className="ml-auto text-muted-foreground">
            {q.stats.attempts > 0
              ? `верно ${q.stats.correct} / ${q.stats.attempts} (${accuracy}%)`
              : 'ещё не отвечал'}
          </span>
        </div>
        {!q.review && q.notes && <div className="rounded-md bg-muted p-3 text-sm">{q.notes}</div>}
        {q.review && (
          <div className="flex gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <div>
              <div className="font-medium">
                {answerable ? 'Ответ под вопросом: сверь с листом или с заметкой' : 'На листе ответ не размечен'}
              </div>
              {q.notes && <div className="mt-1">{q.notes}</div>}
            </div>
          </div>
        )}
      </CardHeader>

      <CardContent className="flex flex-col gap-5">
        <div>
          <p className="text-xl leading-snug font-medium">{q.questionEs}</p>
          {showRu && <p className="mt-2 text-base text-muted-foreground">{q.questionRu}</p>}
        </div>

        {q.images.length > 0 && (
          <div className="flex flex-wrap gap-3">
            {q.images.map((src) => (
              <a key={src} href={src} target="_blank" rel="noreferrer">
                <img src={src} alt="" className="max-h-72 rounded-md border object-contain" />
              </a>
            ))}
          </div>
        )}

        <div className="flex flex-col gap-2">
          {multi && !result && (
            <p className="text-sm text-muted-foreground">Несколько верных ответов: выбери все и нажми «Ответить».</p>
          )}
          {q.options.map((o) => {
            const isSel = selected.includes(o.key)
            const isRight = correctKeys.includes(o.key)
            return (
              <button
                key={o.key}
                type="button"
                disabled={!!result || !answerable}
                onClick={() => pick(o.key)}
                className={cn(
                  'flex items-start gap-3 rounded-lg border p-3 text-left transition-colors',
                  !result && answerable && 'hover:bg-muted',
                  !result && isSel && 'border-primary bg-muted',
                  result && isRight && 'border-green-600 bg-green-50',
                  result && isSel && !isRight && 'border-red-600 bg-red-50',
                )}
              >
                <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border text-sm font-medium">
                  {o.key}
                </span>
                <span className="flex-1">
                  <span className="block">{o.text_es}</span>
                  {showRu && <span className="block text-sm text-muted-foreground">{o.text_ru}</span>}
                </span>
                {result && isRight && <Check className="size-5 text-green-700" />}
                {result && isSel && !isRight && <X className="size-5 text-red-700" />}
              </button>
            )
          })}
        </div>

        {result && (
          <div className={cn('rounded-md p-3 font-medium', result.isCorrect ? 'bg-green-100 text-green-900' : 'bg-red-100 text-red-900')}>
            {result.isCorrect ? '¡Correcto! Верно' : `Incorrecto. Правильно: ${result.correct.join(', ')}`}
            {usedTranslation && <span className="ml-2 text-sm font-normal">(с переводом)</span>}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={toggleRu}>
            <Languages /> {showRu ? 'Скрыть перевод' : 'Перевод (T)'}
          </Button>
          {multi && !result && answerable && (
            <Button onClick={() => submit(selected)} disabled={selected.length === 0}>
              Ответить
            </Button>
          )}
          <div className="ml-auto flex gap-2">
            <Button variant="outline" onClick={onPrev}>
              ← Назад
            </Button>
            <Button onClick={onNext}>Дальше →</Button>
          </div>
        </div>

        {q.history.length > 0 && (
          <div className="text-sm">
            <div className="mb-1 text-muted-foreground">История ответов</div>
            <div className="flex flex-wrap gap-1">
              {q.history.map((h, i) => (
                <span
                  key={i}
                  title={`${h.createdAt} · ${h.chosen.join(', ')}${h.usedTranslation ? ' · с переводом' : ''}`}
                  className={cn(
                    'rounded px-1.5 py-0.5 text-xs',
                    h.isCorrect ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800',
                  )}
                >
                  {h.chosen.join('')}
                  {h.usedTranslation ? '·ru' : ''}
                </span>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
