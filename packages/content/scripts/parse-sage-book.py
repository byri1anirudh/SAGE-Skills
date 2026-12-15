#!/usr/bin/env python3
"""Turn the SAGE course text extract into a lesson pack. Source file is not rewritten."""
import json
import re
from pathlib import Path

TEXT = Path("/tmp/sage-book.txt").read_text(encoding="utf-8", errors="replace")
LINES = TEXT.splitlines()

EXPECTED = [
    "1.1","1.2","1.3","1.4","2.1","2.2","2.3","3.1","3.2","3.3","3.4","3.5","3.6",
    "4.1","4.2","4.3","5.1","5.2","5.3","5.4","5.5","5.6","6.1","6.2","6.3","6.4","6.5",
    "7.1","7.2","7.3","8.1","8.2","8.3","8.4","8.5","9.1","9.2","9.3","9.4","9.5",
    "10.1","10.2","10.3","11.1","11.2","11.3","11.4","11.5","12.1","12.2",
    "13.1","13.2","13.3","14.1","14.2","15.1","15.2","15.3","15.4","15.5","15.6",
    "16.1","16.2","16.3","17.1","17.2","17.3",
]
MODULE_TITLES = {
    1: "Marketing and digital marketing basics",
    2: "Websites and landing pages",
    3: "Search engine optimisation",
    4: "Content marketing and copywriting",
    5: "Google Ads",
    6: "YouTube marketing",
    7: "Meta organic",
    8: "Meta Ads",
    9: "LinkedIn, X, WhatsApp, Pinterest and influencers",
    10: "Email and automation",
    11: "Analytics and measurement",
    12: "Conversion rate optimisation",
    13: "E-commerce marketing",
    14: "Affiliate marketing and reputation",
    15: "AI in digital marketing",
    16: "Strategy, budgeting and reporting",
    17: "Career, freelancing and portfolio",
}

def noise(line: str) -> bool:
    s = line.strip().replace("\x0c", "")
    if not s:
        return True
    if s.startswith("Digital Marketing: From Scratch"):
        return True
    if re.fullmatch(r"SAGE", s):
        return True
    if re.search(r"\bSAGE\s*$", s) and len(s) < 80 and not re.match(r"\d", s):
        return True
    if re.match(r"^-- \d+ of \d+ --$", s):
        return True
    return False

def clean_join(parts: list[str]) -> str:
    text = " ".join(p.strip() for p in parts if p.strip())
    text = re.sub(r"\s+", " ", text)
    text = text.replace(" - ", " ").strip(" -")
    return text

starts: list[tuple[int, str, str]] = []
for i, line in enumerate(LINES):
    raw = line.replace("\x0c", "")
    m = re.match(r"^\s*(\d{1,2}\.\d+)\s+(.+\S)\s*$", raw)
    if m and not raw.strip().endswith("."):
        title = m.group(2).strip(" .")
        if len(title) > 8 and "...." not in title and "…" not in title:
            starts.append((i, m.group(1), title))
            continue
    m2 = re.match(r"^\s*(\d{1,2}\.\d+)\s*$", raw)
    if m2:
        prev = []
        j = i - 1
        while j >= 0 and len(prev) < 2:
            if not noise(LINES[j]):
                prev.insert(0, LINES[j].replace("\x0c", "").strip())
                if not prev[0].endswith("-"):
                    break
            j -= 1
        nxt = ""
        k = i + 1
        while k < len(LINES) and noise(LINES[k]):
            k += 1
        if k < len(LINES):
            nxt = LINES[k].replace("\x0c", "").strip()
        title = clean_join(prev + ([nxt] if nxt and len(nxt) < 40 else []))
        if title and "...." not in title:
            starts.append((i, m2.group(1), title))

# Keep the first body occurrence of each id after the contents (line ~300).
chosen: dict[str, tuple[int, str]] = {}
for i, num, title in starts:
    if i < 300:
        continue
    if num not in chosen:
        chosen[num] = (i, title)

ordered = sorted(((num, chosen[num]) for num in EXPECTED if num in chosen), key=lambda item: item[1][0])

def page_near(index: int) -> str:
    window = "\n".join(LINES[index:index + 80])
    found = re.findall(r"From Scratch to Mastery\s+(\d+)", window)
    return found[0] if found else ""

def slice_body(start: int, end: int) -> list[str]:
    out = []
    for line in LINES[start:end]:
        if noise(line):
            continue
        s = line.replace("\x0c", "").strip()
        if re.match(r"^\d{1,2}\.\d+\s*$", s):
            continue
        out.append(s)
    return out

def split_blocks(body: list[str]) -> dict:
    text = "\n".join(body)
    def grab(label: str, nxt: str) -> str:
        m = re.search(label + r"\n(.+?)(?=\n(?:" + nxt + r")|\Z)", text, re.S)
        return re.sub(r"\s+", " ", m.group(1)).strip() if m else ""
    explanation_lines = []
    for line in body:
        if re.match(r"KEY TERMS|HOW TO USE|MINI PROJECT|QUICK RECAP|AI ASSIST|Figure \d", line, re.I):
            break
        if re.match(r"^\d+\.\d+", line):
            continue
        explanation_lines.append(line)
    explanation = re.sub(r"\s+", " ", " ".join(explanation_lines)).strip()
    example = grab(r"HOW TO USE THIS IN REAL LIFE", r"AI ASSIST|MINI PROJECT|QUICK RECAP|KEY TERMS")
    if not example:
        m = re.search(r"Example:[^\n]{0,40}\n(.+?)(?=\n(?:AI ASSIST|MINI PROJECT|QUICK RECAP)|\Z)", text, re.S)
        example = re.sub(r"\s+", " ", m.group(0)).strip() if m else ""
    recap = grab(r"QUICK RECAP", r"MINI PROJECT|KEY TERMS|AI ASSIST|HOW TO USE")
    terms = []
    tm = re.search(r"KEY TERMS\n(.+?)(?=\n(?:HOW TO USE|Figure|Step by step|MINI PROJECT|QUICK RECAP|AI ASSIST)|\Z)", text, re.S)
    if tm:
        chunk = tm.group(1)
        # term then definition on following lines, two-column-ish
        bits = [re.sub(r"\s+", " ", b).strip() for b in re.split(r"\n{2,}", chunk) if b.strip()]
        for bit in bits:
            parts = bit.split("  ")
            if len(parts) >= 2 and len(parts[0]) < 48:
                terms.append({"term": parts[0].strip(), "meaning": " ".join(parts[1:]).strip()})
            elif " " in bit and len(bit) < 400:
                term, _, meaning = bit.partition(" ")
                if meaning and len(term) < 40:
                    terms.append({"term": term.strip(), "meaning": meaning.strip()})
    practice = grab(r"MINI PROJECT[^\n]*", r"QUICK RECAP|KEY TERMS|AI ASSIST")
    return {
        "explanation": explanation[:900],
        "example": example[:500],
        "recap": recap[:500],
        "terms": terms[:6],
        "practice": practice[:400],
    }

INFO = {
    "1.1": "seven-ps",
    "1.2": "poe",
    "1.3": "funnel",
    "1.4": "persona",
    "5.1": "campaign",
    "11.1": "metrics",
}

lessons = []
for idx, (num, (line, title)) in enumerate(ordered):
    end = ordered[idx + 1][1][0] if idx + 1 < len(ordered) else line + 120
    # stop at module quiz if it appears before next section
    for j in range(line, end):
        if "quiz" in LINES[j].lower() and "module" in LINES[j].lower():
            end = j
            break
    blocks = split_blocks(slice_body(line, end))
    questions = []
    # Key-term questions use only this section's own wording.
    meanings = [t for t in blocks["terms"] if t["meaning"] and t["term"]]
    for n, term in enumerate(meanings[:3]):
        options = [term["meaning"][:140]]
        for other in meanings:
            if other["term"] != term["term"]:
                options.append(other["meaning"][:140])
            if len(options) == 4:
                break
        while len(options) < 4:
            options.append("None of the terms in this section.")
        questions.append({
            "id": f"{num}-t{n+1}",
            "type": "mcq",
            "prompt": f"In {num}, which meaning matches “{term['term']}”?",
            "options": options[:4],
            "answer": 0,
            "explain": f"{term['term']}: {term['meaning'][:220]}",
            "source": f"Section {num} key terms, book page {page_near(line) or 'see section'}.",
        })
    if not questions and blocks["recap"]:
        questions.append({
            "id": f"{num}-r1",
            "type": "mcq",
            "prompt": "Which statement is in this section’s quick recap?",
            "options": [
                blocks["recap"][:140],
                "This section says to ignore the customer and only buy ads.",
                "This section says measurement is impossible.",
                "This section says the 4 Ps were abolished.",
            ],
            "answer": 0,
            "explain": blocks["recap"][:300],
            "source": f"Section {num} quick recap, book page {page_near(line) or 'see section'}.",
        })
    lessons.append({
        "id": num,
        "module": int(num.split(".")[0]),
        "title": title,
        "sourcePages": page_near(line),
        "infographic": INFO.get(num, "terms"),
        "explanation": blocks["explanation"],
        "example": blocks["example"] or blocks["recap"][:280],
        "practice": blocks["practice"],
        "terms": blocks["terms"],
        "questions": questions,
        "coverage": "implemented" if blocks["explanation"] and questions else "thin",
    })

# Module quizzes stop before Appendix A so later notes are not treated as questions.
marker = "Model answers for the module quizzes"
body_text = TEXT.split(marker, 1)[0]
appendix = TEXT.split(marker, 1)[-1].split("Appendix B", 1)[0]
quizzes = []
for mod in range(1, 18):
    m = re.search(rf"Module {mod} quiz\n(.*?)(?=\n\s*MODULE |\n\s*PART |\nCapstone|\Z)", body_text, re.S)
    block = m.group(1) if m else ""
    items = re.findall(r"\n\s*(\d+)\.\s+(.+?)(?=\n\s*\d+\.\s|\Z)", block, re.S)
    am = re.search(rf"Module {mod}:.*?\n(.*?)(?=\nModule \d+:|\nAppendix B|\Z)", appendix, re.S)
    answers = {}
    if am:
        for num, body in re.findall(r"\n\s*(\d+)\.\s+(.+?)(?=\n\s*\d+\.\s|\Z)", am.group(1), re.S):
            answers[num] = re.sub(r"\s+", " ", body).strip()
    qs = []
    for num, body in items:
        body = re.sub(r"\s+", " ", body).strip()
        opts = re.findall(r"\(([a-d])\)\s*([^()]+?)(?=\s*\([a-d]\)|$)", body)
        prompt = re.split(r"\([a-d]\)", body)[0].strip()
        ans = answers.get(num, "")
        letter = ""
        lm = re.search(r"\(([a-d])\)", ans)
        if lm:
            letter = lm.group(1)
        if len(prompt) > 280 or prompt.startswith("•"):
            continue
        if len(opts) >= 2 and letter:
            options = [o[1].strip(" .") for o in opts]
            letters = [o[0] for o in opts]
            if letter not in letters:
                continue
            qs.append({
                "id": f"m{mod}-q{num}",
                "type": "mcq",
                "prompt": prompt,
                "options": options,
                "answer": letters.index(letter),
                "explain": ans[:400],
                "source": f"Module {mod} quiz, answer in Appendix A.",
            })
        elif prompt and ans and not opts:
            qs.append({
                "id": f"m{mod}-q{num}",
                "type": "write",
                "prompt": prompt,
                "keywords": [w for w in re.findall(r"[A-Za-z]{5,}", ans)[:4]],
                "explain": ans[:400],
                "source": f"Module {mod} quiz, model answer in Appendix A.",
            })
    quizzes.append({"module": mod, "questions": qs})

missing = [n for n in EXPECTED if n not in chosen]
course = {
    "sourceTitle": "Digital Marketing: From Scratch to Mastery",
    "sourceFile": "Digital_Marketing_Course_SAGE.pdf",
    "edition": "late 2026",
    "note": "Lessons follow the numbered sections of this SAGE course file. Example figures in the book are marked as examples. This pack does not redraw every PDF figure.",
    "lessons": lessons,
    "quizzes": quizzes,
    "missingSections": missing,
}
out = Path("/workspace/packages/content/data/sage-course.json")
out.write_text(json.dumps(course, indent=2), encoding="utf-8")
lines = ["# SAGE course coverage", "", "Source: Digital Marketing: From Scratch to Mastery, late 2026 edition, file Digital_Marketing_Course_SAGE.pdf.", "", "| Section | Title | Book page | Questions | Status |", "| --- | --- | --- | --- | --- |"]
for lesson in lessons:
    lines.append(f"| {lesson['id']} | {lesson['title']} | {lesson['sourcePages'] or 'unparsed'} | {len(lesson['questions'])} | {lesson['coverage']} |")
lines.append("")
lines.append("Module quizzes are the book’s own questions. Open questions keep the Appendix A model answer. Module projects and the capstone are practice briefs in each section’s practice field, not a claim that every slide deliverable is auto-marked.")
lines.append("")
for quiz in quizzes:
    lines.append(f"- Module {quiz['module']} quiz questions parsed: {len(quiz['questions'])}")
if missing:
    lines.append("")
    lines.append("Missing sections: " + ", ".join(missing))
Path("/workspace/apps/mobile/SAGE-COVERAGE.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
print("lessons", len(lessons), "missing", missing)
print("thin", [l["id"] for l in lessons if l["coverage"] != "implemented"])
print("quiz counts", [(q["module"], len(q["questions"])) for q in quizzes])
print("sample", lessons[0]["title"], lessons[0]["sourcePages"], lessons[0]["explanation"][:180])
