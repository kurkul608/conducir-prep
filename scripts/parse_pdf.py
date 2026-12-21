"""Parse the bilingual (es/ru) driving exam PDF into JSON + extracted images.

Usage:
    uv run --with pymupdf python scripts/parse_pdf.py <path-to-pdf> [out_dir]

Output (default out_dir = data/pdf):
    questions.json   list of questions
    img/x<xref>.<ext> images, deduplicated by PDF object id
"""

import hashlib
import json
import re
import sys
from pathlib import Path

import pymupdf

from categorize import categorize

Q_MARK = re.compile(r"^Q(\d+)\.$")
ANSWER = re.compile(r"Respuesta correcta:\s*([A-Z])")
OPTION_START = re.compile(r"^([A-Z])\)\s*(.*)$")
GRAY = 0x808080
RU_COLUMN_X = 300  # option columns: es on the left, ru from x≈304


def spans_of(page):
    for block in page.get_text("dict")["blocks"]:
        if block["type"] != 0:
            continue
        for line in block["lines"]:
            for s in line["spans"]:
                text = s["text"].strip()
                if text:
                    yield {
                        "text": text,
                        "x": s["bbox"][0],
                        "y0": s["bbox"][1],
                        "y1": s["bbox"][3],
                        "size": round(s["size"]),
                        "gray": s["color"] == GRAY,
                    }


def join(lines):
    return re.sub(r"\s+", " ", " ".join(lines)).strip()


def parse(pdf_path: Path, out_dir: Path):
    doc = pymupdf.open(pdf_path)
    img_dir = out_dir / "img"
    img_dir.mkdir(parents=True, exist_ok=True)

    questions = []
    q = None
    state = "idle"  # idle | question | options
    saved = {}

    def new_question(page_no):
        nonlocal q
        q = {
            "number": None, "page": page_no, "es": [], "ru": [],
            "y0": None, "y1": None, "correct": None, "options": [], "images": [],
        }
        questions.append(q)

    for page_no, page in enumerate(doc, start=1):
        spans = sorted(spans_of(page), key=lambda s: (s["y0"], s["x"]))
        for s in spans:
            t = s["text"]
            m = Q_MARK.match(t)
            if m and s["size"] == 14:
                if q is None or q["number"] is not None and state == "options":
                    new_question(page_no)
                q["number"] = int(m.group(1))
                continue
            m = ANSWER.search(t)
            if m:
                q["correct"] = m.group(1)
                state = "options"
                continue
            if t in ("es", "ru") and s["gray"]:
                continue
            if s["size"] == 13 and not s["gray"] and s["x"] < RU_COLUMN_X:
                # question text (Spanish)
                if state != "question":
                    if q is None or state == "options":
                        new_question(page_no)
                    state = "question"
                q["es"].append(t)
                q["y0"] = s["y0"] if q["y0"] is None else q["y0"]
                q["y1"] = s["y1"]
                continue
            if state == "question" and s["gray"]:
                q["ru"].append(t)
                q["y1"] = s["y1"]
                continue
            if state == "options":
                lang = "ru" if s["x"] >= RU_COLUMN_X else "es"
                m = OPTION_START.match(t)
                if m and lang == "es":
                    q["options"].append({"key": m.group(1), "es": [m.group(2)], "ru": []})
                elif m and lang == "ru":
                    opt = next((o for o in q["options"] if o["key"] == m.group(1)), None)
                    if opt is None:
                        opt = {"key": m.group(1), "es": [], "ru": []}
                        q["options"].append(opt)
                    opt["ru"].append(m.group(2))
                    opt["_last_ru"] = True
                elif q["options"]:
                    # continuation line: attach to the last option of that column
                    if lang == "es":
                        q["options"][-1]["es"].append(t)
                    else:
                        target = [o for o in q["options"] if o["ru"]]
                        (target[-1] if target else q["options"][-1])["ru"].append(t)

        # images: get_image_info lists each placement with the xref actually drawn there
        # (get_image_rects can report one xref at several places when the PDF reuses it)
        page_qs = [x for x in questions if x["page"] == page_no and x["y0"] is not None]
        for info in page.get_image_info(xrefs=True):
            xref, (_, y0, _, y1) = info["xref"], info["bbox"]
            best, best_overlap = None, 0
            for cand in page_qs:
                overlap = min(y1, cand["y1"] + 40) - max(y0, cand["y0"] - 40)
                if overlap > best_overlap:
                    best, best_overlap = cand, overlap
            if best is None or not xref:
                continue
            if xref not in saved:
                img = doc.extract_image(xref)
                # name by content, so identical pictures stored under different xrefs become one file
                name = f"{hashlib.sha1(img['image']).hexdigest()[:12]}.{img['ext']}"
                (img_dir / name).write_bytes(img["image"])
                saved[xref] = name
            if saved[xref] not in best["images"]:
                best["images"].append(saved[xref])

    out = []
    for x in questions:
        options = [
            {"key": o["key"], "text_es": join(o["es"]), "text_ru": join(o["ru"])}
            for o in x["options"]
        ]
        question_es = join(x["es"])
        image_answer = any(re.match(r"^(La )?[Oo]pción [A-Z]\.?$", o["text_es"]) for o in options)
        out.append({
            "number": str(x["number"]),
            "page": x["page"],
            "question_es": question_es,
            "question_ru": join(x["ru"]),
            "options": options,
            "correct": [x["correct"]] if x["correct"] else [],
            "images": [f"img/{n}" for n in x["images"]],
            "image_answer": image_answer,
            "category": categorize(question_es, " ".join(o["text_es"] for o in options)),
        })

    apply_overrides(out, out_dir / "overrides.json")
    (out_dir / "questions.json").write_text(json.dumps(out, ensure_ascii=False, indent=2))
    return out


def apply_overrides(questions, path: Path):
    """Manual fixes kept apart from the parser: {"<number>": {field: value, "options": {"C": {...}}}}."""
    if not path.exists():
        return
    overrides = json.loads(path.read_text())
    by_number = {q["number"]: q for q in questions}
    for number, patch in overrides.items():
        if number.startswith("_"):
            continue
        q = by_number[number]
        for field, value in patch.items():
            if field == "options":
                for key, opt_patch in value.items():
                    next(o for o in q["options"] if o["key"] == key).update(opt_patch)
            else:
                q[field] = value


def report(qs):
    problems = [
        q["number"] for q in qs
        if not q["correct"] or not q["options"] or not q["question_ru"]
        or any(not o["text_es"] or not o["text_ru"] for o in q["options"])
    ]
    nums = sorted(int(q["number"]) for q in qs if q["number"] != "None")
    missing = sorted(set(range(1, nums[-1] + 1)) - set(nums)) if nums else []
    cats = {}
    for q in qs:
        cats[q["category"]] = cats.get(q["category"], 0) + 1
    print(f"questions: {len(qs)}  with images: {sum(1 for q in qs if q['images'])}"
          f"  image answers: {sum(1 for q in qs if q['image_answer'])}")
    print(f"missing numbers: {missing}")
    print(f"incomplete: {problems}")
    print("categories:", dict(sorted(cats.items(), key=lambda kv: -kv[1])))


if __name__ == "__main__":
    pdf = Path(sys.argv[1])
    out_dir = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).resolve().parent.parent / "data" / "pdf"
    report(parse(pdf, out_dir))
