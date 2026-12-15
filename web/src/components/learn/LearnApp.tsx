"use client";

import { useEffect, useMemo, useState } from "react";
import {
  buildLesson,
  dailyChallengeExercises,
  drillExercises,
  exerciseById,
  goalXp,
  listLessons,
  pack,
  reviewExercises,
  type Exercise,
} from "@skillsetu/content";
import {
  canCheck,
  checkSession,
  continueSession,
  createSession,
  heartsAfterMistake,
  heartsCostApplies,
  istDate,
  refillHearts,
  scoreBrief,
  type BriefFeedback,
  type GradeResult,
  type LessonKind,
  type LessonSession,
  type PublicExercise,
} from "@skillsetu/engine";
import { Icon } from "@/components/Icon";
import { Mayu } from "@/components/Mayu";
import { LessonView } from "@/components/learn/LessonView";
import { api, readError, setAccess } from "@/lib/api";
import { ClientBrief, League, PracticeHub, Profile } from "@/components/learn/HubScreens";
import {
  applyBrief,
  demoProgress,
  emptyProgress,
  loadProgress,
  saveProgress,
  settleLesson,
  type LessonSummary,
  type Progress,
} from "@/lib/progress";

const OFFSETS = [0, -48, -76, -48, 0, 48, 76, 48];

type Modal = "quit" | "hearts" | null;
type Tab = "home" | "practice" | "leaderboard" | "profile";
type Reveal = { mcqIndex?: number; spotId?: string };

interface AttemptLog {
  clientId: string;
  kind: LessonKind;
  lessonId: string | null;
  drillType: Exercise["type"] | null;
  attempts: { exerciseId: string; answer: number | string | string[] }[];
  refillAt: number | null;
}

interface RemotePlay {
  sessionId: string;
  kind: LessonKind;
  lessonId: string | null;
  title: string;
  repeat: boolean;
  total: number;
  correct: number;
  exercise: PublicExercise;
  answer: number | string | string[] | null;
  checked: boolean;
  tries: Record<string, number>;
}

interface AccountUser {
  id: string;
  email: string;
  progress: Progress;
  certificates: { code: string; title: string; issuedAt: string }[];
}

interface BoardLearner {
  id: string;
  name: string;
  xp: number;
  streak: number;
  sample: boolean;
}

export function LearnApp() {
  const [progress, setProgress] = useState<Progress | null>(null);
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState({ skill: "dm", goal: "", daily: 0, name: "" });
  const [tab, setTab] = useState<Tab>("home");
  const [openNode, setOpenNode] = useState<string | null>(null);
  const [session, setSession] = useState<LessonSession | null>(null);
  const [sheet, setSheet] = useState<{ ok: boolean; grade: GradeResult; explain: string } | null>(null);
  const [summary, setSummary] = useState<LessonSummary | null>(null);
  const [modal, setModal] = useState<Modal>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [heartsResume, setHeartsResume] = useState(false);
  const [account, setAccount] = useState(false);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [certificates, setCertificates] = useState<{ code: string; title: string; issuedAt: string }[]>([]);
  const [hub, setHub] = useState<null | "brief">(null);
  const [board, setBoard] = useState<BoardLearner[] | null>(null);
  const [remote, setRemote] = useState<RemotePlay | null>(null);
  const [log, setLog] = useState<AttemptLog | null>(null);
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [authMode, setAuthMode] = useState<"register" | "login">("register");
  const [authForm, setAuthForm] = useState({ email: "", password: "", age: false });
  const [authError, setAuthError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    let cancelled = false;
    (async () => {
      const restored = await restoreAccount();
      if (cancelled) return;
      if (restored) {
        setAccount(true);
        setAccountId(restored.id);
        setCertificates(restored.certificates);
        setProgress(restored.progress);
        return;
      }
      let next = loadProgress();
      if (params.get("demo") === "1") next = demoProgress(next);
      if (!next.onboarded && params.get("lesson") === "1") next = { ...next, onboarded: true, name: next.name || "Asha" };
      setProgress(next);
      if (params.get("lesson") === "1") {
        const lesson = listLessons().find((item) => item.id === (params.get("id") ?? "0-0")) ?? listLessons()[0]!;
        const repeat = next.completed.includes(lesson.id);
        setSession(
          createSession({
            kind: "lesson",
            exercises: buildLesson(lesson.unitIndex, lesson.lessonIndex),
            title: lesson.title,
            lessonId: lesson.id,
            repeat,
          }),
        );
        setTab("home");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (progress && !account) saveProgress(progress);
  }, [progress, account]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!account || tab !== "leaderboard") return;
    let cancelled = false;
    void api("/api/leaderboard").then(async (response) => {
      if (!response.ok || cancelled) return;
      const body = (await response.json()) as { learners: BoardLearner[] };
      if (!cancelled) setBoard(body.learners);
    });
    return () => {
      cancelled = true;
    };
  }, [account, tab, progress?.weeklyXp]);

  const play = session ?? (remote ? toViewSession(remote) : null);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (!play || modal) return;
      if (event.key === "Enter" && !event.shiftKey) {
        const target = event.target as HTMLElement;
        if (target.tagName === "TEXTAREA" && event.shiftKey) return;
        event.preventDefault();
        if (sheet) continueLesson();
        else if (canCheck(play)) check();
      }
      if (/^[1-4]$/.test(event.key) && play.queue[0]?.type === "mcq" && !play.checked) {
        if (remote) setRemote({ ...remote, answer: Number(event.key) - 1 });
        else if (session) setSession(withSafeAnswer(session, Number(event.key) - 1));
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const lessons = useMemo(() => listLessons(), []);
  const currentId = progress ? lessons.find((lesson) => !progress.completed.includes(lesson.id))?.id : undefined;

  function ping(message: string) {
    setToast(message);
  }

  async function submitAccount() {
    setAuthError("");
    setBusy(true);
    try {
      const path = authMode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        authMode === "login"
          ? { email: authForm.email, password: authForm.password }
          : {
              email: authForm.email,
              password: authForm.password,
              name: draft.name.trim(),
              goal: draft.goal,
              dailyGoalMin: draft.daily || 10,
              ageConfirmed: authForm.age,
            };
      const response = await fetch(path, {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        setAuthError(await readError(response));
        return;
      }
      const body = (await response.json()) as { accessToken: string; user: AccountUser };
      acceptAccount(body.user, body.accessToken);
    } finally {
      setBusy(false);
    }
  }

  function acceptAccount(user: AccountUser, accessToken: string) {
    setAccess(accessToken);
    setAccount(true);
    setAccountId(user.id);
    setCertificates(user.certificates);
    setProgress(user.progress);
    setAuthError("");
    setStep(0);
    ping(`Welcome${user.progress.name ? `, ${user.progress.name}` : ""}! Your XP is saved on your account.`);
  }

  async function begin(kind: LessonKind, exercises: Exercise[], title: string, lessonId: string | null, repeat = false, drillType?: Exercise["type"]) {
    if (!progress) return;
    if (progress.hearts <= 0 && heartsCostApplies(kind)) {
      setHeartsResume(false);
      setModal("hearts");
      return;
    }
    setSheet(null);
    setSummary(null);
    setReveal(null);
    setOpenNode(null);
    setRemote(null);
    const clientId = `fin_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
    setLog({ clientId, kind, lessonId, drillType: drillType ?? null, attempts: [], refillAt: null });
    setSession(createSession({ kind, exercises, title, lessonId, repeat }));
  }

  async function check() {
    if (!progress || !play || !canCheck(play) || busy) return;
    if (!session || session.answer == null) return;
    const answered = session.answer;
    const outcome = checkSession(session);
    const exerciseId = outcome.exerciseId;
    let hearts = progress.hearts;
    let mistakes = progress.mistakes;
    if (!outcome.grade.ok) {
      hearts = heartsAfterMistake(hearts, session.kind);
      if (!mistakes.includes(exerciseId)) mistakes = [exerciseId, ...mistakes].slice(0, 20);
    } else if (session.kind === "review") {
      mistakes = mistakes.filter((id) => id !== exerciseId);
    }
    setProgress({ ...progress, hearts, heartsUpdatedAt: progress.heartsUpdatedAt, mistakes });
    setSession(outcome.session);
    setLog((current) =>
      current ? { ...current, attempts: [...current.attempts, { exerciseId: outcome.exerciseId, answer: answered }] } : current,
    );
    setSheet({ ok: outcome.grade.ok, grade: outcome.grade, explain: outcome.explain });
  }

  async function persistLog(current: AttemptLog, source: LessonSession, doneHint: boolean) {
    const response = await api("/api/sessions/finish", {
      method: "POST",
      body: JSON.stringify({
        clientId: current.clientId,
        kind: current.kind,
        lessonId: current.lessonId,
        drillType: current.drillType,
        startedAt: source.startedAt,
        refillAt: current.refillAt,
        attempts: current.attempts,
      }),
    });
    if (!response.ok) return { error: await readError(response) };
    const body = (await response.json()) as {
      done: boolean;
      summary?: LessonSummary;
      progress: Progress;
      certificates?: { code: string; title: string; issuedAt: string }[];
    };
    if (doneHint && !body.done) return { error: "That lesson didn't finish on the server" };
    return { body };
  }

  async function continueLesson() {
    if (!play || !progress || !session || busy) return;
    const advanced = continueSession(session);
    if (!advanced.done) {
      setSheet(null);
      setReveal(null);
      setSession(advanced.session);
      if (progress.hearts <= 0 && heartsCostApplies(session.kind)) {
        setHeartsResume(true);
        setModal("hearts");
      }
      return;
    }
    if (!account || !log) {
      const settled = settleLesson(progress, advanced.session);
      setSheet(null);
      setProgress(settled.progress);
      setSummary(settled.summary);
      setSession(null);
      setLog(null);
      return;
    }
    setBusy(true);
    const saved = await persistLog(log, advanced.session, true);
    setBusy(false);
    if ("error" in saved) {
      ping(saved.error ?? "Couldn't save this lesson");
      return;
    }
    setSheet(null);
    setReveal(null);
    setProgress(saved.body.progress);
    if (saved.body.summary) setSummary(saved.body.summary);
    if (saved.body.certificates) setCertificates(saved.body.certificates);
    setSession(null);
    setRemote(null);
    setLog(null);
  }

  function goTab(next: Tab) {
    setModal(null);
    setOpenNode(null);
    setHub(null);
    setTab(next);
    if (next !== "home") {
      setSession(null);
      setRemote(null);
      setSummary(null);
    }
  }

  if (!progress) {
    return (
      <main className="phone">
        <div className="screen">
          <div className="statusbar" />
          <div className="complete">
            <Mayu mood="think" size={140} />
          </div>
        </div>
      </main>
    );
  }

  const view = play ? "lesson" : summary ? "complete" : progress.onboarded ? tab : "onboard";

  return (
    <>
      <aside className="site">
        <div className="logo">
          <span id="siteLogo" style={{ width: 54, height: 54, borderRadius: 16, background: "var(--primary-light)", display: "grid", placeItems: "center", boxShadow: "0 3px 0 #A9DCE6" }}>
            <Icon name="feather" size={34} />
          </span>
          <div>
            SkillSetu<small>by SES Academy</small>
          </div>
        </div>
        <h1>
          Learn <span>digital marketing</span> in 5 minutes a day.
        </h1>
        <p className="lead">
          Bite-sized lessons, real client briefs and daily streaks. Built by SES Academy for learners across India — <b>100% free</b>, always.
        </p>
        <ul>
          <li><i style={{ background: "#DDF3F7" }}>🎯</i>6 units: Basics, SEO, Social, Google Ads, Email, Analytics</li>
          <li><i style={{ background: "#FFF1DC" }}>🔥</i>Streaks, XP, hearts and weekly leagues</li>
          <li><i style={{ background: "#E8FFE0" }}>💼</i>Practise on real-world client briefs</li>
          <li><i style={{ background: "#E6F6FF" }}>🏅</i>Badges, certificates and a portfolio</li>
          <li><i style={{ background: "#FFE8F3" }}>💜</i>Completely free: every lesson, heart and certificate</li>
        </ul>
        <div className="store">
          <div>Coming soon on<b>Google Play</b></div>
          <div>Coming soon on<b>App Store</b></div>
        </div>
        <div className="skills-row">
          Next skills on the same platform:
          <br />
          <span>💻 Coding</span>
          <span>🎨 Graphic Design</span>
          <span>🗣️ Spoken English</span>
        </div>
      </aside>
      <main className="phone" data-view={view} data-testid={`view-${view}`}>
        {view === "onboard" ? (
          <Onboarding
            step={step}
            draft={draft}
            setDraft={setDraft}
            onBack={() => setStep((value) => Math.max(0, value - 1))}
            onNext={() => setStep((value) => value + 1)}
            onFinish={() => {
              setProgress({
                ...progress,
                onboarded: true,
                skill: draft.skill,
                goal: draft.goal,
                dailyGoal: draft.daily || 10,
                name: draft.name.trim().slice(0, 24),
              });
              ping(`Welcome${draft.name.trim() ? `, ${draft.name.trim()}` : ""}! Tap START to begin`);
            }}
            onAccount={() => {
              setAuthError("");
              setAuthMode("register");
              setStep(5);
            }}
            onLogin={() => {
              setAuthError("");
              setAuthMode("login");
              setStep(5);
            }}
            authMode={authMode}
            authForm={authForm}
            setAuthForm={setAuthForm}
            authError={authError}
            busy={busy}
            onSubmitAccount={() => void submitAccount()}
            onToggleAuth={() => {
              setAuthError("");
              setAuthMode((mode) => (mode === "login" ? "register" : "login"));
            }}
            onDemo={() => {
              setProgress(demoProgress(progress));
              ping("Demo progress loaded");
            }}
          />
        ) : null}
        {view === "home" ? (
          <Path
            progress={progress}
            currentId={currentId}
            openNode={openNode}
            onToggle={(id) => setOpenNode((value) => (value === id ? null : id))}
            onStart={(id) => {
              const lesson = lessons.find((item) => item.id === id);
              if (!lesson) return;
              begin("lesson", buildLesson(lesson.unitIndex, lesson.lessonIndex), lesson.title, lesson.id, progress.completed.includes(id));
            }}
            onTab={goTab}
            onToast={ping}
          />
        ) : null}
        {view === "lesson" && play ? (
          <LessonView
            session={play}
            hearts={progress.hearts}
            sheet={sheet}
            reveal={reveal}
            onAnswer={(answer) => {
              if (remote) setRemote({ ...remote, answer: answer ?? (remote.exercise.type === "order" ? [] : null) });
              else if (session) setSession(withSafeAnswer(session, answer));
            }}
            onCheck={check}
            onContinue={continueLesson}
            onQuit={() => setModal("quit")}
          />
        ) : null}
        {view === "complete" && summary ? (
          <Complete
            progress={progress}
            summary={summary}
            onContinue={() => {
              setSummary(null);
              setTab(summary.kind === "lesson" ? "home" : "practice");
            }}
          />
        ) : null}
        {view === "practice" && hub !== "brief" ? (
          <PracticeHub
            progress={progress}
            today={istDate()}
            prompts={progress.mistakes.map((id) => exerciseById(id)?.prompt).filter((prompt): prompt is string => Boolean(prompt))}
            onTab={goTab}
            onToast={ping}
            onChallenge={() => {
              const day = Math.floor(Date.now() / 86400000);
              void begin("challenge", dailyChallengeExercises(day), "Daily Challenge", null);
            }}
            onReview={() => {
              const exercises = reviewExercises(progress.mistakes);
              void begin("review", exercises, "Mistakes Review", null);
            }}
            onDrill={(type) => {
              void begin("drill", drillExercises(type), "Skill drill", null, false, type);
            }}
            onBrief={() => setHub("brief")}
          />
        ) : null}
        {view === "practice" && hub === "brief" ? (
          <ClientBrief
            onBack={() => setHub(null)}
            onSubmit={async (input) => {
              if (account) {
                const response = await api("/api/briefs", { method: "POST", body: JSON.stringify(input) });
                if (!response.ok) {
                  ping(await readError(response));
                  return null;
                }
                const body = (await response.json()) as { score: number; feedback: BriefFeedback[]; first: boolean; progress: Progress };
                setProgress(body.progress);
                return { score: body.score, feedback: body.feedback, first: body.first };
              }
              const scored = scoreBrief(input);
              const applied = applyBrief(progress, scored.score);
              setProgress(applied.progress);
              return { score: scored.score, feedback: scored.feedback, first: applied.first };
            }}
          />
        ) : null}
        {view === "leaderboard" ? (
          <League progress={progress} samples={pack.leagueSample} learners={account ? board : null} accountId={accountId} onTab={goTab} onToast={ping} />
        ) : null}
        {view === "profile" ? (
          <Profile
            progress={progress}
            lessonCount={lessons.length}
            unitOneCount={lessons.filter((lesson) => lesson.unitIndex === 0).length}
            certificates={certificates}
            account={account}
            goals={pack.dailyGoals}
            onTab={goTab}
            onToast={ping}
            onSound={() => {
              const sound = !progress.sound;
              setProgress({ ...progress, sound });
              if (account) void api("/api/me", { method: "PATCH", body: JSON.stringify({ sound }) });
            }}
            onGoal={(minutes) => {
              setProgress({ ...progress, dailyGoal: minutes });
              if (account) void api("/api/me", { method: "PATCH", body: JSON.stringify({ dailyGoalMin: minutes }) });
            }}
            onDemo={() => {
              setProgress(demoProgress(progress));
              setTab("home");
              ping("Demo progress loaded");
            }}
            onReset={() => {
              const fresh = emptyProgress();
              saveProgress(fresh);
              setProgress(fresh);
              setStep(0);
            }}
            onLogout={() => {
              void fetch("/api/auth/logout", { method: "POST", credentials: "include" });
              setAccess(null);
              setAccount(false);
              setAccountId(null);
              setCertificates([]);
              setBoard(null);
              const local = loadProgress();
              setProgress(local.onboarded ? local : emptyProgress());
              setTab("home");
              ping("Logged out");
            }}
          />
        ) : null}
        {modal === "quit" ? (
          <div className="overlay" onClick={(event) => event.target === event.currentTarget && setModal(null)}>
            <div className="modal center">
              <Mayu mood="sad" size={110} />
              <h3>Wait, don&apos;t go!</h3>
              <p>You&apos;ll lose your progress in this lesson if you quit now.</p>
              <button className="btn" onClick={() => setModal(null)}>Keep learning</button>
              <button
                className="btn link"
                style={{ color: "var(--red)" }}
                onClick={() => {
                  void (async () => {
                    if (account && log && session && log.attempts.length) await persistLog(log, session, false);
                    setModal(null);
                    setSession(null);
                    setRemote(null);
                    setLog(null);
                    setSheet(null);
                    setReveal(null);
                  })();
                }}
              >
                End session
              </button>
            </div>
          </div>
        ) : null}
        {modal === "hearts" ? (
          <div className="overlay">
            <div className="modal center">
              <Mayu mood="sad" size={120} />
              <h3>You&apos;re out of hearts!</h3>
              <p>Hearts are always free on SkillSetu. Review mistakes in Practice to earn one back, or take a free refill and keep going.</p>
              <button
                className="btn"
                data-testid="refill-hearts"
                onClick={() => {
                  void (async () => {
                    if (account && session) {
                      setLog((current) => (current ? { ...current, refillAt: current.attempts.length } : current));
                      setProgress({ ...progress, hearts: refillHearts(), heartsUpdatedAt: Date.now() });
                    } else if (account) {
                      const response = await api("/api/me/hearts", { method: "POST" });
                      if (!response.ok) {
                        ping(await readError(response));
                        return;
                      }
                      const body = (await response.json()) as { user: AccountUser };
                      setProgress(body.user.progress);
                    } else {
                      setProgress({ ...progress, hearts: refillHearts(), heartsUpdatedAt: Date.now() });
                    }
                    setModal(null);
                    ping("Hearts refilled for free");
                    if (!heartsResume) {
                      setSession(null);
                      setRemote(null);
                    }
                  })();
                }}
              >
                Refill hearts for free
              </button>
              <button className="btn ghost" onClick={() => goTab("practice")}>Practise mistakes (+1 heart)</button>
            </div>
          </div>
        ) : null}
        {toast ? <div className="toast">{toast}</div> : null}
      </main>
    </>
  );
}

function withSafeAnswer(session: LessonSession, answer: number | string | string[] | null): LessonSession {
  if (session.checked) return session;
  return { ...session, answer: answer ?? (session.queue[0]?.type === "order" ? [] : null) };
}

function TopBar({ progress, onToast }: { progress: Progress; onToast: (message: string) => void }) {
  return (
    <>
      <div className="statusbar" />
      <div className="topbar">
        <button className="skill-chip" aria-label="SkillSetu" onClick={() => onToast("SkillSetu · Learning Digital Marketing")}>
          <Icon name="feather" size={24} />
        </button>
        <button className={`stat streak ${progress.streak ? "" : "off"}`} onClick={() => onToast(progress.streak ? `${progress.streak} day streak! Keep it going.` : "Do a lesson today to start a streak!")}>
          <Icon name="flame" size={24} />
          <span data-testid="streak-count">{progress.streak}</span>
        </button>
        <button className="stat xp" onClick={() => onToast(`${progress.xp} total XP earned`)}>
          <Icon name="bolt" size={24} />
          <span data-testid="xp-count">{progress.xp}</span>
        </button>
        <button className="stat hearts" onClick={() => onToast(progress.hearts >= 5 ? "Hearts full! You lose one per mistake." : `${progress.hearts}/5 — review mistakes in Practice to earn more`)}>
          <Icon name="heart" size={24} />
          <span data-testid="hearts-count">{progress.hearts}</span>
        </button>
      </div>
    </>
  );
}

function TabBar({ active, onTab }: { active: Tab; onTab: (tab: Tab) => void }) {
  const tabs: { id: Tab; icon: string; label: string }[] = [
    { id: "home", icon: "home", label: "Learn" },
    { id: "practice", icon: "dumbbell", label: "Practice" },
    { id: "leaderboard", icon: "shield", label: "Leagues" },
    { id: "profile", icon: "user", label: "Profile" },
  ];
  return (
    <nav className="tabbar">
      {tabs.map((item) => (
        <button key={item.id} className={`tab ${active === item.id ? "active" : ""}`} data-testid={`tab-${item.id}`} onClick={() => onTab(item.id)}>
          <Icon name={item.icon} size={26} />
          <span>{item.label}</span>
        </button>
      ))}
    </nav>
  );
}

function Onboarding({
  step,
  draft,
  setDraft,
  onBack,
  onNext,
  onFinish,
  onAccount,
  onLogin,
  onDemo,
  authMode,
  authForm,
  setAuthForm,
  authError,
  busy,
  onSubmitAccount,
  onToggleAuth,
}: {
  step: number;
  draft: { skill: string; goal: string; daily: number; name: string };
  setDraft: (value: { skill: string; goal: string; daily: number; name: string }) => void;
  onBack: () => void;
  onNext: () => void;
  onFinish: () => void;
  onAccount: () => void;
  onLogin: () => void;
  onDemo: () => void;
  authMode: "register" | "login";
  authForm: { email: string; password: string; age: boolean };
  setAuthForm: (value: { email: string; password: string; age: boolean }) => void;
  authError: string;
  busy: boolean;
  onSubmitAccount: () => void;
  onToggleAuth: () => void;
}) {
  if (step === 0) {
    return (
      <div className="screen">
        <div className="statusbar" />
        <div className="ob">
          <div className="welcome" style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
            <div className="mascot-bounce">
              <Mayu mood="cheer" size={180} />
            </div>
            <div className="brand">
              SkillSetu<small>by SES Academy</small>
            </div>
            <h1>
              Learn <span>digital marketing</span>
              <br />
              the fun way
            </h1>
            <p>5-minute lessons, real client tasks and daily streaks. 100% free, always.</p>
          </div>
          <div className="ob-foot">
            <button className="btn" data-testid="ob-start" onClick={onNext}>Get started</button>
            <button className="btn link" data-testid="ob-login-link" onClick={onLogin}>I already have an account</button>
            <button className="btn link" onClick={onDemo}>Skip & load demo progress</button>
          </div>
        </div>
      </div>
    );
  }
  const say =
    step === 1
      ? "Welcome to SkillSetu. What do you want to learn?"
      : step === 2
        ? "Why are you learning digital marketing?"
        : step === 3
          ? "Pick a daily goal. You can change it any time."
          : step === 5
            ? authMode === "login"
              ? "Welcome back! Sign in and I'll restore your streak."
              : "Create a free account so your XP and streak are saved."
            : "Great choice! What should I call you?";
  const ready = step === 1 ? !!draft.skill : step === 2 ? !!draft.goal : step === 3 ? !!draft.daily : true;
  const accountReady =
    authForm.email.includes("@") &&
    authForm.password.length >= 8 &&
    (authMode === "login" || authForm.age);
  return (
    <div className="screen">
      <div className="statusbar" />
      <div className="ob">
        <div className="ob-top">
          <button className="back" onClick={onBack} aria-label="Back">
            <Icon name="back" size={24} />
          </button>
          <div className="prog bar">
            <i style={{ width: `${Math.min(100, (step / 4) * 100)}%`, background: "var(--green)" }} />
          </div>
        </div>
        <div className="speech">
          <Mayu mood={step === 4 ? "cheer" : "happy"} size={84} />
          <div className="bubble">{say}</div>
        </div>
        <div className="scroll">
          <div className="choices">
            {step === 1
              ? pack.skills.map((skill) => (
                  <button
                    key={skill.id}
                    className={`card skill-card ${skill.active ? "" : "soon"} ${draft.skill === skill.id ? "selected" : ""}`}
                    onClick={() => (skill.active ? setDraft({ ...draft, skill: skill.id }) : undefined)}
                  >
                    <span className="ico" style={{ background: skill.color }}>
                      <Icon name={skill.icon} size={26} />
                    </span>
                    <span>
                      <span className="t">{skill.name}</span>
                      <br />
                      <span className="d">{skill.desc}</span>
                    </span>
                    <span className={`pill ${skill.active ? "on" : ""}`}>{skill.active ? "Live" : "Coming soon"}</span>
                  </button>
                ))
              : null}
            {step === 2
              ? pack.goals.map((goal) => (
                  <button key={goal.id} className={`card ${draft.goal === goal.id ? "selected" : ""}`} onClick={() => setDraft({ ...draft, goal: goal.id })}>
                    <span style={{ fontSize: 24 }}>{goal.emoji}</span>
                    <b>{goal.label}</b>
                  </button>
                ))
              : null}
            {step === 3
              ? pack.dailyGoals.map((goal) => (
                  <button key={goal.min} className={`card ${draft.daily === goal.min ? "selected" : ""}`} data-testid={`daily-${goal.min}`} onClick={() => setDraft({ ...draft, daily: goal.min })}>
                    <span className="goal-row">
                      <span>{goal.min} min / day</span>
                      <span>{goal.label}</span>
                    </span>
                  </button>
                ))
              : null}
            {step === 4 ? (
              <>
                <input className="text" maxLength={24} placeholder="Your first name (optional)" value={draft.name} data-testid="ob-name" onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
                <div className="card" style={{ marginTop: 14, display: "flex", gap: 12, alignItems: "center", background: "var(--soft)", borderColor: "transparent" }}>
                  <Icon name="target" size={30} color="#0E7490" />
                  <div style={{ fontSize: 14, fontWeight: 700, color: "#55536A" }}>
                    Your plan: <b>{draft.daily || 10} min/day</b> · 6 units · 26 lessons · real client briefs · free forever
                  </div>
                </div>
              </>
            ) : null}
            {step === 5 ? (
              <>
                <input className="text" type="email" autoComplete="email" placeholder="Email" value={authForm.email} data-testid="ob-email" onChange={(event) => setAuthForm({ ...authForm, email: event.target.value })} />
                <input className="text" type="password" autoComplete={authMode === "login" ? "current-password" : "new-password"} placeholder="Password (8+ characters)" value={authForm.password} data-testid="ob-password" onChange={(event) => setAuthForm({ ...authForm, password: event.target.value })} style={{ marginTop: 10 }} />
                {authMode === "register" ? (
                  <label className="card" style={{ marginTop: 12, display: "flex", gap: 10, alignItems: "flex-start" }}>
                    <input type="checkbox" data-testid="ob-age" checked={authForm.age} onChange={(event) => setAuthForm({ ...authForm, age: event.target.checked })} />
                    <span style={{ fontSize: 14, fontWeight: 700 }}>I am 13 or older, or I have a guardian&apos;s permission. SkillSetu is free — no payment, ever.</span>
                  </label>
                ) : null}
                {authError ? <p data-testid="ob-error" style={{ color: "var(--red)", fontWeight: 800, marginTop: 10 }}>{authError}</p> : null}
              </>
            ) : null}
          </div>
        </div>
        <div className="ob-foot">
          {step === 5 ? (
            <>
              <button className="btn green" data-testid="ob-register" disabled={!accountReady || busy} onClick={onSubmitAccount}>
                {busy ? "Saving…" : authMode === "login" ? "Log in" : "Create free account"}
              </button>
              <button className="btn link" onClick={onToggleAuth}>{authMode === "login" ? "Need an account? Create one" : "I already have an account"}</button>
              <button className="btn link" data-testid="ob-guest" onClick={onFinish}>Continue on this device</button>
            </>
          ) : (
            <>
              <button className="btn green" data-testid="ob-continue" disabled={!ready} onClick={step === 4 ? onFinish : onNext}>
                {step === 4 ? "Start learning" : "Continue"}
              </button>
              {step === 4 ? (
                <button className="btn link" data-testid="ob-account" onClick={onAccount}>Create a free account to save XP</button>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Path({
  progress,
  currentId,
  openNode,
  onToggle,
  onStart,
  onTab,
  onToast,
}: {
  progress: Progress;
  currentId?: string;
  openNode: string | null;
  onToggle: (id: string) => void;
  onStart: (id: string) => void;
  onTab: (tab: Tab) => void;
  onToast: (message: string) => void;
}) {
  const target = goalXp(progress.dailyGoal);
  const width = Math.min(100, (progress.daily.xp / target) * 100);
  return (
    <div className="screen">
      <TopBar progress={progress} onToast={onToast} />
      <div className="scroll" id="homeScroll">
        <div className="card daily">
          <Icon name="target" size={34} color="#FF9600" />
          <div className="meta">
            <b>Daily goal</b>
            <span style={{ float: "right", fontWeight: 800, color: "var(--muted)", fontSize: 13 }}>
              {progress.daily.xp}/{target} XP
            </span>
            <div className="prog">
              <i style={{ width: `${width}%` }} />
            </div>
          </div>
        </div>
        {pack.units.map((unit, unitIndex) => (
          <section key={unit.id} className="unit" data-unit={unitIndex}>
            <div className="unit-banner" style={{ background: unit.color, boxShadow: `0 4px 0 ${unit.shade}` }}>
              <div>
                <small>Unit {unitIndex + 1}</small>
                <h3>{unit.title}</h3>
                <p>{unit.desc}</p>
              </div>
              <button className="guide" onClick={() => onToast(`Guidebook: ${unit.title} — key terms and tips`)} aria-label={`${unit.title} guidebook`}>
                <Icon name="book" size={22} color="#fff" />
              </button>
            </div>
            <div className="path">
              {unit.lessons.map((title, lessonIndex) => {
                const id = `${unitIndex}-${lessonIndex}`;
                const state = progress.completed.includes(id) ? "done" : id === currentId ? "current" : "locked";
                const offset = OFFSETS[lessonIndex % OFFSETS.length]! * (unitIndex % 2 ? -1 : 1);
                const done = state === "done";
                return (
                  <div key={id}>
                    <div className="node-row">
                      <div className="node-wrap" style={{ transform: `translateX(${offset}px)`, ["--c" as string]: unit.color, ["--shade" as string]: unit.shade }}>
                        {state === "current" ? (
                          <>
                            <span className="ring on" />
                            <span className="start-tip">START</span>
                          </>
                        ) : null}
                        <button className={`node ${state}`} data-testid={`node-${id}`} aria-label={`${title} (${state})`} onClick={() => onToggle(id)}>
                          <Icon name={done ? "check" : state === "locked" ? "lock" : "star"} size={state === "locked" ? 28 : 34} />
                        </button>
                      </div>
                    </div>
                    {openNode === id ? (
                      <div className={`pop ${state === "locked" ? "locked" : ""}`} style={{ ["--c" as string]: unit.color, background: state === "locked" ? undefined : unit.color, boxShadow: state === "locked" ? undefined : `0 4px 0 ${unit.shade}` }}>
                        <h4>{title}</h4>
                        <p>{state === "locked" ? "Complete all levels above to unlock this!" : `Lesson ${lessonIndex + 1} of ${unit.lessons.length} · Unit ${unitIndex + 1}`}</p>
                        <button className="btn" data-testid="start-lesson" disabled={state === "locked"} onClick={() => state !== "locked" && onStart(id)}>
                          {state === "locked" ? "Locked" : done ? "Practise again +5 XP" : "Start +10 XP"}
                        </button>
                      </div>
                    ) : null}
                    {lessonIndex === 2 ? (
                      <div className="path-mascot" style={{ top: 150, [unitIndex % 2 ? "left" : "right"]: 30 }}>
                        <Mayu mood={(["happy", "think", "cheer"] as const)[unitIndex % 3]!} size={92} />
                      </div>
                    ) : null}
                  </div>
                );
              })}
              <div className="node-row">
                <div className="node-wrap" style={{ transform: `translateX(${OFFSETS[unit.lessons.length % OFFSETS.length]! * (unitIndex % 2 ? -1 : 1)}px)` }}>
                  <button className="node chest" onClick={() => onToast(unit.lessons.every((_, index) => progress.completed.includes(`${unitIndex}-${index}`)) ? `Unit ${unitIndex + 1} complete — trophy earned!` : `Finish Unit ${unitIndex + 1} to earn this trophy`)}>
                    <Icon name="trophy" size={56} color={unit.lessons.every((_, index) => progress.completed.includes(`${unitIndex}-${index}`)) ? "#FFC800" : "#D6D6D6"} />
                  </button>
                </div>
              </div>
            </div>
          </section>
        ))}
        <div className="path-end">
          <Mayu mood="happy" size={70} />
          <br />
          More units (Content Marketing, Performance Marketing, AI tools for marketers) coming soon!
        </div>
      </div>
      <TabBar active="home" onTab={onTab} />
    </div>
  );
}

function Complete({ progress, summary, onContinue }: { progress: Progress; summary: LessonSummary; onContinue: () => void }) {
  const target = goalXp(progress.dailyGoal);
  useEffect(() => {
    const host = document.querySelector(".phone");
    if (!host) return;
    const canvas = document.createElement("canvas");
    canvas.className = "confetti";
    host.appendChild(canvas);
    const rect = host.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.scale(dpr, dpr);
    const colors = ["#0E7490", "#1F6FD6", "#14946A", "#3CCB8E", "#FF9600", "#FFC800", "#11B5C6", "#FF4FA3"];
    const parts = Array.from({ length: 120 }, () => ({
      x: rect.width / 2 + (Math.random() - 0.5) * 80,
      y: rect.height * 0.35,
      vx: (Math.random() - 0.5) * 12,
      vy: -Math.random() * 13 - 4,
      w: 6 + Math.random() * 6,
      h: 8 + Math.random() * 8,
      a: Math.random() * 6,
      va: (Math.random() - 0.5) * 0.4,
      col: colors[Math.floor(Math.random() * colors.length)]!,
    }));
    const started = performance.now();
    let frame = 0;
    const tick = (time: number) => {
      context.clearRect(0, 0, rect.width, rect.height);
      parts.forEach((part) => {
        part.vy += 0.32;
        part.x += part.vx;
        part.y += part.vy;
        part.a += part.va;
        context.save();
        context.translate(part.x, part.y);
        context.rotate(part.a);
        context.fillStyle = part.col;
        context.fillRect(-part.w / 2, -part.h / 2, part.w, part.h);
        context.restore();
      });
      if (time - started < 2800) frame = requestAnimationFrame(tick);
      else canvas.remove();
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      canvas.remove();
    };
  }, []);
  return (
    <div className="screen" data-testid="complete-screen">
      <div className="statusbar" />
      <div className="complete">
        <div className="mascot-bounce">
          <Mayu mood="cheer" size={170} />
        </div>
        <h1>{summary.accuracy === 100 ? "Perfect lesson!" : summary.kind === "challenge" ? "Challenge complete!" : "Lesson complete!"}</h1>
        <div className="sub">{summary.title}</div>
        <div className="res-row">
          <div className="res" style={{ borderColor: "#FFC800", background: "#FFC800" }}>
            <div className="lbl">Total XP</div>
            <div className="val" style={{ color: "#E0A800" }}>
              <Icon name="bolt" size={22} />
              <span data-testid="xp-earned">{summary.xp}</span>
            </div>
          </div>
          <div className="res" style={{ borderColor: "#58CC02", background: "#58CC02" }}>
            <div className="lbl">Accuracy</div>
            <div className="val" style={{ color: "#46A302" }}>
              <Icon name="target" size={22} />
              <span data-testid="accuracy">{summary.accuracy}%</span>
            </div>
          </div>
          <div className="res" style={{ borderColor: "#1CB0F6", background: "#1CB0F6" }}>
            <div className="lbl">Time</div>
            <div className="val" style={{ color: "#1899D6" }}>⏱ {summary.time}</div>
          </div>
        </div>
        <div className="streak-banner">
          <Icon name="flame" size={40} color="#FF9600" />
          <div>
            <b style={{ fontSize: 17 }}>
              {progress.streak} day streak{summary.extended ? " — extended!" : ""}
            </b>
            <br />
            <small>{summary.extended ? "Come back tomorrow to keep it going." : "Already extended today. Nice consistency!"}</small>
          </div>
        </div>
        <div style={{ marginTop: 12, fontWeight: 800, color: "var(--muted)", fontSize: 14 }}>
          {summary.goalMet ? "Daily goal reached!" : `Daily goal: ${progress.daily.xp}/${target} XP`}
          {summary.heartsEarned ? " · +1 heart earned" : ""}
        </div>
        {summary.newBadges.length ? <div className="pill on" style={{ marginTop: 10 }}>New badge: {summary.newBadges.map((badge) => badge.name).join(", ")}</div> : null}
      </div>
      <div className="lesson-foot" style={{ border: "none" }}>
        <button className="btn" data-testid="complete-continue" onClick={onContinue}>Continue</button>
      </div>
    </div>
  );
}

async function restoreAccount(): Promise<AccountUser | null> {
  const refreshed = await fetch("/api/auth/refresh", { method: "POST", credentials: "include" });
  if (!refreshed.ok) return null;
  const token = (await refreshed.json()) as { accessToken?: string };
  if (!token.accessToken) return null;
  setAccess(token.accessToken);
  const me = await api("/api/me");
  if (!me.ok) return null;
  const body = (await me.json()) as { user: AccountUser };
  return body.user;
}

function toViewSession(play: RemotePlay): LessonSession {
  const source = play.exercise;
  const exercise = {
    id: source.id,
    type: source.type,
    prompt: source.prompt,
    explain: "",
    options: source.options,
    before: source.before,
    after: source.after,
    chips: source.chips,
    items: source.type === "order" ? Array.from({ length: source.slotCount ?? 0 }, () => "") : undefined,
    keywords: source.keywords,
    max: source.max,
    domain: source.domain,
    brand: source.brand,
    desc: source.desc,
    keyword: source.keyword,
    url: source.url,
    hotspots: source.hotspots,
  } as Exercise;
  return {
    id: play.sessionId,
    kind: play.kind,
    lessonId: play.lessonId,
    title: play.title,
    repeat: play.repeat,
    queue: [exercise],
    total: play.total,
    correct: play.correct,
    firstWrong: [],
    answer: play.answer,
    checked: play.checked,
    lastOk: null,
    lastGrade: null,
    tries: play.tries,
    shuffled: source.bank ?? null,
    startedAt: Date.now(),
  };
}
