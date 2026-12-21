import { useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { api, type GroupStats, type Stats } from '@/lib/api'
import { categoryLabel, pct, sourceLabel } from '@/lib/labels'
import { cn } from '@/lib/utils'

function Row({ label, g, onClick }: { label: string; g: GroupStats; onClick?: () => void }) {
  const p = pct(g.correct ?? 0, g.attempts ?? 0)
  const translated = pct(g.used_translation ?? 0, g.attempts ?? 0)
  return (
    <button
      type="button"
      onClick={onClick}
      className="grid w-full grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 rounded-md p-2 text-left hover:bg-muted"
    >
      <span className="font-medium">{label}</span>
      <span className={cn('text-sm tabular-nums', p === null ? 'text-muted-foreground' : p < 70 ? 'text-red-700' : 'text-green-700')}>
        {p === null ? '—' : `${p}%`}
      </span>
      <div className="col-span-2 h-2 overflow-hidden rounded bg-muted">
        <div
          className={cn('h-full', p !== null && p < 70 ? 'bg-red-500' : 'bg-green-600')}
          style={{ width: `${p ?? 0}%` }}
        />
      </div>
      <span className="col-span-2 text-xs text-muted-foreground">
        отвечено {g.answered ?? 0} из {g.questions} · попыток {g.attempts ?? 0} · верно {g.correct ?? 0}
        {translated !== null && ` · с переводом ${translated}%`}
      </span>
    </button>
  )
}

// weakest first; unanswered groups go last
const byWeakness = (a: GroupStats, b: GroupStats) =>
  (pct(a.correct, a.attempts) ?? 101) - (pct(b.correct, b.attempts) ?? 101)

export function StatsView({ onPick }: { onPick: (f: { source?: string; ticket?: string; category?: string; image?: string }) => void }) {
  const [stats, setStats] = useState<Stats | null>(null)
  useEffect(() => {
    api.stats().then(setStats)
  }, [])
  if (!stats) return <div className="p-8 text-muted-foreground">Загрузка…</div>

  const t = stats.total
  return (
    <div className="mx-auto grid w-full max-w-5xl gap-4 md:grid-cols-2">
      <Card className="md:col-span-2">
        <CardContent className="flex flex-wrap gap-8 pt-2">
          <Big label="отвечено вопросов" value={`${t.answered ?? 0} / ${t.questions}`} />
          <Big label="попыток" value={t.attempts ?? 0} />
          <Big label="верно" value={`${pct(t.correct, t.attempts) ?? '—'}%`} />
          <Big label="с переводом" value={`${pct(t.used_translation, t.attempts) ?? '—'}%`} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>По темам (слабые сверху)</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-1">
          {[...stats.byCategory].sort(byWeakness).map((g) => (
            <Row key={g.key} label={categoryLabel(String(g.key))} g={g} onClick={() => onPick({ category: String(g.key) })} />
          ))}
        </CardContent>
      </Card>
      <div className="flex flex-col gap-4">
        <Card>
          <CardHeader>
            <CardTitle>По билетам</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-1">
            {stats.bySource.map((g) => {
              const [source, ticket] = String(g.key).split('-')
              return <Row key={g.key} label={sourceLabel(String(g.key))} g={g} onClick={() => onPick({ source, ticket })} />
            })}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Картинка или текст</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-1">
            {stats.byImage.map((g) => (
              <Row
                key={g.key}
                label={g.key ? 'С картинкой' : 'Только текст'}
                g={g}
                onClick={() => onPick({ image: g.key ? 'with' : 'without' })}
              />
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function Big({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <div className="text-3xl font-semibold tabular-nums">{value}</div>
      <div className="text-sm text-muted-foreground">{label}</div>
    </div>
  )
}
