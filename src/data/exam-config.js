// Official exam settings per course (credit units decide length and time).
// perTest = questions in one test; minutes = time limit. Courses not listed
// use the defaults: all questions of the chosen level and a time she sets.
export const EXAM = {
  PCR114: { units: 3, minutes: 90, perTest: 100 },
  INR112: { units: 2, minutes: 60, perTest: 70 },
  INR122: { units: 2, minutes: 60, perTest: 70 },
  GST102: { units: 2, minutes: 60, perTest: 70 },
  GST104: { units: 2, minutes: 60, perTest: 70 },
};

export function formatMinutes(m) {
  const h = Math.floor(m / 60), r = m % 60;
  return [h && `${h} hr`, r && `${r} min`].filter(Boolean).join(" ");
}
