import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

export const ROOT = path.resolve(import.meta.dirname, '../..')
export const DATA_DIR = path.join(ROOT, 'data')
const DB_PATH = process.env.DB_PATH ?? path.join(ROOT, 'db', 'app.sqlite')

mkdirSync(path.dirname(DB_PATH), { recursive: true })

export const db = new DatabaseSync(DB_PATH)

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS questions (
    id            TEXT PRIMARY KEY,          -- "m1-4", "pdf-12"
    source        TEXT NOT NULL,             -- mandatory | pdf
    ticket        INTEGER,                   -- 1..3 for mandatory, NULL for pdf
    number        TEXT NOT NULL,
    sort_key      INTEGER NOT NULL,
    question_es   TEXT NOT NULL,
    question_ru   TEXT NOT NULL,
    options       TEXT NOT NULL,             -- JSON [{key, text_es, text_ru}]
    correct       TEXT NOT NULL,             -- JSON ["A"]
    images        TEXT NOT NULL,             -- JSON ["/images/pdf/img/x4.jpeg"]
    image_answer  INTEGER NOT NULL DEFAULT 0,-- answer is in the picture ("Opción A")
    category      TEXT NOT NULL,
    eliminatory   INTEGER NOT NULL DEFAULT 0,
    notes         TEXT NOT NULL DEFAULT '',
    review        INTEGER NOT NULL DEFAULT 0, -- transcription not fully sure, check against the sheet
    caba          INTEGER NOT NULL DEFAULT 0  -- only relevant in Buenos Aires city (CABA)
  );

  CREATE TABLE IF NOT EXISTS answers (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    question_id      TEXT NOT NULL REFERENCES questions(id),
    chosen           TEXT NOT NULL,          -- JSON ["A"]
    is_correct       INTEGER NOT NULL,
    used_translation INTEGER NOT NULL DEFAULT 0,
    created_at       TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS answers_question ON answers(question_id);
`)

// columns added after the first release
const columns = (db.prepare('PRAGMA table_info(questions)').all() as { name: string }[]).map((c) => c.name)
if (!columns.includes('caba')) db.exec('ALTER TABLE questions ADD COLUMN caba INTEGER NOT NULL DEFAULT 0')
