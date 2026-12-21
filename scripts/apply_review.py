"""Merge data/pdf/review/review-*.json (content review findings) into data/pdf/overrides.json.

Category changes, CABA flags and Russian fixes go straight into overrides.
Answer doubts become a note on the question; the PDF answer stays as is.
Prints the doubts as markdown rows for docs/open-questions.md.

Usage: python3 scripts/apply_review.py
"""

import json
from pathlib import Path

PDF = Path(__file__).resolve().parent.parent / "data" / "pdf"
CATEGORIES = {
    "signs", "right_of_way", "speed_distance", "overtaking", "parking_maneuvers", "documents_law",
    "alcohol_drugs", "health_first_aid", "vehicle_safety", "road_safety_general", "vulnerable_users",
    "driving_rules",
}

overrides = json.loads((PDF / "overrides.json").read_text())
questions = {q["number"]: q for q in json.loads((PDF / "questions.json").read_text())}
doubts = []

for review_file in sorted((PDF / "review").glob("review-*.json")):
    for item in json.loads(review_file.read_text()):
        n = str(item["number"])
        patch = overrides.setdefault(n, {})
        if "category" in item:
            assert item["category"] in CATEGORIES, (n, item["category"])
            patch["category"] = item["category"]
        if item.get("caba"):
            patch["caba"] = True
        fix = item.get("ru_fix") or {}
        if "question_ru" in fix:
            patch["question_ru"] = fix["question_ru"]
        for key, text in (fix.get("options") or {}).items():
            patch.setdefault("options", {}).setdefault(key, {})["text_ru"] = text
        if item.get("answer_doubt"):
            note = f"Ответ под вопросом: {item['answer_doubt']}"
            existing = patch.get("notes", "")
            if note not in existing:
                patch["notes"] = f"{existing} {note}".strip()
            q = questions[n]
            doubts.append(f"| PDF №{n}: {q['question_es'][:90]} | {', '.join(q['correct'])} | {item['answer_doubt']} |")

(PDF / "overrides.json").write_text(json.dumps(overrides, ensure_ascii=False, indent=2) + "\n")
print(f"overrides: {len(overrides) - 1} questions")
print("\n".join(doubts))
