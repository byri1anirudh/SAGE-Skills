"use client";

import { useState } from "react";
import type { LeagueMember } from "@skillsetu/content";
import { evaluateBadges, leagueZone, type BriefFeedback } from "@skillsetu/engine";
import { Icon } from "@/components/Icon";
import { Mayu } from "@/components/Mayu";
import { unitComplete, type Progress } from "@/lib/progress";

type Tab = "home" | "practice" | "leaderboard" | "profile";

const DRILLS = [
  ["headline", "Ad Headline Lab", "Write Google Ads headlines under 30 characters", "#FFF1DC", "megaphone", "#FF9600"],
  ["meta", "SEO Title Lab", "Craft title tags that don't get cut off", "#E6F6FF", "search", "#1CB0F6"],
  ["order", "Funnel & Journey Builder", "Order stages, steps and loops", "#DDF3F7", "refresh", "#0E7490"],
  ["spot", "Ad Doctor", "Find mistakes in real-looking ads", "#FFE8F3", "eye", "#FF4FA3"],
] as const;

const MIX = ["Reels", "Carousels", "Stories with polls", "Customer reposts (UGC)", "Local food-blogger collab", "Festival specials"];
const KPIS = ["Reach", "Engagement rate", "Profile visits & link clicks", "DM enquiries", "Weekend orders", "Follower count"];
const OBJECTIVES = [
  ["smart", "Increase weekend orders by 30% in 8 weeks"],
  ["likes", "Get more likes on our posts"],
  ["viral", "Go viral on Instagram"],
] as const;

export function PracticeHub({
  progress,
  today,
  prompts,
  onTab,
  onToast,
  onChallenge,
  onReview,
  onDrill,
  onBrief,
}: {
  progress: Progress;
  today: string;
  prompts: string[];
  onTab: (tab: Tab) => void;
  onToast: (message: string) => void;
  onChallenge: () => void;
  onReview: () => void;
  onDrill: (type: (typeof DRILLS)[number][0]) => void;
  onBrief: () => void;
}) {
  const done = progress.challengeDate === today;
  const brief = progress.briefs.find((item) => item.id === "bakery");
  return (
    <div className="screen" data-testid="practice-screen">
      <Top progress={progress} onToast={onToast} />
      <div className="scroll">
        <div className="page-h"><h2>Practice</h2></div>
        <div className="section">
          <div className="hero-card" style={{ background: "linear-gradient(135deg,#FF9600,#FFB547)", ["--c" as string]: "#D97F00", boxShadow: "0 4px 0 #D97F00" }}>
            <span className="tag">Daily challenge · +15 XP</span>
            <h4>3-Question Sprint</h4>
            <p>Quick-fire questions from across the course. New set every day.</p>
            {done ? (
              <button className="btn sm" disabled style={{ background: "rgba(255,255,255,.6)", color: "#B86B00", boxShadow: "none" }}>✓ Done for today</button>
            ) : (
              <button className="btn sm" data-testid="daily-challenge" onClick={onChallenge}>Start challenge</button>
            )}
            <div className="art"><Mayu mood="cheer" size={110} /></div>
          </div>
        </div>
        <div className="section">
          <h3>Client briefs <small>Real-world tasks</small></h3>
          <div className="hero-card" style={{ background: "linear-gradient(135deg,#0E7490,#1F9BBF)", ["--c" as string]: "#0E7490", boxShadow: "0 4px 0 #0B5A70" }}>
            <span className="tag">Client brief · +50 XP</span>
            <h4>Plan an Instagram campaign for a local bakery in Chennai</h4>
            <p>Chennai Bakes, T. Nagar · Budget ₹15,000/month · Goal: +30% weekend orders</p>
            <button className="btn sm" data-testid="open-brief" onClick={onBrief}>{brief ? `Improve (score ${brief.score})` : "Open brief"}</button>
            <div className="art" style={{ fontSize: 70, right: 10, bottom: 4 }}>🧁</div>
          </div>
          <div className="card list-item" style={{ marginTop: 10 }}>
            <span className="ico" style={{ background: "#E6F6FF" }}>🧵</span>
            <div className="grow"><div className="t">SEO audit: Coimbatore textile store</div><div className="d">Unlocks after Unit 2 · SEO</div></div>
            <Icon name="lock" size={20} color="#BBB" />
          </div>
          <div className="card list-item">
            <span className="ico" style={{ background: "#FFF1DC" }}>🦷</span>
            <div className="grow"><div className="t">Google Ads plan: Madurai dental clinic</div><div className="d">Unlocks after Unit 4 · Google Ads</div></div>
            <Icon name="lock" size={20} color="#BBB" />
          </div>
        </div>
        <div className="section">
          <h3>Mistakes review <small>+1 heart</small></h3>
          <div className="card" style={{ padding: 14 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <Mayu mood={prompts.length ? "think" : "happy"} size={64} />
              <div>
                <b>{prompts.length ? `${prompts.length} mistake${prompts.length > 1 ? "s" : ""} to review` : "No mistakes to review"}</b>
                <div style={{ fontSize: 13, color: "var(--muted)", fontWeight: 700 }}>
                  {prompts.length ? "Fix them to lock in learning and earn a heart." : "Great work! Mistakes from lessons will show up here."}
                </div>
              </div>
            </div>
            {prompts.slice(0, 3).map((prompt) => (
              <div className="mistake" key={prompt}><Icon name="refresh" size={16} color="#FF4B4B" /><span>{prompt}</span></div>
            ))}
            <button className="btn red" style={{ marginTop: 12 }} data-testid="review" disabled={!prompts.length} onClick={onReview}>Review mistakes</button>
          </div>
        </div>
        <div className="section">
          <h3>Skill drills</h3>
          {DRILLS.map(([type, name, desc, bg, icon, color]) => (
            <button key={type} className="card list-item" data-testid={`drill-${type}`} onClick={() => onDrill(type)}>
              <span className="ico" style={{ background: bg }}><Icon name={icon} size={22} color={color} /></span>
              <div className="grow"><div className="t">{name}</div><div className="d">{desc}</div></div>
              <span style={{ transform: "rotate(180deg)", display: "inline-flex" }}><Icon name="back" size={18} color="#CCC" /></span>
            </button>
          ))}
        </div>
      </div>
      <Tabs active="practice" onTab={onTab} />
    </div>
  );
}

export function ClientBrief({
  onBack,
  onSubmit,
}: {
  onBack: () => void;
  onSubmit: (input: { objective?: string; audience: string; mix: string[]; ideas: string[]; split: number; kpi: string[] }) => Promise<{ score: number; feedback: BriefFeedback[]; first: boolean } | null>;
}) {
  const [objective, setObjective] = useState("smart");
  const [audience, setAudience] = useState("");
  const [mix, setMix] = useState<string[]>(["Reels", "Carousels", "Stories with polls"]);
  const [ideas, setIdeas] = useState(["", "", ""]);
  const [split, setSplit] = useState(70);
  const [kpi, setKpi] = useState<string[]>(["Reach", "DM enquiries", "Weekend orders"]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ score: number; feedback: BriefFeedback[]; first: boolean } | null>(null);
  const ads = 150 * split;
  const influencers = 150 * (100 - split);
  function toggle(list: string[], value: string, set: (next: string[]) => void) {
    set(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
  }
  return (
    <div className="screen" data-testid="brief-screen">
      <div className="statusbar" />
      <div className="page-h" style={{ justifyContent: "flex-start", gap: 8, borderBottom: "2px solid var(--line)" }}>
        <button className="back" onClick={onBack} aria-label="Back"><Icon name="back" size={24} /></button>
        <h2 style={{ fontSize: 20 }}>Client brief</h2>
      </div>
      <div className="scroll">
        <div className="section" style={{ paddingTop: 14 }}>
          <div className="card client"><span className="logo">🧁</span><div><b style={{ fontSize: 17 }}>Chennai Bakes</b><div style={{ fontSize: 13, color: "var(--muted)", fontWeight: 700 }}>Home bakery · T. Nagar, Chennai</div></div></div>
          <div className="facts">
            <div>Goal<b>+30% weekend orders</b></div>
            <div>Budget<b>₹15,000 / month</b></div>
            <div>Audience<b>22–40, Chennai</b></div>
            <div>Timeline<b>8 weeks</b></div>
            <div>USP<b>Eggless & custom cakes</b></div>
            <div>Channel<b>Instagram</b></div>
          </div>
          <div className="brief-box" style={{ marginTop: 12 }}>“We have 2,300 followers, but most orders still come from WhatsApp referrals. We want Instagram to bring in new customers for birthday and festival cakes — especially on weekends.” — Priya, owner (fictional)</div>
          <h3 style={{ fontSize: 18, fontWeight: 900, margin: "18px 2px 12px" }}>Your campaign plan</h3>
          <div className="field">
            <label className="l">1. Campaign objective</label>
            <div className="choices">
              {OBJECTIVES.map(([value, label]) => (
                <label key={value} className="card" style={{ display: "flex", gap: 10, alignItems: "center", cursor: "pointer", padding: "10px 12px" }}>
                  <input type="radio" name="obj" value={value} checked={objective === value} style={{ accentColor: "var(--primary)" }} onChange={() => setObjective(value)} />
                  <b style={{ fontSize: 14 }}>{label}</b>
                </label>
              ))}
            </div>
          </div>
          <div className="field">
            <label className="l" htmlFor="bAud">2. Target audience <span>(who exactly?)</span></label>
            <textarea id="bAud" rows={2} data-testid="brief-audience" placeholder="e.g. Parents aged 25–40 in T. Nagar, Adyar & Mylapore planning kids' birthdays" value={audience} onChange={(event) => setAudience(event.target.value)} />
          </div>
          <div className="field">
            <label className="l">3. Content mix</label>
            <div className="checks">
              {MIX.map((item) => (
                <label key={item} className={mix.includes(item) ? "on" : ""}><input type="checkbox" checked={mix.includes(item)} onChange={() => toggle(mix, item, setMix)} />{item}</label>
              ))}
            </div>
          </div>
          <div className="field">
            <label className="l">4. Three post ideas</label>
            {ideas.map((idea, index) => (
              <input key={index} type="text" className="idea" data-testid={`brief-idea-${index}`} placeholder={index === 0 ? "Idea 1 — e.g. Reel: 60-second cake decorating time-lapse" : `Idea ${index + 1}`} value={idea} onChange={(event) => setIdeas(ideas.map((value, item) => (item === index ? event.target.value : value)))} />
            ))}
          </div>
          <div className="field">
            <label className="l">5. Budget split <span>(₹15,000)</span></label>
            <input type="range" min={0} max={100} step={5} value={split} onChange={(event) => setSplit(Number(event.target.value))} />
            <div className="range-row"><span>Ads/boosts ₹{ads.toLocaleString("en-IN")}</span><span>Influencers ₹{influencers.toLocaleString("en-IN")}</span></div>
          </div>
          <div className="field">
            <label className="l">6. KPIs you&apos;ll track</label>
            <div className="checks">
              {KPIS.map((item) => (
                <label key={item} className={kpi.includes(item) ? "on" : ""}><input type="checkbox" checked={kpi.includes(item)} onChange={() => toggle(kpi, item, setKpi)} />{item}</label>
              ))}
            </div>
          </div>
          <button
            className="btn"
            data-testid="submit-brief"
            disabled={busy}
            onClick={() => {
              setBusy(true);
              void onSubmit({ objective, audience, mix, ideas, split, kpi }).then((saved) => {
                setBusy(false);
                if (saved) setResult(saved);
              });
            }}
          >
            {busy ? "Scoring…" : "Submit for feedback"}
          </button>
          <p style={{ fontSize: 12, color: "var(--muted)", fontWeight: 700, textAlign: "center", marginTop: 10 }}>Instant feedback follows the campaign rubric. SkillSetu stays free — there is no paid review.</p>
        </div>
      </div>
      {result ? (
        <div className="overlay">
          <div className="modal">
            <Score score={result.score} />
            <h3 style={{ textAlign: "center" }}>{result.score >= 80 ? "Client-ready plan!" : result.score >= 50 ? "Solid start!" : "Keep going!"}</h3>
            <p style={{ textAlign: "center" }}>{result.first ? "+50 XP · " : ""}Saved to your portfolio</p>
            <ul className="fb-list">
              {result.feedback.map((item) => (
                <li key={item.text}><span>{item.icon}</span><span>{item.text}</span></li>
              ))}
            </ul>
            <button className="btn ghost" onClick={() => setResult(null)}>Keep editing</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Score({ score }: { score: number }) {
  const color = score >= 80 ? "#58CC02" : score >= 50 ? "#FF9600" : "#FF4B4B";
  return (
    <div className="score-ring" style={{ background: `conic-gradient(${color} ${score * 3.6}deg,#EEE 0)` }}>
      <span style={{ color }} data-testid="brief-score">{score}</span>
    </div>
  );
}

export function League({
  progress,
  samples,
  learners,
  accountId,
  onTab,
  onToast,
}: {
  progress: Progress;
  samples: LeagueMember[];
  learners: { id: string; name: string; xp: number; streak: number; sample: boolean }[] | null;
  accountId: string | null;
  onTab: (tab: Tab) => void;
  onToast: (message: string) => void;
}) {
  const mine = { name: progress.name || "You", xp: progress.weeklyXp, color: "#0E7490", me: true, sample: false, streak: progress.streak };
  const others = learners
    ? learners.filter((row) => row.id !== accountId).map((row, index) => ({
        name: row.name,
        xp: row.xp,
        color: samples.find((sample) => sample.name === row.name)?.color ?? ["#FF9600", "#1CB0F6", "#00B894", "#FF4FA3", "#6C5CE7"][index % 5]!,
        me: false,
        sample: row.sample,
        streak: row.streak,
      }))
    : samples.map((sample) => ({ name: sample.name, xp: sample.xp, color: sample.color, me: false, sample: true, streak: 0 }));
  const rows = [mine, ...others].sort((a, b) => b.xp - a.xp || (a.me ? -1 : b.me ? 1 : 0));
  const ends = hoursUntilMondayIst();
  return (
    <div className="screen" data-testid="league-screen">
      <Top progress={progress} onToast={onToast} />
      <div className="scroll">
        <div className="league-head">
          <div className="league-shields">
            <Icon name="shield" size={64} color="#CD7F32" />
            <span className="dim"><Icon name="shield" size={44} color="#C0C0C0" /></span>
            <span className="dim"><Icon name="shield" size={44} color="#FFC800" /></span>
            <span className="dim"><Icon name="shield" size={44} color="#1CB0F6" /></span>
          </div>
          <h2>Bronze League</h2>
          <p>Top 5 move up to Silver · ends in {ends}</p>
        </div>
        {rows.map((row, index) => (
          <div key={`${row.name}-${index}`}>
            {index === 5 ? <div className="zone up">▲ Promotion zone</div> : null}
            {index === rows.length - 3 ? <div className="zone down">▼ Demotion zone</div> : null}
            <div className={`lb-row ${row.me ? "me" : ""}`} data-testid={row.me ? "me-row" : undefined} data-zone={leagueZone(index, rows.length)}>
              <span className={`rank ${index < 3 ? "top" : ""}`} style={index < 3 ? { background: ["#FFC800", "#C0C0C0", "#CD7F32"][index] } : undefined}>{index + 1}</span>
              <span className="av" style={{ background: row.color }}>{row.name[0]?.toUpperCase()}</span>
              <span className="nm">
                {row.name}
                {row.me ? " (you)" : ""}
                <small>{row.me ? `${progress.streak} day streak` : row.sample ? "Sample learner" : `${row.streak} day streak`}</small>
              </span>
              <span>{row.xp} XP</span>
            </div>
          </div>
        ))}
        <div className="disclaimer">Other learners marked as samples are fictional placeholders. Weekly XP resets every Monday, India time. Promotion is a label only — SkillSetu has no paid league.</div>
      </div>
      <Tabs active="leaderboard" onTab={onTab} />
    </div>
  );
}

export function Profile({
  progress,
  lessonCount,
  unitOneCount,
  certificates,
  account,
  goals,
  onTab,
  onToast,
  onSound,
  onGoal,
  onDemo,
  onReset,
  onLogout,
}: {
  progress: Progress;
  lessonCount: number;
  unitOneCount: number;
  certificates: { code: string; title: string; issuedAt: string }[];
  account: boolean;
  goals: { min: number; label: string }[];
  onTab: (tab: Tab) => void;
  onToast: (message: string) => void;
  onSound: () => void;
  onGoal: (minutes: number) => void;
  onDemo: () => void;
  onReset: () => void;
  onLogout: () => void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const unitOneDone = progress.completed.filter((id) => id.startsWith("0-")).length;
  const badges = evaluateBadges({
    completedCount: progress.completed.length,
    streak: progress.streak,
    perfectCount: progress.perfect,
    xp: progress.xp,
    unit1Done: unitComplete(progress.completed, 0),
    briefs: progress.briefs.length,
  }).map((badge) => ({
    ...badge,
    bg: { first: "#E6F6FF", fire: "#FFF1DC", perfect: "#E8FFE0", xp100: "#FFF8D6", unit1: "#DDF3F7", client: "#FFE8F3" }[badge.id] ?? "#EEE",
  }));
  const certs = [
    { title: "Marketing Basics", have: unitOneDone, need: unitOneCount },
    { title: "Digital Marketing Foundations", have: progress.completed.length, need: lessonCount },
  ];
  const joined = new Date(`${progress.joined}T00:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
  return (
    <div className="screen" data-testid="profile-screen">
      <Top progress={progress} onToast={onToast} />
      <div className="scroll">
        <div className="prof-head">
          <div className="avatar"><Mayu mood="happy" size={64} /></div>
          <div>
            <h2>{progress.name || "Learner"}</h2>
            <p>Joined {joined}</p>
            <p style={{ color: "var(--primary)" }}><Icon name="megaphone" size={14} /> Learning Digital Marketing</p>
          </div>
        </div>
        <div className="section" style={{ paddingTop: 16 }}>
          <h3>Statistics</h3>
          <div className="stats-grid">
            <div className="card"><Icon name="flame" size={28} color="#FF9600" /><div><b>{progress.streak}</b><span>Day streak</span></div></div>
            <div className="card"><Icon name="bolt" size={28} color="#FFC800" /><div><b data-testid="profile-xp">{progress.xp}</b><span>Total XP</span></div></div>
            <div className="card"><Icon name="book" size={28} color="#1CB0F6" /><div><b>{progress.completed.length}/{lessonCount}</b><span>Lessons done</span></div></div>
            <div className="card"><Icon name="shield" size={28} color="#CD7F32" /><div><b>Bronze</b><span>Current league</span></div></div>
          </div>
        </div>
        <div className="section">
          <h3>Badges <small>{badges.filter((badge) => badge.earned).length}/6</small></h3>
          <div className="badges">
            {badges.map((badge) => (
              <div key={badge.id} className={`badge ${badge.earned ? "" : "locked"}`} data-testid={`badge-${badge.id}`}>
                <div className="b" style={{ background: badge.bg }}>{badge.emoji}</div>
                <b>{badge.name}</b>
                <small>{badge.description}</small>
              </div>
            ))}
          </div>
        </div>
        <div className="section">
          <h3>Certificates</h3>
          {certs.map((cert) => {
            const ready = cert.have >= cert.need && cert.need > 0;
            const issued = certificates.find((item) => item.title === cert.title);
            return (
              <div key={cert.title} className={`card cert ${ready ? "" : "locked"}`} style={{ marginBottom: 8 }}>
                <span className="seal"><Icon name={ready ? "star" : "lock"} size={22} color="#fff" /></span>
                <div className="grow" style={{ flex: 1 }}>
                  <div style={{ fontWeight: 900 }}>{cert.title}</div>
                  <div style={{ fontSize: 12, color: "var(--muted)", fontWeight: 700 }}>{ready ? "Unlocked · tap to view" : `${cert.have}/${cert.need} lessons`}</div>
                  <div className="mini-prog"><i style={{ width: `${Math.min(100, (cert.have / Math.max(1, cert.need)) * 100)}%` }} /></div>
                </div>
                {ready ? <button className="btn sm" data-testid={`cert-${cert.title}`} onClick={() => setOpen(cert.title)}>View</button> : null}
                <span hidden>{issued?.code}</span>
              </div>
            );
          })}
        </div>
        <div className="section">
          <h3>Portfolio projects</h3>
          {progress.briefs.length ? progress.briefs.map((brief) => (
            <div key={brief.id} className="card list-item">
              <span className="ico" style={{ background: "#FFE6CC" }}>🧁</span>
              <div className="grow">
                <div className="t">{brief.title}</div>
                <div className="d">Score {brief.score}/100 · {new Date(`${brief.date}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</div>
              </div>
              <span className="pill on">{brief.score >= 80 ? "Client-ready" : "Draft"}</span>
            </div>
          )) : (
            <div className="card empty"><Icon name="briefcase" size={30} color="#CCC" /><br />Complete client briefs in Practice to build a portfolio you can show employers.</div>
          )}
        </div>
        <div className="section">
          <h3>Settings</h3>
          <div className="setting">
            <span><Icon name="sound" size={18} /> Sound effects</span>
            <button className={`toggle ${progress.sound ? "on" : ""}`} aria-label="Toggle sound" onClick={onSound} />
          </div>
          <div className="setting">
            <span>Daily goal</span>
            <select className="sel" value={progress.dailyGoal} data-testid="daily-goal" onChange={(event) => onGoal(Number(event.target.value))}>
              {goals.map((goal) => (
                <option key={goal.min} value={goal.min}>{goal.min} min · {goal.label}</option>
              ))}
            </select>
          </div>
          <div style={{ display: "grid", gap: 12, marginTop: 16 }}>
            {account ? <button className="btn ghost" data-testid="logout" onClick={onLogout}>Log out</button> : <button className="btn ghost" onClick={onDemo}>Load demo progress</button>}
            {account ? null : <button className="btn link" style={{ color: "var(--red)" }} onClick={onReset}>Reset all progress</button>}
          </div>
          <p className="about">SkillSetu by SES Academy · Free forever: no subscriptions, no ads, no paywalls.</p>
        </div>
      </div>
      <Tabs active="profile" onTab={onTab} />
      {open ? (
        <div className="overlay">
          <div className="modal">
            <div className="certificate" data-testid="certificate">
              <h4>SkillSetu · Certificate of Completion</h4>
              <Mayu mood="cheer" size={80} />
              <div style={{ fontSize: 13, color: "var(--muted)", fontWeight: 700 }}>This certifies that</div>
              <div className="who">{progress.name || "Learner"}</div>
              <div style={{ fontSize: 13, color: "var(--muted)", fontWeight: 700 }}>has completed</div>
              <h2>{open}</h2>
              <div style={{ fontSize: 11, color: "var(--muted)", fontWeight: 700 }}>
                {new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })} · ID {certificates.find((item) => item.title === open)?.code ?? "SKS-DM-SAMPLE"}
                <br />Issued free by SkillSetu, by SES Academy
                <br />Completion certificate — not a proctored credential
              </div>
            </div>
            <button className="btn ghost" style={{ marginTop: 16 }} onClick={() => setOpen(null)}>Close</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function hoursUntilMondayIst(now = new Date()) {
  const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
  const day = ist.getUTCDay();
  const daysToMonday = (8 - day) % 7 || 7;
  const into = ((ist.getUTCHours() * 60 + ist.getUTCMinutes()) * 60 + ist.getUTCSeconds()) * 1000;
  const hours = Math.max(1, Math.round((daysToMonday * 86400000 - into) / 3600000));
  return `${Math.floor(hours / 24)}d ${hours % 24}h`;
}

function Top({ progress, onToast }: { progress: Progress; onToast: (message: string) => void }) {
  return (
    <>
      <div className="statusbar" />
      <div className="topbar">
        <button className="skill-chip" aria-label="SkillSetu" onClick={() => onToast("SkillSetu · Learning Digital Marketing")}>
          <Icon name="feather" size={24} />
        </button>
        <button className={`stat streak ${progress.streak ? "" : "off"}`} onClick={() => onToast(progress.streak ? `${progress.streak} day streak!` : "Do a lesson today to start a streak!")}>
          <Icon name="flame" size={24} /><span>{progress.streak}</span>
        </button>
        <button className="stat xp" onClick={() => onToast(`${progress.xp} total XP earned`)}>
          <Icon name="bolt" size={24} /><span>{progress.xp}</span>
        </button>
        <button className="stat hearts" onClick={() => onToast(`${progress.hearts}/5 hearts. Review mistakes to earn one back, or take a free refill.`)}>
          <Icon name="heart" size={24} /><span>{progress.hearts}</span>
        </button>
      </div>
    </>
  );
}

function Tabs({ active, onTab }: { active: Tab; onTab: (tab: Tab) => void }) {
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
          <Icon name={item.icon} size={26} /><span>{item.label}</span>
        </button>
      ))}
    </nav>
  );
}
