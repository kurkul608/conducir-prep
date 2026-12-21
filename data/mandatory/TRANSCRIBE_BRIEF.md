# Transcription brief: mandatory exam tickets (photos)

Source: phone photos of printed Argentine driving exam tickets ("EXAMEN GENERAL", Seguridad Vial).
Question text is highlighted orange. The correct answer is marked with a **green arrow** (sometimes a green
dot, or a handwritten check mark / cross for true/false items). Handwritten Russian notes on the sheets are
the owner's study notes: ignore them.

Tiles live in `data/mandatory/tiles/` (`t1a..t1e` = ticket 1, `t2a..t2f` = ticket 2, `t3a..t3b` = ticket 3).
Each tile is ~1650x2200-3000 px. Small text: zoom with ImageMagick into a scratch file, e.g.
`magick tiles/t1b.jpg -crop 1600x900+0+600 +repage -resize 150% /tmp/<scratch>/z.jpg`, then Read it.
Tiles of one ticket may overlap (same question photographed twice): output each question once.

## Output

One JSON file `data/mandatory/ticket-<N>.json`: an array of questions, ordered by number.

```json
{
  "ticket": 1,
  "number": "4",               // string; split compound questions into "2a", "2b"...
  "eliminatory": true,          // question marked with (*)
  "question_es": "...",         // exact Spanish text, fix only obvious OCR-like noise, keep accents
  "question_ru": "...",         // your natural Russian translation
  "options": [
    { "key": "A", "text_es": "...", "text_ru": "..." }
  ],
  "correct": ["B"],             // keys marked correct; several if several are marked; [] if none marked
  "answer_source": "arrow",     // arrow | dot | check | none
  "image": "img/t1-q30.jpg",    // only if the question depends on a picture (signs etc.), else null
  "category": "signs",
  "confidence": "high",         // high | medium | low (text or mark hard to read)
  "notes": ""                   // anything uncertain, in Russian, short
}
```

Rules:
- Never invent text or answers. If a mark is not visible, `correct: []`, `answer_source: "none"`, explain in notes.
- True/false items with per-option check/cross: `correct` = keys with a check mark, note it in notes.
- Sign questions (pictures as options, keys "1".."5"): describe each sign in `text_es`/`text_ru`
  briefly (e.g. "Señal de PARE" / "Знак STOP"), and crop the question region (title + sign row + numbers)
  from the tile into `data/mandatory/img/t<N>-q<number>.jpg` with ImageMagick. Set `image` to that path.
- Compound question (e.g. speed limits for several road types, each with own options): split into
  sub-questions "2a", "2b"... each with its own context in `question_es`.

Category: exactly one of
`signs` (traffic signs), `right_of_way`, `speed_distance` (speed limits, safe distance, times),
`overtaking`, `parking_maneuvers` (parking, reversing, turning maneuvers), `documents_law` (license,
documents, legal deadlines, responsibility, fines), `alcohol_drugs`, `health_first_aid` (medicine,
first aid, fatigue, accidents victims), `vehicle_safety` (active/passive safety, lights, tyres, shock
absorbers, seat belts, child seats, vehicle fire), `road_safety_general` (campaigns like Estrella Amarilla,
statistics, general conduct), `vulnerable_users` (pedestrians, cyclists, motorcycles), `driving_rules`
(lanes, highways, roundabouts general, other).

Finish with a short report: count of questions, numbers with `correct: []`, numbers with low confidence.
