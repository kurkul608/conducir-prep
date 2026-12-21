# conducir-prep

A small local app to study for the Argentine driving license theory exam
(*examen teórico de licencia de conducir*). Every question is shown in Spanish, with a
Russian translation one click away. The app keeps your answer history and shows which
topics you get wrong most often.

## Features

- Pick any question, answer it, see the correct answer right away
- Russian translation on demand (`T`). The app records whether you looked at it, so you can
  tell a Spanish problem from a rules problem
- Answer history per question; status dots: new, wrong last time, weak (< 80%), learned
- Filters: source (mandatory tickets 1–3 or the PDF bank), status, with/without picture, topic
- Stats by topic (weakest first), by ticket and by picture vs text-only
- Keyboard: `A`–`E` or `1`–`5` answer, `T` translation, `Enter` / `→` next, `←` back

## Stack

- `server/` Fastify + SQLite (`node:sqlite`, no native build), TypeScript run directly by Node
- `web/` React + Vite + Tailwind CSS + shadcn/ui
- `scripts/` Python PDF parser (PyMuPDF)

Requires Node 24+ (built-in `node:sqlite` and TypeScript type stripping), pnpm, and
[uv](https://docs.astral.sh/uv/) only if you want to re-parse the PDF.

## Run

```bash
pnpm install
pnpm seed          # load data/*.json into db/app.sqlite (safe to re-run, keeps history)
pnpm dev           # API on :3001, web on :5173
```

Production-like: `pnpm build && pnpm start`, then open http://127.0.0.1:3001.

## Data

| Source | Questions | How it was made |
|---|---|---|
| `data/mandatory/ticket-{1,2,3}.json` | 40 + 44 + 12 | Transcribed from photos of printed exam sheets; correct answers were marked by hand (green arrows). Russian translation is machine-made |
| `data/pdf/questions.json` | 460 | Parsed from a bilingual es/ru PDF by `scripts/parse_pdf.py` |

Compound questions (one question with several speed limits) are split into `2a`, `2b`...

Questions transcribed from photos with any doubt carry `confidence: medium|low` or an empty
`correct`. The app shows them with a yellow "check against the sheet" banner and the
transcriber's note. Fix the JSON and run `pnpm seed` again.

Re-parse the PDF:

```bash
pnpm parse:pdf /path/to/conducir_es_ru.pdf
pnpm seed
```

Topics are assigned by keyword rules in `scripts/categorize.py` (PDF) and by hand for the
mandatory tickets.

## Tests

```bash
pnpm test        # API tests against a throwaway database
pnpm typecheck
```

## License

Code: MIT, see [LICENSE](LICENSE). Exam questions and images come from public exam materials and are included for study purposes.
