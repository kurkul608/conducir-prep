import { useCallback, useEffect, useMemo, useState } from 'react'
import { Shuffle } from 'lucide-react'
import { QuestionView } from '@/components/QuestionView'
import { StatsView } from '@/components/StatsView'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { api, type Filters, type Question } from '@/lib/api'
import { CATEGORIES } from '@/lib/labels'
import { cn } from '@/lib/utils'

type Choice = { value: string; label: string }

function Chips({ label, value, choices, onChange }: { label: string; value?: string; choices: Choice[]; onChange: (v?: string) => void }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs text-muted-foreground">{label}</span>
      <div className="flex flex-wrap gap-1">
        {[{ value: '', label: 'Все' }, ...choices].map((c) => (
          <button
            key={c.value}
            type="button"
            onClick={() => onChange(c.value || undefined)}
            className={cn(
              'rounded-full border px-2.5 py-0.5 text-xs',
              (value ?? '') === c.value ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-muted',
            )}
          >
            {c.label}
          </button>
        ))}
      </div>
    </div>
  )
}

const statusColor = (q: Question) => {
  const s = q.stats
  if (s.attempts === 0) return 'bg-muted-foreground/25'
  if (s.lastCorrect === false) return 'bg-red-500'
  return s.correct / s.attempts >= 0.8 ? 'bg-green-600' : 'bg-amber-500'
}

const sourceKey = (f: Filters) => (f.source === 'mandatory' && f.ticket ? `m${f.ticket}` : f.source ?? '')

export default function App() {
  const [tab, setTab] = useState('practice')
  const [filters, setFilters] = useState<Filters>({ source: 'mandatory' })
  const [list, setList] = useState<Question[]>([])
  const [order, setOrder] = useState<string[]>([])
  const [currentId, setCurrentId] = useState<string | null>(null)

  // keepOrder: after an answer, refresh stats but keep the (maybe shuffled) order
  const refresh = useCallback(
    (keepOrder = false) =>
      api.list(filters).then((qs) => {
        setList(qs)
        if (!keepOrder) {
          setOrder(qs.map((q) => q.id))
          setCurrentId((id) => (id && qs.some((q) => q.id === id) ? id : qs[0]?.id ?? null))
        }
      }),
    [filters],
  )

  useEffect(() => {
    refresh()
  }, [refresh])

  const byId = useMemo(() => new Map(list.map((q) => [q.id, q])), [list])
  const visible = order.filter((id) => byId.has(id) || id === currentId)
  const idx = currentId ? visible.indexOf(currentId) : -1

  const go = (delta: number) => {
    if (visible.length === 0) return
    setCurrentId(visible[(idx + delta + visible.length) % visible.length])
  }

  const setSource = (v?: string) => {
    if (!v || v === 'pdf' || v === 'mandatory') return setFilters((f) => ({ ...f, source: v, ticket: undefined }))
    setFilters((f) => ({ ...f, source: 'mandatory', ticket: v.slice(1) }))
  }

  return (
    <Tabs value={tab} onValueChange={(v) => setTab(String(v))} className="min-h-svh gap-0">
      <header className="flex items-center gap-4 border-b px-4 py-2">
        <h1 className="font-semibold">Examen de conducir · подготовка</h1>
        <TabsList>
          <TabsTrigger value="practice">Тренировка</TabsTrigger>
          <TabsTrigger value="stats">Статистика</TabsTrigger>
        </TabsList>
      </header>

      <TabsContent value="practice" className="grid md:grid-cols-[320px_1fr]">
        <aside className="flex flex-col gap-3 border-r p-3 md:h-[calc(100svh-49px)] md:overflow-hidden">
          <Chips
            label="Источник"
            value={sourceKey(filters)}
            onChange={setSource}
            choices={[
              { value: 'mandatory', label: 'Обязательные' },
              { value: 'm1', label: 'Билет 1' },
              { value: 'm2', label: 'Билет 2' },
              { value: 'm3', label: 'Билет 3' },
              { value: 'pdf', label: 'PDF' },
            ]}
          />
          <Chips
            label="Статус"
            value={filters.status}
            onChange={(status) => setFilters((f) => ({ ...f, status }))}
            choices={[
              { value: 'new', label: 'Новые' },
              { value: 'wrong', label: 'Последний неверно' },
              { value: 'weak', label: 'Слабые (<80%)' },
              { value: 'learned', label: 'Выучены' },
            ]}
          />
          <Chips
            label="Картинка"
            value={filters.image}
            onChange={(image) => setFilters((f) => ({ ...f, image }))}
            choices={[
              { value: 'with', label: 'С картинкой' },
              { value: 'without', label: 'Только текст' },
            ]}
          />
          <Chips
            label="Регион"
            value={filters.caba}
            onChange={(caba) => setFilters((f) => ({ ...f, caba }))}
            choices={[
              { value: 'hide', label: 'Без CABA' },
              { value: 'only', label: 'Только CABA' },
            ]}
          />
          <Chips
            label="Тема"
            value={filters.category}
            onChange={(category) => setFilters((f) => ({ ...f, category }))}
            choices={Object.entries(CATEGORIES).map(([value, l]) => ({ value, label: l.ru }))}
          />
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">{list.length} вопросов</span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                const shuffled = list.map((q) => q.id).sort(() => Math.random() - 0.5)
                setOrder(shuffled)
                setCurrentId(shuffled[0] ?? null)
              }}
            >
              <Shuffle /> Перемешать
            </Button>
          </div>
          <div className="-mx-1 flex-1 overflow-y-auto">
            {visible.map((id) => {
              const q = byId.get(id)
              if (!q) return null
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setCurrentId(id)}
                  className={cn(
                    'flex w-full items-center gap-2 rounded px-1 py-1 text-left text-sm hover:bg-muted',
                    id === currentId && 'bg-muted font-medium',
                  )}
                >
                  <span className={cn('size-2.5 shrink-0 rounded-full', statusColor(q))} />
                  <span className="w-12 shrink-0 text-muted-foreground tabular-nums">
                    {q.source === 'mandatory' ? `${q.ticket}·${q.number}` : q.number}
                  </span>
                  <span className="truncate">{q.questionEs}</span>
                </button>
              )
            })}
          </div>
        </aside>
        <main className="p-4 md:h-[calc(100svh-49px)] md:overflow-y-auto">
          {currentId ? (
            <QuestionView
              key={currentId}
              id={currentId}
              position={`${idx + 1} / ${visible.length}`}
              onAnswered={() => refresh(true)}
              onNext={() => go(1)}
              onPrev={() => go(-1)}
            />
          ) : (
            <div className="p-8 text-muted-foreground">Нет вопросов под этот фильтр.</div>
          )}
        </main>
      </TabsContent>

      <TabsContent value="stats" className="p-4">
        {tab === 'stats' && (
          <StatsView
            onPick={(f) => {
              setFilters(f)
              setTab('practice')
            }}
          />
        )}
      </TabsContent>
    </Tabs>
  )
}
