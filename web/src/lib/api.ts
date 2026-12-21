export type Option = { key: string; text_es: string; text_ru: string }

export type QuestionStats = {
  attempts: number
  correct: number
  wrong: number
  usedTranslation: number
  lastCorrect: boolean | null
}

export type Question = {
  id: string
  source: 'mandatory' | 'pdf'
  ticket: number | null
  number: string
  questionEs: string
  questionRu: string
  options: Option[]
  correct: string[]
  images: string[]
  imageAnswer: boolean
  category: string
  eliminatory: boolean
  notes: string
  review: boolean
  caba: boolean
  stats: QuestionStats
}

export type HistoryItem = { chosen: string[]; isCorrect: boolean; usedTranslation: boolean; createdAt: string }
export type QuestionDetail = Question & { history: HistoryItem[] }

export type Filters = {
  source?: string
  ticket?: string
  category?: string
  status?: string
  image?: string
  caba?: string
}

export type GroupStats = {
  key: string | number
  questions: number
  answered: number
  attempts: number
  correct: number
  used_translation: number
}
export type Stats = { total: GroupStats; bySource: GroupStats[]; byCategory: GroupStats[]; byImage: GroupStats[] }

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init)
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`)
  return res.json() as Promise<T>
}

export const api = {
  list(filters: Filters) {
    const params = new URLSearchParams(Object.entries(filters).filter(([, v]) => v) as [string, string][])
    return request<Question[]>(`/api/questions?${params}`)
  },
  get: (id: string) => request<QuestionDetail>(`/api/questions/${id}`),
  answer: (id: string, chosen: string[], usedTranslation: boolean) =>
    request<{ isCorrect: boolean; correct: string[] }>(`/api/questions/${id}/answer`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chosen, usedTranslation }),
    }),
  stats: () => request<Stats>('/api/stats'),
}
