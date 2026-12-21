# Review brief: PDF question bank (460 questions)

File: `data/pdf/questions.json` (parsed from a bilingual es/ru PDF; the PDF gives the correct answer).
The bank was written for Buenos Aires city (CABA). The owner takes the exam in San Martín de los Andes,
province of Neuquén. Neuquén follows national traffic law 24.449 (provincial law 2178) and has "Alcohol Cero"
(0.0 g/l, provincial law 3384, 2023). CABA still allows 0.5 g/l for private cars.

Read only your range, with a script, e.g.
`python3 -c "import json;[print(json.dumps(q,ensure_ascii=False)) for q in json.load(open('data/pdf/questions.json')) if A<=int(q['number'])<=B]"`
Print in chunks of ~40 questions. Do not read the whole file at once.

For each question in your range check four things:

1. **category**: is the current one right? Allowed: `signs`, `right_of_way`, `speed_distance`, `overtaking`,
   `parking_maneuvers`, `documents_law`, `alcohol_drugs`, `health_first_aid`, `vehicle_safety`,
   `road_safety_general`, `vulnerable_users`, `driving_rules` (definitions in data/mandatory/TRANSCRIBE_BRIEF.md).
   Assigned by keyword rules, so expect errors. Pick by what the question tests.
2. **caba**: true if the question only makes sense in CABA (Metrobús, CABA laws like Ley 2148 or Código de
   Tránsito de la Ciudad, CABA statistics or bodies, CABA-only procedures, CABA-only limits).
3. **answer_doubt**: only if the PDF answer looks wrong under national law 24.449 or for Neuquén
   (e.g. alcohol limits). One short sentence in Russian with the article if you know it. Do not flag
   questions you merely find hard. Questions whose answer is in a picture ("Opción A"): skip unless the text
   alone shows a problem.
4. **ru_fix**: only real meaning errors or untranslated (Spanish) text in the Russian fields. Give the fixed text.

Output `data/pdf/review-<A>-<B>.json`: an array with **only questions that have at least one finding**:

```json
{ "number": "57", "category": "alcohol_drugs", "caba": true,
  "answer_doubt": "...", "ru_fix": { "question_ru": "...", "options": { "B": "..." } } }
```
Include `category` only when you change it. Omit empty fields.
Finish with counts: category changes, caba, answer doubts, ru fixes.
