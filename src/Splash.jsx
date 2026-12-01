import { useEffect, useState } from "react";

// Change these to make it yours.
export const SITE_NAME = "Favvysmiles's Study Room";
const SIGNED_BY = "Yours, always";

const LINES = [
  "Hey Favvysmiles,",
  "I built this little place just for you.",
  "Every question, every note, every line of it was made thinking of you: your late nights, your tired eyes, and that brilliant mind I'm always proud of.",
  "I can't sit the exam for you, but I can sit beside you in every question here.",
  "So whenever it gets hard, remember: someone believes in you completely. I'm not going anywhere.",
];

export default function Splash({ onEnter }) {
  const [shown, setShown] = useState(0);

  // Reveal the message one line at a time.
  useEffect(() => {
    if (shown >= LINES.length) return;
    const t = setTimeout(() => setShown((n) => n + 1), shown === 0 ? 600 : 1700);
    return () => clearTimeout(t);
  }, [shown]);

  const done = shown >= LINES.length;

  return (
    <div className="splash">
      <div className="hearts" aria-hidden="true">
        {Array.from({ length: 18 }, (_, i) => (
          <span key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 6) * 1.3}s`, fontSize: `${14 + (i % 4) * 8}px` }}>♥</span>
        ))}
      </div>
      <div className="splash-card">
        <div className="big-heart">♥</div>
        <h1>{SITE_NAME}</h1>
        {LINES.slice(0, shown).map((l, i) => (
          <p key={i} className={`line ${i === 0 ? "greet" : ""}`}>{l}</p>
        ))}
        {done && (
          <>
            <p className="line sign">{SIGNED_BY} ♥</p>
            <button className="enter" onClick={onEnter}>Let's study, I've got you ♥</button>
          </>
        )}
        {!done && <button className="skip" onClick={() => setShown(LINES.length)}>Show all</button>}
      </div>
    </div>
  );
}
