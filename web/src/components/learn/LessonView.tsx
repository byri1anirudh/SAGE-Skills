"use client";

import { EXERCISE_LABELS } from "@skillsetu/content";
import { canCheck, writingMeter, type GradeResult, type LessonSession } from "@skillsetu/engine";
import { Icon } from "@/components/Icon";
import { Mayu } from "@/components/Mayu";

const PRAISE = ["Nicely done!", "Excellent!", "You nailed it!", "Spot on!", "Great job!"];

export function LessonView({
  session,
  hearts,
  sheet,
  reveal,
  onAnswer,
  onCheck,
  onContinue,
  onQuit,
}: {
  session: LessonSession;
  hearts: number;
  reveal?: { mcqIndex?: number; spotId?: string } | null;
  sheet: { ok: boolean; grade: GradeResult; explain: string } | null;
  onAnswer: (answer: number | string | string[] | null) => void;
  onCheck: () => void;
  onContinue: () => void;
  onQuit: () => void;
}) {
  const exercise = session.queue[0];
  if (!exercise) return null;
  const pct = Math.min(100, (session.correct / session.total) * 100);
  const label = EXERCISE_LABELS[exercise.type];
  const ready = canCheck(session);
  const praise = PRAISE[session.correct % PRAISE.length] ?? PRAISE[0];

  return (
    <div className="screen" id="lessonScreen" data-testid="lesson-screen">
      <div className="statusbar" />
      <div className="lesson-top">
        <button className="x" onClick={onQuit} aria-label="Quit lesson" data-testid="quit-lesson">
          <Icon name="close" size={24} />
        </button>
        <div className="prog" aria-hidden>
          <i style={{ width: `${pct}%` }} />
        </div>
        <div className={`stat hearts ${sheet && !sheet.ok ? "heart-lost" : ""}`} id="lessonHearts">
          <Icon name="heart" size={26} />
          <span data-testid="lesson-hearts">{hearts}</span>
        </div>
      </div>
      <div className="scroll">
        <div className={`ex ${session.checked ? "locked" : ""} ${sheet?.ok ? "popok" : ""} ${sheet && !sheet.ok ? "shake" : ""}`} data-type={exercise.type} data-testid={`exercise-${exercise.type}`}>
          <div className="ex-type">
            <Icon name={label.icon} size={16} /> {label.label}
            {session.tries[exercise.id] ? <span style={{ color: "var(--orange)" }}> · Try again</span> : null}
          </div>
          <ExerciseBody session={session} reveal={reveal} onAnswer={onAnswer} />
        </div>
      </div>
      <div className="lesson-foot" id="foot" style={{ visibility: sheet ? "hidden" : "visible" }}>
        <button className="btn green" id="checkBtn" data-testid="check" disabled={!ready} onClick={onCheck}>
          Check
        </button>
      </div>
      {sheet ? (
        <div className={`sheet ${sheet.ok ? "ok" : "no"}`} data-testid={sheet.ok ? "sheet-correct" : "sheet-wrong"}>
          <h3>
            <span className="ic">
              <Icon name={sheet.ok ? "check" : "close"} size={22} color={sheet.ok ? "#58CC02" : "#FF4B4B"} />
            </span>
            {sheet.ok ? praise : sheet.grade.writing ? "Not quite there yet" : "Not quite"}
          </h3>
          <p>
            {!sheet.ok ? (
              <b>
                {sheet.grade.writing ? "" : "Correct answer: "}
                {sheet.grade.right}
              </b>
            ) : null}
            {sheet.explain}
          </p>
          <button className={`btn ${sheet.ok ? "green" : "red"}`} data-testid="continue" onClick={onContinue}>
            Continue
          </button>
        </div>
      ) : null}
    </div>
  );
}

function ExerciseBody({
  session,
  reveal,
  onAnswer,
}: {
  session: LessonSession;
  reveal?: { mcqIndex?: number; spotId?: string } | null;
  onAnswer: (answer: number | string | string[] | null) => void;
}) {
  const exercise = session.queue[0]!;
  const answer = session.answer;
  if (exercise.type === "mcq") {
    return (
      <>
        <div className="speech">
          <Mayu mood="think" size={80} />
          <div className="bubble">{exercise.prompt}</div>
        </div>
        <div className="options">
          {(exercise.options ?? []).map((option, index) => {
            const picked = answer === index;
            const show = session.checked;
            const correctIndex = typeof reveal?.mcqIndex === "number" ? reveal.mcqIndex : exercise.answer;
            const correct = show && index === correctIndex;
            const wrong = show && picked && index !== correctIndex;
            return (
              <button
                key={option}
                className={`card ${picked && !show ? "selected" : ""} ${correct ? "correct" : ""} ${wrong ? "wrong" : ""}`}
                disabled={session.checked}
                data-testid={`option-${index}`}
                onClick={() => onAnswer(index)}
              >
                <span className="k">{index + 1}</span>
                <b>{option}</b>
              </button>
            );
          })}
        </div>
      </>
    );
  }
  if (exercise.type === "fill") {
    const picked = typeof answer === "string" ? answer : "";
    return (
      <>
        <h2>{exercise.prompt}</h2>
        <div className="sentence">
          {exercise.before}{" "}
          <span className={`blank ${picked ? "filled" : ""}`}>
            {picked ? (
              <button className="chip" onClick={() => onAnswer(null)}>
                {picked}
              </button>
            ) : (
              "\u00a0"
            )}
          </span>{" "}
          {exercise.after}
        </div>
        <div className="bank">
          {(exercise.chips ?? []).map((chip) => (
            <button key={chip} className={`chip ${picked === chip ? "used" : ""}`} data-testid={`chip-${chip}`} onClick={() => onAnswer(chip)}>
              {chip}
            </button>
          ))}
        </div>
      </>
    );
  }
  if (exercise.type === "order") {
    const placed = Array.isArray(answer) ? answer : [];
    const bank = session.shuffled ?? [];
    return (
      <>
        <h2>{exercise.prompt}</h2>
        <div className="slots">
          {(exercise.items ?? []).map((_, index) => (
            <div key={index} className={`slot funnel ${placed[index] ? "filled" : ""}`} style={{ width: `${100 - index * 7}%` }}>
              <span className="n">{index + 1}</span>
              {placed[index] ? (
                <button
                  className="chip"
                  onClick={() => onAnswer(placed.filter((_, itemIndex) => itemIndex !== index))}
                >
                  {placed[index]}
                </button>
              ) : null}
            </div>
          ))}
        </div>
        <div className="bank">
          {bank.map((item) => (
            <button
              key={item}
              className={`chip ${placed.includes(item) ? "used" : ""}`}
              data-testid={`order-${item}`}
              onClick={() => {
                if (placed.includes(item) || placed.length >= (exercise.items?.length ?? 0)) return;
                onAnswer([...placed, item]);
              }}
            >
              {item}
            </button>
          ))}
        </div>
      </>
    );
  }
  if (exercise.type === "spot") {
    const picked = typeof answer === "string" ? answer : "";
    const cls = (id: string) => {
      if (!session.checked) return picked === id ? "selected" : "";
      if (id === (reveal?.spotId ?? exercise.correct)) return "correct";
      if (id === picked) return "wrong";
      return "";
    };
    return (
      <>
        <h2>{exercise.prompt}</h2>
        <div className="ig">
          <div className="ig-head">
            <div className="ig-ava">
              <i />
            </div>
            <div>
              chennaibakes<small>Sponsored</small>
            </div>
            <span style={{ marginLeft: "auto", color: "var(--muted)" }}>•••</span>
          </div>
          <div className="ig-photo">
            <button className={`hs photo-hs ${cls("photo")}`} aria-label="Product photo" data-testid="spot-photo" onClick={() => onAnswer("photo")}>
              🎂
            </button>
            <button className={`hs offer ${cls("headline")}`} data-testid="spot-headline" onClick={() => onAnswer("headline")}>
              Weekend Special: 20% off all cakes
            </button>
          </div>
          <button className={`hs ig-cta ${cls("cta")}`} data-testid="spot-cta" onClick={() => onAnswer("cta")}>
            <span>Order Now</span>
            <span>›</span>
          </button>
          <div className="ig-acts">♡ 💬 ➤</div>
          <div className="ig-body">
            <div style={{ padding: "0 6px", fontWeight: 800 }}>1,248 likes</div>
            <button className={`hs ${cls("caption")}`} data-testid="spot-caption" onClick={() => onAnswer("caption")}>
              <b>chennaibakes</b> Freshly baked eggless cakes, delivered across Chennai 🎂 Tap the link in this caption to order 👉 www.chennaibakes.in/order
            </button>
            <button className={`hs ${cls("tags")}`} data-testid="spot-tags" style={{ color: "#00376B" }} onClick={() => onAnswer("tags")}>
              #ChennaiFood #EgglessCakes #TNagar
            </button>
          </div>
        </div>
        <div className="tap-hint">Tap the part of the post that has the mistake</div>
      </>
    );
  }
  const draft = typeof answer === "string" ? answer : "";
  const meter = writingMeter(exercise, draft);
  const toneClass = meter.tone === "bad" ? "bad" : meter.tone === "warn" ? "warn" : meter.tone === "ok" ? "ok" : "";
  return (
    <>
      <h2>{exercise.prompt}</h2>
      {exercise.type === "headline" ? (
        <div className="ad-preview">
          <small>
            <span className="sp">Sponsored</span>
          </small>
          <small>{exercise.domain}</small>
          <div className="h">
            <span id="pvH">{meter.preview || <span className="ph">Your headline</span>}</span> | {exercise.brand}
          </div>
          <div className="dsc">{exercise.desc}</div>
        </div>
      ) : (
        <div className="serp">
          <small>{exercise.url}</small>
          <div className="h" id="pvH">
            {meter.preview || <span className="ph">Your page title appears here</span>}
          </div>
          <div className="dsc">{exercise.desc}</div>
        </div>
      )}
      <textarea
        className="write"
        id="wInput"
        rows={2}
        maxLength={exercise.type === "headline" ? 45 : 90}
        placeholder={exercise.type === "headline" ? "Type your headline…" : "Type your title tag…"}
        data-testid="write"
        value={draft}
        onChange={(event) => onAnswer(event.target.value.trim() ? event.target.value : null)}
      />
      <div className="counter">
        <span>{exercise.type === "meta" ? meter.label : "Characters"}</span>
        <div className="meter">
          <i style={{ width: `${meter.width}%`, background: meter.tone === "bad" ? "var(--red)" : meter.tone === "warn" ? "var(--orange)" : "var(--green)" }} />
        </div>
        <b className={toneClass}>
          {meter.length}/{meter.max}
        </b>
      </div>
      <ul className="rules" id="rules">
        {meter.rules.map((rule) => (
          <li key={rule.txt} className={meter.length === 0 ? "" : rule.ok ? "ok" : rule.req ? "bad" : ""}>
            <span className="d">{meter.length && rule.ok ? "✓" : meter.length && rule.req ? "!" : "•"}</span>
            {rule.txt}
          </li>
        ))}
      </ul>
    </>
  );
}
