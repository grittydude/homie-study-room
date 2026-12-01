# Prompt for generating a course question bank

Attach the course PDF (and past questions, if you have them) to Claude, then paste this prompt.
Replace COURSE_CODE and COURSE_TITLE. Save the reply as `src/data/COURSE_CODE.json`.

---

From the attached course material (and past questions), write 50 multiple-choice questions
for COURSE_CODE (COURSE_TITLE) in the style of a National Open University (NOUN) CBT exam.

- 17 easy (definitions, direct recall), 17 medium (understanding, applying a concept), 16 hard (multi-step reasoning, calculations, comparing concepts)
- Each question has exactly 4 options and only one correct answer
- Cover every module/unit of the material, not just the first chapters
- Each question gets a one-sentence explanation that points to the relevant unit
- Use only facts from the material

Reply with ONLY valid JSON in this exact format, with no other text:

{
  "code": "COURSE_CODE",
  "title": "COURSE_TITLE",
  "questions": [
    { "difficulty": "easy", "question": "...", "options": ["...", "...", "...", "..."], "answer": 0, "explanation": "..." }
  ]
}

"answer" is the index (0-3) of the correct option in "options".
