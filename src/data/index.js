// Every .json file in this folder becomes a course automatically.
// Just drop a new file in (e.g. GST101.json) - no code changes needed.
const files = import.meta.glob("./*.json", { eager: true });
export const courses = Object.values(files)
  .map((m) => m.default)
  .sort((a, b) => a.code.localeCompare(b.code));

// Optional study notes: summaries/<CODE>.json, keyed by course code.
const summaryFiles = import.meta.glob("./summaries/*.json", { eager: true });
export const summaries = Object.fromEntries(
  Object.values(summaryFiles).map((m) => [m.default.code, m.default.modules])
);
