"""Build a course from module files <CODE>_m1.json, <CODE>_m2.json, ...
Each module file: {"questions": [[level e/m/h, question, [correct, wrong, wrong, wrong], explanation]], "notes": {module notes}}
Usage: python build_course.py <src_dir> <CODE> "<Title>" <project_dir> [questions_per_level, default 80]"""
import json, sys, glob, collections, os, re
src, code, title, proj = sys.argv[1:5]
L = {"e": "easy", "m": "medium", "h": "hard"}
files = sorted(glob.glob(f"{src}/{code}_m*.json"), key=lambda f: int(re.search(r"_m(\d+)", f).group(1)))
qs, seen, notes = [], set(), []
for f in files:
    d = json.load(open(f, encoding="utf-8"))
    notes.append(d["notes"])
    for lvl, q, opts, ex in d["questions"]:
        k = (q.strip() + "|" + opts[0].strip()).lower()
        assert k not in seen, "duplicate: " + q
        seen.add(k)
        assert len(opts) == 4 and len({o.strip().lower() for o in opts}) == 4, "bad options: " + q
        qs.append({"difficulty": L[lvl], "question": q, "options": opts, "answer": 0, "explanation": ex})
c = collections.Counter(q["difficulty"] for q in qs)
print(code, dict(c), "total", len(qs), "| modules", len(notes), "units", sum(len(m["units"]) for m in notes))
PER = int(sys.argv[5]) if len(sys.argv) > 5 else 80
assert c == {"easy": PER, "medium": PER, "hard": PER}, f"need {PER} per level"
json.dump({"code": code, "title": title, "questions": qs}, open(f"{proj}/src/data/{code}.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
json.dump({"code": code, "modules": notes}, open(f"{proj}/src/data/summaries/{code}.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
os.makedirs(f"{proj}/question-sources/{code}", exist_ok=True)
for f in files:
    open(f"{proj}/question-sources/{code}/{os.path.basename(f)}", "w", encoding="utf-8").write(open(f, encoding="utf-8").read())
