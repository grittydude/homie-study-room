import { useEffect, useMemo, useState } from "react";
import { courses, summaries } from "./data/index.js";
import { EXAM, formatMinutes } from "./data/exam-config.js";
import Splash, { SITE_NAME } from "./Splash.jsx";
import { startAmbient, stopAmbient, setAmbientVolume } from "./ambient.js";

const SOUNDS = [["pads", "Soft pads"], ["piano", "Piano"]];

const LEVELS = ["easy", "medium", "hard", "mixed"];
const MIXED_COUNT = 80; // mixed tests draw this many questions from all levels
const SESSION_KEY = "cbt-session";

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Shuffle options too, remapping the correct answer index.
function prepare(questions) {
  return shuffle(questions).map((q) => {
    const order = shuffle(q.options.map((_, i) => i));
    return { ...q, options: order.map((i) => q.options[i]), answer: order.indexOf(q.answer) };
  });
}

// Storage can be unavailable on some hosts; never let it crash the app.
const store = {
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
  remove(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};

function getSession() {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY)); } catch { return null; }
}

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

// Study streak: consecutive days with at least one finished test.
function getStreak() {
  try {
    const s = JSON.parse(localStorage.getItem("cbt-streak")) || { last: "", count: 0 };
    const y = new Date(); y.setDate(y.getDate() - 1);
    const yesterday = `${y.getFullYear()}-${y.getMonth() + 1}-${y.getDate()}`;
    return s.last === today() || s.last === yesterday ? s : { last: s.last, count: 0 };
  } catch { return { last: "", count: 0 }; }
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function getHistory() {
  try { return JSON.parse(localStorage.getItem("cbt-history") || "[]"); } catch { return []; }
}

export default function App() {
  // A test in progress is saved in the browser; the home screen offers to resume it.
  const [saved] = useState(getSession);
  const [screen, setScreen] = useState("home");
  const [course, setCourse] = useState(saved?.course || courses[0]?.code || "");
  const [level, setLevel] = useState(saved?.level || "easy");
  const [minutes, setMinutes] = useState(saved?.minutes ?? 60);
  const [quiz, setQuiz] = useState(saved?.quiz || []);
  const [answers, setAnswers] = useState(saved?.answers || {});
  const [current, setCurrent] = useState(saved?.current || 0);
  const [timeLeft, setTimeLeft] = useState(saved?.timeLeft || 0);
  const [paused, setPaused] = useState(null);
  // The love note shows every time the site is opened or refreshed.
  const [splash, setSplash] = useState(true);
  const [history, setHistory] = useState(getHistory);
  const [streak, setStreak] = useState(getStreak);
  // Focus music: off by default; mode and volume are remembered.
  const [music, setMusic] = useState(() => {
    try {
      const saved = { mode: "pads", volume: 0.5, ...JSON.parse(localStorage.getItem("cbt-music")) };
      if (!["pads", "piano"].includes(saved.mode)) saved.mode = "pads";
      return { ...saved, on: false };
    }
    catch { return { mode: "pads", volume: 0.5, on: false }; }
  });
  const [musicOpen, setMusicOpen] = useState(false);

  function updateMusic(next) {
    const m = { ...music, ...next };
    if (m.on && (!music.on || m.mode !== music.mode)) {
      if (!startAmbient(m.mode, m.volume * 0.6)) m.on = false;
    } else if (!m.on && music.on) stopAmbient();
    else if (m.on && m.volume !== music.volume) setAmbientVolume(m.volume * 0.6);
    setMusic(m);
    store.set("cbt-music", JSON.stringify({ mode: m.mode, volume: m.volume }));
  }

  useEffect(() => {
    if (screen !== "quiz" && music.on) { stopAmbient(); setMusic((m) => ({ ...m, on: false })); }
  }, [screen]); // eslint-disable-line react-hooks/exhaustive-deps
  const [confirming, setConfirming] = useState(false);

  const selected = courses.find((c) => c.code === course);
  const pool = useMemo(
    () => (selected ? selected.questions.filter((q) => level === "mixed" || q.difficulty === level) : []),
    [selected, level]
  );

  useEffect(() => {
    if (screen !== "quiz") return;
    store.set(SESSION_KEY, JSON.stringify({ course, level, minutes, quiz, answers, current, timeLeft }));
  }, [screen, course, level, minutes, quiz, answers, current, timeLeft]);

  useEffect(() => {
    if (screen === "home") setPaused(getSession());
  }, [screen]);

  function resume() {
    const s = getSession();
    if (!s) return;
    setCourse(s.course); setLevel(s.level); setMinutes(s.minutes); setQuiz(s.quiz);
    setAnswers(s.answers); setCurrent(s.current); setTimeLeft(s.timeLeft);
    setScreen("quiz");
  }

  function discard() {
    store.remove(SESSION_KEY);
    setPaused(null);
  }

  // Official settings for this course, if configured; otherwise defaults.
  const exam = EXAM[course];
  const testSize = Math.min(pool.length, exam ? exam.perTest : level === "mixed" ? MIXED_COUNT : pool.length);
  const testMinutes = exam ? exam.minutes : minutes;

  function start() {
    const questions = prepare(pool);
    setMinutes(testMinutes);
    setQuiz(questions.slice(0, testSize));
    setAnswers({});
    setCurrent(0);
    setTimeLeft(testMinutes * 60);
    setScreen("quiz");
  }

  function submit() {
    const score = quiz.filter((q, i) => answers[i] === q.answer).length;
    const entry = { course, level, score, total: quiz.length, date: new Date().toLocaleString() };
    const next = [entry, ...history].slice(0, 30);
    setHistory(next);
    store.set("cbt-history", JSON.stringify(next));
    store.remove(SESSION_KEY);
    if (streak.last !== today()) {
      const s = { last: today(), count: streak.count + 1 };
      setStreak(s);
      store.set("cbt-streak", JSON.stringify(s));
    }
    setScreen("result");
  }

  useEffect(() => {
    if (screen !== "quiz" || minutes === 0) return;
    if (timeLeft <= 0) { submit(); return; }
    const t = setTimeout(() => setTimeLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [screen, timeLeft]); // eslint-disable-line react-hooks/exhaustive-deps

  const notes = summaries[course];

  if (splash) {
    return <Splash onEnter={() => setSplash(false)} />;
  }

  if (screen === "notes") {
    return (
      <div className="container">
        <button onClick={() => setScreen("home")}>&larr; Back</button>
        <h1>{course} study notes</h1>
        <p className="muted">Open a module to read its summary. These notes are optional.</p>
        {notes.map((m, i) => (
          <details key={i} className="card module">
            <summary>{m.title}</summary>
            {m.intro && <p className="intro">{m.intro}</p>}
            {m.units.map((u, j) => (
              <div key={j} className="unit">
                <h4>{u.title}</h4>
                {u.overview && <p className="overview">{u.overview}</p>}
                <ul>{u.points.map((p, k) => <li key={k}>{p}</li>)}</ul>
                {u.terms?.length > 0 && (
                  <div className="terms">
                    <b>Key terms</b>
                    <dl>{u.terms.map(([t, d], k) => <div key={k}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>
                  </div>
                )}
                {u.tip && <p className="tip"><b>Exam tip:</b> {u.tip}</p>}
              </div>
            ))}
          </details>
        ))}
        <button className="primary wide" onClick={() => setScreen("home")}>Done reading: set up my test</button>
      </div>
    );
  }

  if (screen === "home") {
    return (
      <div className="container">
        <div className="hello">
          <small>{greeting()}</small>
          <h1>Homie <span className="heart">♥</span></h1>
          <p className="muted">{SITE_NAME}</p>
        </div>
        <div className="stats">
          <div className="stat">
            <b>{streak.count}</b><span>day streak</span>
            <div className="bar"><i style={{ width: `${Math.min(streak.count, 7) / 7 * 100}%` }} /></div>
          </div>
          <div className="stat"><b>{history.length}</b><span>tests taken</span></div>
          <div className="stat">
            <b>{history.length ? Math.max(...history.map((h) => Math.round((h.score / h.total) * 100))) : 0}%</b>
            <span>best score</span>
          </div>
        </div>
        {paused && (
          <div className="card resume">
            <h3>Test in progress</h3>
            <p>{paused.course} · {paused.level} · {Object.keys(paused.answers).length} of {paused.quiz.length} answered
              {paused.minutes > 0 && ` · ${Math.ceil(paused.timeLeft / 60)} min left`}</p>
            <div className="nav">
              <button onClick={discard}>Discard</button>
              <button className="primary" onClick={resume}>Resume test</button>
            </div>
          </div>
        )}
        <div className="card">
          <label>Course
            <select value={course} onChange={(e) => setCourse(e.target.value)}>
              {courses.map((c) => <option key={c.code} value={c.code}>{c.code} — {c.title}</option>)}
            </select>
          </label>
          <label>Difficulty</label>
          <div className="chips">
            {LEVELS.map((l) => (
              <button key={l} className={`chip ${level === l ? "active" : ""}`} onClick={() => setLevel(l)}>{l}</button>
            ))}
          </div>
          {exam ? (
            <div className="exam-info">
              <span><b>{exam.units}</b> credit units</span>
              <span><b>{formatMinutes(exam.minutes)}</b> time limit</span>
            </div>
          ) : (
          <label>Time limit in minutes (0 = no timer)
            <input type="number" min="0" value={minutes} onChange={(e) => setMinutes(+e.target.value)} />
          </label>
          )}
          <p className="muted">
            {testSize} questions in this test.
          </p>
          <div className="nav">
            {notes ? <button onClick={() => { window.scrollTo(0, 0); setScreen("notes"); }}>Read study notes (optional)</button> : <span />}
            <button className="primary" disabled={!pool.length || !!paused} onClick={start}>Start test</button>
          </div>
          {paused && <p className="muted">Finish or discard your saved test first.</p>}
        </div>
        {history.length > 0 && (
          <div className="card">
            <h3>Recent scores</h3>
            {history.map((h, i) => (
              <div key={i} className="history-row">
                <span>{h.course} · {h.level}</span>
                <b>{h.score}/{h.total} ({Math.round((h.score / h.total) * 100)}%)</b>
                <span className="muted">{h.date}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (screen === "quiz") {
    const q = quiz[current];
    const mm = String(Math.floor(timeLeft / 60)).padStart(2, "0");
    const ss = String(timeLeft % 60).padStart(2, "0");
    return (
      <div className="container">
        <div className="topbar">
          <span>{course} · Question {current + 1} of {quiz.length}</span>
          <span className="topbar-right">
            <button className={`music-btn ${music.on ? "on" : ""}`} onClick={() => setMusicOpen(!musicOpen)}
              aria-label="Focus music" aria-expanded={musicOpen}>
              <span className="eq" aria-hidden="true"><i /><i /><i /></span>{music.on ? "Playing" : "Music"}
            </button>
            {minutes > 0 && <span className={`timer ${timeLeft < 60 ? "low" : ""}`}>{mm}:{ss}</span>}
          </span>
        </div>
        {musicOpen && (
          <div className="card music-panel">
            <div className="music-row">
              <b>Focus music</b>
              <button className={music.on ? "primary" : ""} onClick={() => updateMusic({ on: !music.on })}>
                {music.on ? "Pause" : "Play"}
              </button>
            </div>
            <div className="chips">
              {SOUNDS.map(([id, name]) => (
                <button key={id} className={`chip ${music.mode === id ? "active" : ""}`}
                  onClick={() => updateMusic({ mode: id, on: true })}>{name}</button>
              ))}
            </div>
            <label className="vol">Volume
              <input type="range" min="0" max="1" step="0.05" value={music.volume}
                onChange={(e) => updateMusic({ volume: +e.target.value })} />
            </label>
          </div>
        )}
        <div className="progress"><i style={{ width: `${((current + 1) / quiz.length) * 100}%` }} /></div>
        <div className="card">
          <span className={`badge ${q.difficulty}`}>{q.difficulty}</span>
          <h2>{q.question}</h2>
          {q.options.map((opt, i) => {
            const picked = answers[current];
            const answered = picked !== undefined;
            let cls = "";
            if (answered && i === q.answer) cls = "correct";
            else if (answered && i === picked) cls = "incorrect";
            return (
              <button key={i} className={`option ${cls}`} disabled={answered}
                onClick={() => setAnswers({ ...answers, [current]: i })}>
                <b>{"ABCD"[i]}.</b> {opt}
              </button>
            );
          })}
          {answers[current] !== undefined && q.explanation && (
            <p className={`feedback ${answers[current] === q.answer ? "pass" : "fail"}`}>
              {answers[current] === q.answer ? "Correct! " : "Wrong. "}{q.explanation}
            </p>
          )}
          <div className="nav">
            <button disabled={current === 0} onClick={() => setCurrent(current - 1)}>Previous</button>
            <div className="nav-right">
              {current < quiz.length - 1 && answers[current] === undefined &&
                <button onClick={() => setCurrent(current + 1)}>Skip</button>}
              {current < quiz.length - 1
                ? answers[current] !== undefined && <button className="primary" onClick={() => setCurrent(current + 1)}>Next</button>
                : <button className="primary" onClick={() => setConfirming(true)}>Submit</button>}
            </div>
          </div>
        </div>
        <div className="grid">
          {quiz.map((_, i) => (
            <button key={i} className={`cell ${answers[i] !== undefined ? "done" : ""} ${i === current ? "now" : ""}`}
              onClick={() => setCurrent(i)}>{i + 1}</button>
          ))}
        </div>
        <div className="nav">
          <button onClick={() => setScreen("home")}>Save &amp; exit</button>
          <button className="primary" onClick={() => setConfirming(true)}>Submit test</button>
        </div>
        {confirming && (
          <div className="overlay">
            <div className="card center">
              <h3>Submit test?</h3>
              <p>You answered {Object.keys(answers).length} of {quiz.length} questions.
                {Object.keys(answers).length < quiz.length && " Skipped questions count as wrong."}</p>
              <div className="nav">
                <button onClick={() => setConfirming(false)}>Go back</button>
                <button className="primary" onClick={() => { setConfirming(false); submit(); }}>Yes, submit</button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  const score = quiz.filter((q, i) => answers[i] === q.answer).length;
  const pct = Math.round((score / quiz.length) * 100);
  return (
    <div className="container">
      <div className="card center">
        <div className="score-ring" style={{ background: `conic-gradient(${pct >= 50 ? "var(--mint)" : "var(--coral)"} ${pct * 3.6}deg, var(--line) 0)` }}>
          <div><b>{score}/{quiz.length}</b></div>
        </div>
        <p className={`pct ${pct >= 50 ? "pass" : "fail"}`}>{pct}%</p>
        <button className="primary" onClick={() => setScreen("home")}>Back to home</button>
      </div>
      <h3>Review</h3>
      {quiz.map((q, i) => {
        const ok = answers[i] === q.answer;
        return (
          <div key={i} className={`card review ${ok ? "right" : "wrong"}`}>
            <p><b>{i + 1}. {q.question}</b></p>
            <p>Your answer: {answers[i] !== undefined ? q.options[answers[i]] : "— not answered —"}</p>
            {!ok && <p>Correct answer: <b>{q.options[q.answer]}</b></p>}
            {q.explanation && <p className="muted">{q.explanation}</p>}
          </div>
        );
      })}
    </div>
  );
}
