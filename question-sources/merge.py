import json, sys, collections
D, out = sys.argv[1], sys.argv[2]
L = {"e": "easy", "m": "medium", "h": "hard"}
qs, seen = [], set()
for m in range(1, 6):
    for d, q, opts, ex in json.load(open(f"{D}/q_m{m}.json", encoding="utf-8")):
        key = q.strip().lower()
        assert key not in seen, "duplicate: " + q
        seen.add(key)
        assert len(opts) == 4 and len(set(o.lower() for o in opts)) == 4, "bad options: " + q
        qs.append({"difficulty": L[d], "question": q, "options": opts, "answer": 0, "explanation": ex})
print(collections.Counter(q["difficulty"] for q in qs), len(qs))
json.dump({"code": "INR112", "title": "Introduction to Law and Diplomacy in Pre-Colonial Africa", "questions": qs},
          open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
