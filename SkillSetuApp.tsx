import { useEffect, useRef, useState } from "react";
import { useFonts } from "@expo-google-fonts/nunito/useFonts";
import { Nunito_700Bold } from "@expo-google-fonts/nunito/700Bold";
import { Nunito_800ExtraBold } from "@expo-google-fonts/nunito/800ExtraBold";
import { Nunito_900Black } from "@expo-google-fonts/nunito/900Black";
import {
  buildLesson,
  dailyChallengeExercises,
  drillExercises,
  goalXp,
  listLessons,
  pack,
  reviewExercises,
} from "@skillsetu/content";
import { tokens } from "@skillsetu/config";
import {
  awardLessonXp,
  canCheck,
  checkSession,
  continueSession,
  createSession,
  currentExercise,
  evaluateBadges,
  heartsAfterMistake,
  heartsCostApplies,
  leagueZone,
  sessionAccuracy,
  scoreBrief,
  sessionSeconds,
  withAnswer,
  type BriefInput,
  type LessonKind,
  type LessonSession,
} from "@skillsetu/engine";
import { Animated, Linking, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View, type TextStyle, type ViewStyle } from "react-native";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { Mayu } from "./Mayu";
import { Icon } from "./Icon";
import { call, login, register, type AccountUser, type Progress } from "./api";
import {
  OFFLINE,
  applyOfflineBrief,
  emptyOffline,
  finishOfflineLesson,
  loadOffline,
  sampleLeague,
  saveOffline,
  type OfflineState,
} from "./offline";

const lessons = listLessons();
const OFFSETS = [0, -46, -72, -46, 0, 46, 72, 46];
const FONT = "Nunito_800ExtraBold";
const FONT_BLACK = "Nunito_900Black";

type Tab = "learn" | "practice" | "league" | "profile";
type Attempt = { exerciseId: string; answer: number | string | string[] };

interface Play {
  session: LessonSession;
  clientId: string;
  drillType: string | null;
  attempts: Attempt[];
  refillAt: number | null;
  sheet: { ok: boolean; explain: string } | null;
}

interface Summary {
  xp: number;
  accuracy: number;
  title: string;
  seconds: number;
  extended: boolean;
  streak: number;
  pending: boolean;
}

let leagueCache: { at: number; rows: { name: string; xp: number; sample: boolean }[] } | null = null;

export default function App() {
  useEffect(() => {
    void SplashScreen.preventAutoHideAsync().catch(() => undefined);
  }, []);
  const [fontsLoaded] = useFonts({ Nunito_700Bold, Nunito_800ExtraBold, Nunito_900Black });
  const [user, setUser] = useState<AccountUser | null>(null);
  const [tab, setTab] = useState<Tab>("learn");
  const [play, setPlay] = useState<Play | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [briefOpen, setBriefOpen] = useState(false);
  const [note, setNote] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [ready, setReady] = useState(!OFFLINE);
  const meta = useRef<OfflineState | null>(null);

  useEffect(() => {
    if (fontsLoaded && ready) void SplashScreen.hideAsync().catch(() => undefined);
  }, [fontsLoaded, ready]);

  useEffect(() => {
    if (!OFFLINE) return;
    void loadOffline().then((state) => {
      meta.current = state;
      if (state.onboarded) setUser(state.user);
      setReady(true);
    });
  }, []);

  function remember(next: AccountUser, patch?: Partial<OfflineState>) {
    setUser(next);
    if (!OFFLINE || !meta.current) return;
    meta.current = { ...meta.current, ...patch, user: next };
    void saveOffline(meta.current);
  }

  if (!fontsLoaded || !ready) return <Skeleton />;
  if (!user) {
    return OFFLINE ? (
      <Onboarding
        onStart={(name) => {
          const state = emptyOffline(name.trim());
          state.onboarded = true;
          meta.current = state;
          setUser(state.user);
          void saveOffline(state);
        }}
      />
    ) : (
      <Auth onUser={setUser} />
    );
  }

  function start(kind: LessonKind, lessonId?: string, drillType?: string) {
    if (!user) return;
    if (user.progress.hearts <= 0 && heartsCostApplies(kind)) {
      setNote("Out of hearts. Take a free refill on your profile.");
      setTab("profile");
      return;
    }
    const lesson = lessons.find((item) => item.id === lessonId);
    const exercises =
      kind === "lesson" && lesson
        ? buildLesson(lesson.unitIndex, lesson.lessonIndex)
        : kind === "challenge"
          ? dailyChallengeExercises(Math.floor(Date.now() / 86400000))
          : kind === "review"
            ? reviewExercises(user.progress.mistakes)
            : drillExercises((drillType as "headline") ?? "headline");
    if (!exercises.length) {
      setNote(kind === "review" ? "No mistakes to review" : "Nothing to practise yet");
      return;
    }
    const clientId = `fin_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
    setSummary(null);
    setBriefOpen(false);
    setSelected(null);
    setPlay({
      session: createSession({
        kind,
        exercises,
        title: lesson?.title ?? (kind === "challenge" ? "Daily Challenge" : kind === "review" ? "Mistakes Review" : "Skill drill"),
        lessonId: lesson?.id ?? null,
        repeat: lesson ? user.progress.completed.includes(lesson.id) : false,
      }),
      clientId,
      drillType: drillType ?? null,
      attempts: [],
      refillAt: null,
      sheet: null,
    });
  }

  function check() {
    if (!user || !play || !canCheck(play.session) || play.session.answer == null) return;
    const answered = play.session.answer;
    const outcome = checkSession(play.session);
    const hearts = outcome.grade.ok ? user.progress.hearts : heartsAfterMistake(user.progress.hearts, play.session.kind);
    let mistakes = user.progress.mistakes;
    if (!outcome.grade.ok) {
      if (!mistakes.includes(outcome.exerciseId)) mistakes = [...mistakes, outcome.exerciseId];
    } else if (play.session.kind === "review") {
      mistakes = mistakes.filter((id) => id !== outcome.exerciseId);
    }
    const nextUser = { ...user, progress: { ...user.progress, hearts, mistakes } };
    if (OFFLINE) remember(nextUser, hearts !== user.progress.hearts ? { heartsUpdatedAt: Date.now() } : undefined);
    else setUser(nextUser);
    setPlay({
      ...play,
      session: outcome.session,
      attempts: [...play.attempts, { exerciseId: outcome.exerciseId, answer: answered }],
      sheet: {
        ok: outcome.grade.ok,
        explain: outcome.grade.ok ? outcome.explain : `${outcome.grade.right}. ${outcome.explain}`,
      },
    });
  }

  async function next() {
    if (!user || !play || saving) return;
    const advanced = continueSession(play.session);
    if (!advanced.done) {
      setPlay({ ...play, session: advanced.session, sheet: null });
      if (user.progress.hearts <= 0 && heartsCostApplies(play.session.kind)) setNote("Out of hearts. Refill to keep going, or end the lesson.");
      return;
    }
    const accuracy = sessionAccuracy(advanced.session);
    if (OFFLINE && meta.current) {
      const finished = finishOfflineLesson(meta.current, advanced.session);
      meta.current = finished.state;
      setUser(finished.state.user);
      void saveOffline(finished.state);
      setSummary({
        xp: finished.summary.xp,
        accuracy: finished.summary.accuracy,
        title: advanced.session.title,
        seconds: sessionSeconds(advanced.session),
        extended: finished.summary.extended,
        streak: finished.summary.streak,
        pending: false,
      });
      setPlay(null);
      return;
    }
    const award = awardLessonXp({ kind: advanced.session.kind, repeat: advanced.session.repeat, accuracy, replaysAlreadyToday: 0 });
    setSummary({
      xp: award.xp,
      accuracy,
      title: advanced.session.title,
      seconds: sessionSeconds(advanced.session),
      extended: true,
      streak: Math.max(1, user.progress.streak),
      pending: true,
    });
    setPlay(null);
    setSaving(true);
    try {
      const body = (await call("/api/sessions/finish", {
        method: "POST",
        body: JSON.stringify({
          clientId: play.clientId,
          kind: play.session.kind,
          lessonId: play.session.lessonId,
          drillType: play.drillType,
          startedAt: play.session.startedAt,
          refillAt: play.refillAt,
          attempts: play.attempts,
        }),
      })) as { summary?: { xp: number; accuracy: number; extended?: boolean }; progress: Progress };
      setUser({ ...user, progress: body.progress });
      setSummary({
        xp: body.summary?.xp ?? award.xp,
        accuracy: body.summary?.accuracy ?? accuracy,
        title: advanced.session.title,
        seconds: sessionSeconds(advanced.session),
        extended: body.summary?.extended ?? true,
        streak: body.progress.streak,
        pending: false,
      });
    } catch (err) {
      setNote(err instanceof Error ? err.message : "Couldn't save this lesson");
    } finally {
      setSaving(false);
    }
  }

  if (play) {
    return (
      <LessonScreen
        play={play}
        hearts={user.progress.hearts}
        onAnswer={(answer) => setPlay({ ...play, session: withAnswer(play.session, answer) })}
        onCheck={check}
        onNext={() => void next()}
        onQuit={() => {
          if (OFFLINE) {
            if (meta.current) void saveOffline(meta.current);
            setPlay(null);
            return;
          }
          if (play.attempts.length) {
            void call("/api/sessions/finish", {
              method: "POST",
              body: JSON.stringify({
                clientId: play.clientId,
                kind: play.session.kind,
                lessonId: play.session.lessonId,
                drillType: play.drillType,
                refillAt: play.refillAt,
                attempts: play.attempts,
              }),
            }).catch(() => undefined);
          }
          setPlay(null);
        }}
        onRefill={() => {
          setPlay({ ...play, refillAt: play.attempts.length });
          const nextUser = { ...user, progress: { ...user.progress, hearts: 5 } };
          if (OFFLINE) remember(nextUser, { heartsUpdatedAt: Date.now() });
          else setUser(nextUser);
          setNote("");
        }}
      />
    );
  }

  return (
    <View style={styles.shell}>
      <StatusBar style="dark" />
      {summary ? (
        <Complete summary={summary} progress={user.progress} onContinue={() => setSummary(null)} />
      ) : (
        <>
          <Header progress={user.progress} />
          {note ? <Text style={styles.note}>{note}</Text> : null}
          {tab === "learn" ? (
            <Path
              progress={user.progress}
              selected={selected}
              onSelect={setSelected}
              onStart={(id) => start("lesson", id)}
            />
          ) : null}
          {tab === "practice" ? (
            <Practice
              progress={user.progress}
              onChallenge={() => start("challenge")}
              onReview={() => start("review")}
              onDrill={(type) => start("drill", undefined, type)}
              onBrief={() => setBriefOpen(true)}
            />
          ) : null}
          {tab === "league" ? (
            <League
              name={user.progress.name || "You"}
              xp={user.progress.weeklyXp}
              rows={OFFLINE ? sampleLeague(user.progress.name, user.progress.weeklyXp) : undefined}
            />
          ) : null}
          {tab === "profile" ? (
            <Profile
              user={user}
              offline={OFFLINE}
              onRefill={async () => {
                if (OFFLINE) {
                  remember({ ...user, progress: { ...user.progress, hearts: 5 } }, { heartsUpdatedAt: Date.now() });
                  setNote("Hearts refilled for free");
                  return;
                }
                const body = (await call("/api/me/hearts", { method: "POST" })) as { user: AccountUser };
                setUser(body.user);
                setNote("Hearts refilled for free");
              }}
              onLogout={() => {
                setUser(null);
                setTab("learn");
              }}
              onReset={() => {
                const fresh = emptyOffline();
                meta.current = fresh;
                setUser(null);
                setTab("learn");
                setNote("");
                void saveOffline(fresh);
              }}
            />
          ) : null}
          {briefOpen ? (
            <Brief
              onClose={() => setBriefOpen(false)}
              onSubmit={async (input) => {
                if (OFFLINE && meta.current) {
                  const scored = scoreBrief(input);
                  const applied = applyOfflineBrief(meta.current, scored.score);
                  meta.current = applied.state;
                  setUser(applied.state.user);
                  void saveOffline(applied.state);
                  return { score: scored.score, feedback: scored.feedback };
                }
                const body = (await call("/api/briefs", { method: "POST", body: JSON.stringify(input) })) as {
                  score: number;
                  progress: Progress;
                  feedback: { icon: string; text: string }[];
                };
                setUser({ ...user, progress: body.progress });
                return { score: body.score, feedback: body.feedback };
              }}
            />
          ) : (
            <Tabs tab={tab} onTab={(next) => { setNote(""); setTab(next); }} />
          )}
        </>
      )}
    </View>
  );
}

function Skeleton() {
  return (
    <View style={[styles.shell, { padding: 24, gap: 16 }]}>
      <View style={styles.boneLg} />
      <View style={styles.banner} />
      <View style={{ alignItems: "center", gap: 18, marginTop: 12 }}>
        <View style={styles.boneNode} />
        <View style={styles.boneNode} />
        <View style={styles.boneNode} />
      </View>
    </View>
  );
}

function Onboarding({ onStart }: { onStart: (name: string) => void }) {
  const [name, setName] = useState("");
  return (
    <View style={styles.shell} testID="onboarding">
      <ScrollView contentContainerStyle={styles.pad}>
        <View style={styles.center}>
          <Mayu mood="cheer" size={150} />
          <Text style={styles.brand}>SkillSetu</Text>
          <Text style={styles.lead}>Review build 0.1.0. This copy stays on this phone — no account and no internet.</Text>
        </View>
        <Field value={name} onChange={setName} placeholder="Name (optional)" testID="ob-name" capitalize="words" />
        <Button label="Start learning" testID="ob-start" onPress={() => onStart(name)} />
      </ScrollView>
      <StatusBar style="dark" />
    </View>
  );
}

async function sendReview(stars: number, comment: string) {
  const message = ["SkillSetu review build 0.1.0", `Rating: ${stars}/5`, "", comment.trim() || "(no comment)"].join("\n");
  try {
    await Share.share({ title: "SkillSetu review", message });
  } catch {
    const url = `mailto:?subject=${encodeURIComponent("SkillSetu review 0.1.0")}&body=${encodeURIComponent(message)}`;
    await Linking.openURL(url);
  }
}

function FeedbackBox() {
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState("");
  const [sent, setSent] = useState("");
  return (
    <View style={styles.card} testID="feedback">
      <Text style={styles.popTitle}>Send feedback</Text>
      <Text style={styles.muted}>Star rating and a note. This opens your share sheet or email — nothing is uploaded from the app.</Text>
      <View style={styles.stars}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable key={n} onPress={() => setStars(n)} hitSlop={8} testID={`star-${n}`}>
            <Text style={[styles.star, { color: n <= stars ? tokens.yellow : "#C5CDD0" }]}>{n <= stars ? "★" : "☆"}</Text>
          </Pressable>
        ))}
      </View>
      <TextInput
        style={[styles.input, { minHeight: 96, textAlignVertical: "top" }]}
        value={comment}
        onChangeText={setComment}
        placeholder="What should we change?"
        placeholderTextColor={tokens.muted}
        multiline
        testID="feedback-comment"
      />
      <Button
        label="Send feedback"
        disabled={stars < 1}
        testID="send-feedback"
        onPress={() => {
          void sendReview(stars, comment).then(() => setSent("Share sheet opened. Send it by email or WhatsApp."));
        }}
      />
      {sent ? <Text style={styles.muted}>{sent}</Text> : null}
    </View>
  );
}

function ResetProgress({ onReset }: { onReset: () => void }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <Button
      label={confirm ? "Erase progress on this phone" : "Reset progress"}
      tone="ghost"
      onPress={() => {
        if (!confirm) {
          setConfirm(true);
          return;
        }
        onReset();
      }}
    />
  );
}

function Auth({ onUser }: { onUser: (user: AccountUser) => void }) {
  const [mode, setMode] = useState<"register" | "login">("register");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [age, setAge] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <View style={styles.shell}>
      <ScrollView contentContainerStyle={styles.pad}>
        <View style={styles.center}>
          <Mayu mood="cheer" size={150} />
          <Text style={styles.brand}>SkillSetu</Text>
          <Text style={styles.lead}>Digital marketing, 5 minutes a day. Free forever.</Text>
        </View>
        {mode === "register" ? <Field value={name} onChange={setName} placeholder="First name" /> : null}
        <Field value={email} onChange={setEmail} placeholder="Email" />
        <Field value={password} onChange={setPassword} placeholder="Password (8+ characters)" secure />
        {mode === "register" ? (
          <Pressable style={styles.age} onPress={() => setAge(!age)}>
            <View style={[styles.ageBox, age && { backgroundColor: tokens.primary }]}>{age ? <Icon name="check" size={16} color="#fff" /> : null}</View>
            <Text style={styles.body}>I am 13 or older, or I have a guardian's permission.</Text>
          </Pressable>
        ) : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Button
          label={busy ? "Saving…" : mode === "login" ? "Log in" : "Create free account"}
          disabled={busy}
          onPress={() => {
            setBusy(true);
            setError("");
            const task = mode === "login" ? login(email.trim(), password) : register({ email: email.trim(), password, name: name.trim(), ageConfirmed: age });
            task.then(onUser).catch((err: Error) => setError(err.message)).finally(() => setBusy(false));
          }}
        />
        <Pressable onPress={() => setMode(mode === "login" ? "register" : "login")}>
          <Text style={styles.link}>{mode === "login" ? "Need an account? Create one" : "I already have an account"}</Text>
        </Pressable>
      </ScrollView>
      <StatusBar style="dark" />
    </View>
  );
}

function Path({
  progress,
  selected,
  onSelect,
  onStart,
}: {
  progress: Progress;
  selected: string | null;
  onSelect: (id: string | null) => void;
  onStart: (id: string) => void;
}) {
  const current = lessons.find((lesson) => !progress.completed.includes(lesson.id));
  const target = goalXp(progress.dailyGoal);
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 24 }} testID="path-screen">
      <View style={styles.daily}>
        <Icon name="target" size={28} color={tokens.orange} />
        <View style={{ flex: 1 }}>
          <View style={styles.rowBetween}>
            <Text style={styles.dailyLabel}>Daily goal</Text>
            <Text style={styles.muted}>{progress.daily.xp}/{target} XP</Text>
          </View>
          <View style={styles.track}>
            <View style={[styles.trackFill, { width: `${Math.min(100, (progress.daily.xp / target) * 100)}%` }]} />
          </View>
        </View>
      </View>
      {pack.units.map((unit, unitIndex) => (
        <View key={unit.id} style={{ marginTop: 8 }}>
          <View style={[styles.banner, { backgroundColor: unit.color, shadowColor: unit.shade }]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.bannerKicker}>Unit {unitIndex + 1}</Text>
              <Text style={styles.bannerTitle}>{unit.title}</Text>
              <Text style={styles.bannerDesc}>{unit.desc}</Text>
            </View>
            <View style={styles.guide}><Icon name="book" size={22} color="#fff" /></View>
          </View>
          <View>
            {unit.lessons.map((title, lessonIndex) => {
              const id = `${unitIndex}-${lessonIndex}`;
              const state = progress.completed.includes(id) ? "done" : current?.id === id ? "current" : "locked";
              const offset = OFFSETS[lessonIndex % OFFSETS.length]! * (unitIndex % 2 ? -1 : 1);
              return (
                <View key={id}>
                  <View style={{ alignItems: "center", transform: [{ translateX: offset }], marginVertical: 6 }}>
                    {state === "current" ? <Text style={[styles.startTip, { backgroundColor: unit.color }]}>START</Text> : null}
                    <View style={{ backgroundColor: state === "locked" ? "#C5D0D3" : unit.shade, borderRadius: 40, paddingBottom: 5 }}>
                      <Pressable
                        disabled={state === "locked"}
                        onPress={() => onSelect(selected === id ? null : id)}
                        style={[
                          styles.circle,
                          state === "done" && { backgroundColor: unit.color, borderBottomColor: unit.color },
                          state === "current" && { backgroundColor: unit.color, borderColor: "#fff", borderWidth: 6 },
                          state === "locked" && styles.circleLocked,
                        ]}
                      >
                        <Icon name={state === "done" ? "check" : state === "locked" ? "lock" : "star"} size={32} color={state === "locked" ? "#B0B8BC" : "#fff"} />
                      </Pressable>
                    </View>
                  </View>
                  {selected === id ? (
                    <View style={[styles.pop, { backgroundColor: state === "locked" ? "#fff" : unit.color }]}>
                      <Text style={[styles.popTitle, state !== "locked" && { color: "#fff" }]}>{title}</Text>
                      <Text style={[styles.popBody, state !== "locked" && { color: "rgba(255,255,255,.9)" }]}>
                        {state === "locked" ? "Finish the lessons above to unlock this." : state === "done" ? "Practise again · +5 XP" : "Start · +10 XP"}
                      </Text>
                      {state !== "locked" ? <Button label={state === "done" ? "Practise again" : "Start"} tone="white" onPress={() => onStart(id)} /> : null}
                    </View>
                  ) : null}
                  {lessonIndex === 2 ? (
                    <View style={[styles.mascot, unitIndex % 2 ? { left: 8 } : { right: 8 }]} pointerEvents="none">
                      <Mayu mood={unitIndex % 3 === 0 ? "happy" : unitIndex % 3 === 1 ? "think" : "cheer"} size={84} />
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

function LessonScreen({
  play,
  hearts,
  onAnswer,
  onCheck,
  onNext,
  onQuit,
  onRefill,
}: {
  play: Play;
  hearts: number;
  onAnswer: (answer: number | string | string[]) => void;
  onCheck: () => void;
  onNext: () => void;
  onQuit: () => void;
  onRefill: () => void;
}) {
  const exercise = currentExercise(play.session);
  const slide = useRef(new Animated.Value(240)).current;
  useEffect(() => {
    if (!play.sheet) {
      slide.setValue(240);
      return;
    }
    Animated.timing(slide, { toValue: 0, duration: 220, useNativeDriver: true }).start();
  }, [play.sheet, slide]);
  if (!exercise) return null;
  const answer = play.session.answer;
  const ready = canCheck(play.session);
  const width = Math.min(100, (play.session.correct / play.session.total) * 100);
  return (
    <View style={styles.shell} testID="lesson-screen">
      <View style={styles.lessonTop}>
        <Pressable onPress={onQuit} hitSlop={12}><Icon name="close" size={22} color={tokens.muted} /></Pressable>
        <View style={[styles.track, { flex: 1 }]}><View style={[styles.trackFill, { width: `${width}%`, backgroundColor: tokens.green }]} /></View>
        <Icon name="heart" size={22} color={tokens.red} />
        <Text style={styles.heartCount}>{hearts}</Text>
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.pad}>
        <View style={styles.rowBetween}>
          <View style={{ flex: 1 }}>
            <Text style={styles.kicker}>{(play.session.tries[exercise.id] ? "Try again · " : "") + label(exercise.type)}</Text>
            <Text style={styles.prompt}>{exercise.prompt}</Text>
          </View>
          <Mayu mood={play.sheet ? (play.sheet.ok ? "cheer" : "sad") : "think"} size={72} />
        </View>
        {exercise.type === "mcq"
          ? (exercise.options ?? []).map((option, index) => {
              const picked = answer === index;
              const correct = play.sheet && index === Number(exercise.answer);
              const wrong = play.sheet && picked && !correct;
              return (
                <Choice key={option} selected={picked} ok={Boolean(correct)} bad={Boolean(wrong)} disabled={Boolean(play.sheet)} onPress={() => onAnswer(index)} label={`${index + 1}.  ${option}`} />
              );
            })
          : null}
        {exercise.type === "fill" ? (
          <View>
            <Text style={styles.promptSm}>{exercise.before} [{typeof answer === "string" && answer ? answer : "____"}] {exercise.after}</Text>
            <View style={styles.wrap}>
              {(exercise.chips ?? []).map((chip) => (
                <Pressable key={chip} onPress={() => onAnswer(chip)} style={[styles.chip, answer === chip && styles.chipOn]}>
                  <Text style={styles.chipText}>{chip}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}
        {exercise.type === "order" ? (
          <View>
            <Text style={styles.promptSm}>{(Array.isArray(answer) ? answer : []).join("  →  ") || "Tap the stages in order"}</Text>
            <View style={styles.wrap}>
              {(play.session.shuffled ?? exercise.items ?? []).map((item) => (
                <Pressable
                  key={item}
                  style={[styles.chip, Array.isArray(answer) && answer.includes(item) && styles.chipOn]}
                  onPress={() => {
                    const placed = Array.isArray(answer) ? answer : [];
                    if (placed.includes(item) || placed.length >= (exercise.items?.length ?? 0)) return;
                    onAnswer([...placed, item]);
                  }}
                >
                  <Text style={styles.chipText}>{item}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}
        {exercise.type === "spot" ? (
          <View style={styles.wrap}>
            {Object.entries(exercise.hotspots ?? {}).map(([id, name]) => {
              const picked = answer === id;
              const correct = Boolean(play.sheet && exercise.correct === id);
              const wrong = Boolean(play.sheet && picked && exercise.correct !== id);
              return (
                <Pressable key={id} onPress={() => onAnswer(id)} style={[styles.chip, picked && styles.chipOn, correct && styles.chipOk, wrong && styles.chipBad]}>
                  <Text style={styles.chipText}>{name}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
        {exercise.type === "headline" || exercise.type === "meta" ? (
          <View>
            <TextInput
              style={styles.input}
              value={typeof answer === "string" ? answer : ""}
              placeholder={exercise.type === "headline" ? "Your headline" : "Your title tag"}
              onChangeText={onAnswer}
            />
            <Text style={styles.muted}>
              {(typeof answer === "string" ? answer.length : 0)}/{exercise.type === "headline" ? exercise.max ?? 30 : 60} characters
              {exercise.keyword ? ` · include “${exercise.keyword}”` : ""}
            </Text>
          </View>
        ) : null}
      </ScrollView>
      {play.sheet ? (
        <Animated.View style={[styles.sheet, play.sheet.ok ? styles.sheetOk : styles.sheetBad, { transform: [{ translateY: slide }] }]}>
          <Text style={styles.sheetTitle}>{play.sheet.ok ? "Nicely done!" : "Not quite"}</Text>
          <Text style={styles.body}>{play.sheet.explain}</Text>
          {hearts <= 0 && heartsCostApplies(play.session.kind) ? <Button label="Refill hearts for free" tone="white" onPress={onRefill} /> : null}
          <Button label="Continue" tone={play.sheet.ok ? "green" : "red"} onPress={onNext} />
        </Animated.View>
      ) : (
        <View style={styles.foot}><Button label="Check" disabled={!ready} onPress={onCheck} /></View>
      )}
      <StatusBar style="dark" />
    </View>
  );
}

function Complete({ summary, progress, onContinue }: { summary: Summary; progress: Progress; onContinue: () => void }) {
  const target = goalXp(progress.dailyGoal);
  return (
    <View style={[styles.shell, styles.center, { padding: 20 }]} testID="complete-screen">
      <Confetti />
      <Mayu mood="cheer" size={150} />
      <Text style={styles.completeTitle}>Lesson complete!</Text>
      <Text style={styles.lead}>{summary.title}</Text>
      <View style={styles.statRow}>
        <StatCard label="Total XP" value={`+${summary.xp}`} color="#FFC800" icon="bolt" />
        <StatCard label="Accuracy" value={`${summary.accuracy}%`} color={tokens.green} icon="target" />
        <StatCard label="Time" value={formatTime(summary.seconds)} color={tokens.blue} icon="refresh" />
      </View>
      <View style={styles.streakCard}>
        <Icon name="flame" size={28} color={tokens.orange} />
        <View>
          <Text style={styles.popTitle}>{summary.streak} day streak{summary.extended ? " — extended!" : ""}</Text>
          <Text style={styles.muted}>Come back tomorrow to keep it going.</Text>
        </View>
      </View>
      <Text style={styles.muted}>Daily goal: {progress.daily.xp}/{target} XP</Text>
      <Button label="Continue" onPress={onContinue} />
      <StatusBar style="dark" />
    </View>
  );
}

function Practice({
  progress,
  onChallenge,
  onReview,
  onDrill,
  onBrief,
}: {
  progress: Progress;
  onChallenge: () => void;
  onReview: () => void;
  onDrill: (type: string) => void;
  onBrief: () => void;
}) {
  const brief = progress.briefs.find((item) => item.id === "bakery");
  const drills = [
    ["headline", "Ad Headline Lab", "Write Google Ads headlines under 30 characters", "#FFF1DC", "megaphone", tokens.orange],
    ["meta", "SEO Title Lab", "Craft title tags that don't get cut off", "#E6F6FF", "search", tokens.blue],
    ["order", "Funnel & Journey Builder", "Order stages, steps and loops", "#DDF3F7", "refresh", tokens.primary],
    ["spot", "Ad Doctor", "Find mistakes in real-looking ads", "#FFE8F3", "eye", "#FF4FA3"],
  ] as const;
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.pad} testID="practice-screen">
      <Text style={styles.h1}>Practice</Text>
      <View style={[styles.hero, { backgroundColor: "#FF9600", shadowColor: "#D97F00" }]}>
        <Text style={styles.tag}>Daily challenge · +15 XP</Text>
        <Text style={styles.heroTitle}>3-Question Sprint</Text>
        <Text style={styles.heroBody}>Quick-fire questions from across the course. New set every day.</Text>
        <View style={{ alignSelf: "flex-start" }}><Button label="Start challenge" tone="white" onPress={onChallenge} /></View>
        <View style={styles.heroArt}><Mayu mood="cheer" size={96} /></View>
      </View>
      <View style={styles.rowBetween}>
        <Text style={styles.h2}>Client briefs</Text>
        <Text style={styles.kicker}>Real-world tasks</Text>
      </View>
      <View style={[styles.hero, { backgroundColor: tokens.primary, shadowColor: tokens.primaryDark }]}>
        <Text style={styles.tag}>Client brief · +50 XP</Text>
        <Text style={styles.heroTitle}>Plan an Instagram campaign for a local bakery in Chennai</Text>
        <Text style={styles.heroBody}>Chennai Bakes, T. Nagar · Budget ₹15,000/month · Goal: +30% weekend orders</Text>
        <View style={{ alignSelf: "flex-start" }}><Button label={brief ? `Improve · score ${brief.score}` : "Open brief"} tone="white" onPress={onBrief} /></View>
      </View>
      <LockRow icon="🧵" title="SEO audit: Coimbatore textile store" detail="Unlocks after Unit 2 · SEO" />
      <LockRow icon="🦷" title="Google Ads plan: Madurai dental clinic" detail="Unlocks after Unit 4 · Google Ads" />
      <Text style={styles.h2}>Mistakes review</Text>
      <View style={styles.card}>
        <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
          <Mayu mood={progress.mistakes.length ? "think" : "happy"} size={64} />
          <View style={{ flex: 1 }}>
            <Text style={styles.popTitle}>{progress.mistakes.length ? `${progress.mistakes.length} mistakes to review` : "No mistakes to review"}</Text>
            <Text style={styles.muted}>Fix them to earn a heart back. Hearts are never for sale.</Text>
          </View>
        </View>
        <Button label={progress.mistakes.length ? "Review mistakes" : "All clear"} tone="red" disabled={!progress.mistakes.length} onPress={onReview} />
      </View>
      <Text style={styles.h2}>Skill drills</Text>
      {drills.map(([type, name, desc, bg, icon, color]) => (
        <Pressable key={type} onPress={() => onDrill(type)} style={styles.drill}>
          <View style={[styles.ico, { backgroundColor: bg }]}><Icon name={icon} size={22} color={color} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.popTitle}>{name}</Text>
            <Text style={styles.muted}>{desc}</Text>
          </View>
          <Icon name="back" size={18} color="#C5CDD0" />
        </Pressable>
      ))}
    </ScrollView>
  );
}

function LockRow({ icon, title, detail }: { icon: string; title: string; detail: string }) {
  return (
    <View style={styles.drill}>
      <View style={[styles.ico, { backgroundColor: tokens.soft }]}><Text style={{ fontSize: 22 }}>{icon}</Text></View>
      <View style={{ flex: 1 }}>
        <Text style={styles.popTitle}>{title}</Text>
        <Text style={styles.muted}>{detail}</Text>
      </View>
      <Icon name="lock" size={18} color="#C5CDD0" />
    </View>
  );
}

function Brief({
  onClose,
  onSubmit,
}: {
  onClose: () => void;
  onSubmit: (input: BriefInput) => Promise<{ score: number; feedback: { icon: string; text: string }[] }>;
}) {
  const [audience, setAudience] = useState("Parents aged 25-40 in T. Nagar and Adyar planning birthday cakes");
  const [score, setScore] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ icon: string; text: string }[]>([]);
  const [error, setError] = useState("");
  return (
    <View style={[styles.shell, StyleSheet.absoluteFill, { backgroundColor: "#fff" }]}>
      <ScrollView contentContainerStyle={styles.pad}>
        <Pressable onPress={onClose} hitSlop={8}><Text style={styles.link}>Back</Text></Pressable>
        <Mayu mood="think" size={96} />
        <Text style={styles.h1}>Chennai Bakes</Text>
        <Text style={styles.lead}>Plan an Instagram campaign. Budget ₹15,000/month.</Text>
        <Field value={audience} onChange={setAudience} placeholder="Who is the audience?" />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {score !== null ? <Text style={styles.xpBig}>{score}/100</Text> : null}
        {feedback.map((item) => (
          <Text key={item.text} style={styles.body}>{item.icon} {item.text}</Text>
        ))}
        <Button
          label="Submit for feedback"
          onPress={() => {
            setError("");
            void onSubmit({
              objective: "smart",
              audience,
              mix: ["Reels", "Carousels", "Stories with polls"],
              ideas: [
                "Reel: 60-second eggless cake decorating time-lapse",
                "Carousel of festival cake designs for Diwali weekend",
                "Story poll asking which flavour to bake this Saturday",
              ],
              split: 70,
              kpi: ["Reach", "DM enquiries", "Weekend orders"],
            })
              .then((saved) => {
                setScore(saved.score);
                setFeedback(saved.feedback);
              })
              .catch((err: Error) => setError(err.message));
          }}
        />
      </ScrollView>
    </View>
  );
}

function League({ name, xp, rows: preset }: { name: string; xp: number; rows?: { name: string; xp: number; sample: boolean }[] }) {
  const [fetched, setFetched] = useState<{ name: string; xp: number; sample: boolean }[] | null>(leagueCache && Date.now() - leagueCache.at < 30_000 ? leagueCache.rows : null);
  const [error, setError] = useState("");
  const rows = preset ?? fetched;
  useEffect(() => {
    if (preset) return;
    if (fetched && leagueCache && Date.now() - leagueCache.at < 30_000) return;
    void call("/api/leaderboard")
      .then((body) => {
        const board = body as { learners: { name: string; xp: number; sample: boolean }[] };
        const mine = { name: `${name} (you)`, xp, sample: false };
        const others = board.learners.filter((row) => row.name !== name);
        const next = [mine, ...others].sort((a, b) => b.xp - a.xp || (a.sample === b.sample ? 0 : a.sample ? 1 : -1));
        leagueCache = { at: Date.now(), rows: next };
        setFetched(next);
      })
      .catch((err: Error) => setError(err.message));
  }, [name, xp, preset, fetched]);
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.pad}>
      <Text style={styles.h1}>Bronze League</Text>
      <Text style={styles.lead}>This week’s XP. Sample learners are fictional. Resets Monday, India time.</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {!rows
        ? [0, 1, 2, 3, 4].map((item) => <View key={item} style={[styles.bone, { marginTop: 10 }]} />)
        : rows.map((row, index) => (
            <View key={`${row.name}-${index}`}>
              {index === 5 ? <Text style={styles.zone}>Promotion zone</Text> : null}
              {index === Math.max(0, rows.length - 3) ? <Text style={styles.zone}>Demotion zone</Text> : null}
              <View style={[styles.drill, row.name.includes("(you)") && { borderColor: tokens.primary, backgroundColor: tokens.primaryLight }]}>
                <Text style={[styles.rank, { color: leagueZone(index, rows.length) === "promotion" ? tokens.green : tokens.ink }]}>{index + 1}</Text>
                <Icon name="shield" size={22} color={row.sample ? tokens.muted : tokens.primary} />
                <Text style={[styles.popTitle, { flex: 1 }]}>{row.name}</Text>
                <Text style={styles.muted}>{row.xp} XP</Text>
              </View>
            </View>
          ))}
    </ScrollView>
  );
}

function Profile({
  user,
  offline,
  onRefill,
  onLogout,
  onReset,
}: {
  user: AccountUser;
  offline?: boolean;
  onRefill: () => Promise<void>;
  onLogout: () => void;
  onReset: () => void;
}) {
  const progress = user.progress;
  const unit1 = lessons.filter((lesson) => lesson.unitIndex === 0).every((lesson) => progress.completed.includes(lesson.id));
  const badges = evaluateBadges({
    completedCount: progress.completed.length,
    streak: progress.streak,
    perfectCount: progress.perfect,
    xp: progress.xp,
    unit1Done: unit1,
    briefs: progress.briefs.length,
  });
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.pad}>
      <View style={styles.center}>
        <Mayu mood="happy" size={120} />
        <Text style={styles.h1}>{progress.name || "Learner"}</Text>
        <Text style={styles.lead}>{offline ? "Offline review · saved on this phone" : user.email}</Text>
      </View>
      <View style={styles.statRow}>
        <StatCard label="Streak" value={`${progress.streak}`} color="#FF9600" icon="flame" />
        <StatCard label="XP" value={`${progress.xp}`} color="#FFC800" icon="bolt" />
        <StatCard label="Hearts" value={`${progress.hearts}/5`} color={tokens.red} icon="heart" />
      </View>
      <Text style={styles.h2}>Badges</Text>
      <View style={styles.wrap}>
        {badges.map((badge) => (
          <View key={badge.id} style={[styles.badge, !badge.earned && { opacity: 0.4 }]}>
            <Text style={{ fontSize: 22 }}>{badge.emoji}</Text>
            <Text style={styles.badgeName}>{badge.name}</Text>
          </View>
        ))}
      </View>
      <Button label="Refill hearts for free" onPress={() => void onRefill()} />
      {user.certificates.map((cert) => (
        <View key={cert.code} style={styles.card}>
          <Text style={styles.popTitle}>{cert.title}</Text>
          <Text style={styles.muted}>{cert.code} · completion record</Text>
        </View>
      ))}
      {offline ? <FeedbackBox /> : null}
      {offline ? <ResetProgress onReset={onReset} /> : <Button label="Log out" tone="ghost" onPress={onLogout} />}
    </ScrollView>
  );
}

function Header({ progress }: { progress: Progress }) {
  return (
    <View style={styles.header}>
      <View style={styles.logo}><Icon name="feather" size={26} /></View>
      <Stat icon="flame" color={tokens.orange} value={progress.streak} />
      <Stat icon="bolt" color={tokens.yellow} value={progress.xp} />
      <Stat icon="heart" color={tokens.red} value={progress.hearts} />
    </View>
  );
}

function Stat({ icon, color, value }: { icon: string; color: string; value: number }) {
  return (
    <View style={styles.stat}>
      <Icon name={icon} size={22} color={color} />
      <Text style={styles.statText}>{value}</Text>
    </View>
  );
}

function Tabs({ tab, onTab }: { tab: Tab; onTab: (tab: Tab) => void }) {
  const items: { id: Tab; label: string; icon: string }[] = [
    { id: "learn", label: "Learn", icon: "home" },
    { id: "practice", label: "Practice", icon: "dumbbell" },
    { id: "league", label: "Leagues", icon: "shield" },
    { id: "profile", label: "Profile", icon: "user" },
  ];
  return (
    <View style={styles.tabs}>
      {items.map((item) => {
        const on = tab === item.id;
        return (
          <Pressable key={item.id} onPress={() => onTab(item.id)} style={[styles.tab, on && styles.tabOn]}>
            <Icon name={item.icon} size={22} color={on ? tokens.primary : "#A7B0B4"} />
            <Text style={[styles.tabText, on && { color: tokens.primary }]}>{item.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Button({ label, onPress, disabled, tone = "teal", testID }: { label: string; onPress: () => void; disabled?: boolean; tone?: "teal" | "green" | "red" | "white" | "ghost"; testID?: string }) {
  const bg = tone === "green" ? tokens.green : tone === "red" ? tokens.red : tone === "white" ? "#fff" : tone === "ghost" ? "#fff" : tokens.primary;
  const shade = tone === "green" ? tokens.greenDark : tone === "red" ? tokens.redDark : tone === "white" || tone === "ghost" ? "#D5DEE1" : tokens.primaryDark;
  const color = tone === "white" || tone === "ghost" ? tokens.primary : "#fff";
  return (
    <Pressable testID={testID} disabled={disabled} onPress={onPress} style={({ pressed }) => [{ marginTop: 10, opacity: disabled ? 0.45 : 1, transform: [{ translateY: pressed && !disabled ? 4 : 0 }] }]}>
      <View style={{ backgroundColor: shade, borderRadius: 16, paddingBottom: 4 }}>
        <View style={{ backgroundColor: bg, borderRadius: 16, minHeight: 52, paddingVertical: 14, paddingHorizontal: 16, alignItems: "center", justifyContent: "center", borderWidth: tone === "ghost" ? 2 : 0, borderColor: tokens.line }}>
          <Text style={{ color, fontFamily: FONT, fontSize: 16, textAlign: "center" }}>{label}</Text>
        </View>
      </View>
    </Pressable>
  );
}

function Choice({ label, selected, ok, bad, disabled, onPress }: { label: string; selected: boolean; ok: boolean; bad: boolean; disabled: boolean; onPress: () => void }) {
  const border = ok ? tokens.green : bad ? tokens.red : selected ? tokens.primary : tokens.line;
  const bg = ok ? tokens.greenLight : bad ? tokens.redLight : selected ? tokens.primaryLight : "#fff";
  return (
    <Pressable disabled={disabled} onPress={onPress} style={({ pressed }) => [{ marginTop: 10, transform: [{ translateY: pressed ? 3 : 0 }] }]}>
      <View style={{ backgroundColor: ok ? tokens.greenDark : bad ? tokens.redDark : selected ? tokens.primaryDark : "#E1E9EB", borderRadius: 16, paddingBottom: 4 }}>
        <View style={{ backgroundColor: bg, borderRadius: 16, borderWidth: 2, borderColor: border, padding: 14, minHeight: 52, justifyContent: "center" }}>
          <Text style={styles.choice}>{label}</Text>
        </View>
      </View>
    </Pressable>
  );
}

function Field({ value, onChange, placeholder, secure, testID, capitalize = "none" }: { value: string; onChange: (value: string) => void; placeholder: string; secure?: boolean; testID?: string; capitalize?: "none" | "words" }) {
  return <TextInput testID={testID} style={styles.input} value={value} onChangeText={onChange} placeholder={placeholder} secureTextEntry={secure} autoCapitalize={capitalize} placeholderTextColor={tokens.muted} />;
}

function StatCard({ label, value, color, icon }: { label: string; value: string; color: string; icon: string }) {
  return (
    <View style={[styles.statCard, { borderColor: color }]}>
      <Icon name={icon} size={18} color={color} />
      <Text style={styles.muted}>{label}</Text>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
    </View>
  );
}

function Confetti() {
  const pieces = useRef(
    Array.from({ length: 26 }, (_, index) => ({
      left: `${(index * 37) % 100}%` as `${number}%`,
      color: ["#0E7490", "#1F6FD6", "#14946A", "#3CCB8E", "#FF9600", "#FFC800", "#11B5C6", "#FF4FA3"][index % 8]!,
      anim: new Animated.Value(0),
    })),
  ).current;
  useEffect(() => {
    pieces.forEach((piece, index) => {
      Animated.timing(piece.anim, { toValue: 1, duration: 1400, delay: (index % 6) * 40, useNativeDriver: true }).start();
    });
  }, [pieces]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((piece, index) => (
        <Animated.View
          key={index}
          style={{
            position: "absolute",
            left: piece.left,
            top: 0,
            width: 10,
            height: 14,
            borderRadius: 2,
            backgroundColor: piece.color,
            opacity: piece.anim.interpolate({ inputRange: [0, 0.75, 1], outputRange: [1, 1, 0] }),
            transform: [
              { translateY: piece.anim.interpolate({ inputRange: [0, 1], outputRange: [-30, 640] }) },
              { rotate: `${(index * 40) % 360}deg` },
            ],
          }}
        />
      ))}
    </View>
  );
}

function label(type: string) {
  return { mcq: "Choose the right answer", fill: "Fill in the blank", order: "Put in order", spot: "Spot the mistake", headline: "Write ad copy", meta: "SEO challenge" }[type] ?? type;
}

function formatTime(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

const styles = StyleSheet.create({
  shell: { flex: 1, backgroundColor: tokens.bg },
  pad: { padding: 18, paddingBottom: 28, gap: 8 },
  center: { alignItems: "center" },
  brand: { fontFamily: FONT_BLACK, fontSize: 36, color: tokens.primary, marginTop: 4 },
  h1: { fontFamily: FONT_BLACK, fontSize: 28, color: tokens.ink },
  h2: { fontFamily: FONT_BLACK, fontSize: 18, color: tokens.ink, marginTop: 16 },
  lead: { fontFamily: FONT, fontSize: 15, color: tokens.muted, textAlign: "center", marginTop: 4 },
  body: { fontFamily: "Nunito_700Bold", fontSize: 15, color: tokens.ink, marginTop: 4 },
  muted: { fontFamily: "Nunito_700Bold", color: tokens.muted, fontSize: 13 },
  prompt: { fontFamily: FONT_BLACK, fontSize: 22, color: tokens.ink, marginTop: 4 },
  promptSm: { fontFamily: FONT, fontSize: 18, color: tokens.ink, marginTop: 8 },
  kicker: { fontFamily: FONT, color: tokens.primary, fontSize: 12, letterSpacing: 0.6, textTransform: "uppercase" },
  link: { fontFamily: FONT, color: tokens.primary, textAlign: "center", marginTop: 14, fontSize: 15 },
  error: { fontFamily: FONT, color: tokens.red, marginTop: 8 },
  note: { fontFamily: FONT, backgroundColor: tokens.primaryLight, color: tokens.primaryDark, marginHorizontal: 16, marginTop: 8, padding: 10, borderRadius: 12, overflow: "hidden" },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10, borderBottomWidth: 2, borderBottomColor: tokens.line },
  logo: { width: 42, height: 42, borderRadius: 14, backgroundColor: tokens.primaryLight, alignItems: "center", justifyContent: "center" },
  stat: { flexDirection: "row", alignItems: "center", gap: 4 },
  statText: { fontFamily: FONT_BLACK, fontSize: 16, color: tokens.ink },
  tabs: { flexDirection: "row", borderTopWidth: 2, borderTopColor: tokens.line, backgroundColor: "#fff", paddingBottom: 6, paddingTop: 4 },
  tab: { flex: 1, alignItems: "center", paddingVertical: 8, gap: 2, borderRadius: 14, marginHorizontal: 4 },
  tabOn: { backgroundColor: tokens.primaryLight },
  tabText: { fontFamily: FONT, fontSize: 11, color: "#A7B0B4" },
  daily: { margin: 16, marginBottom: 4, padding: 12, borderRadius: 16, borderWidth: 2, borderColor: tokens.line, flexDirection: "row", gap: 10, alignItems: "center", backgroundColor: "#fff" },
  dailyLabel: { fontFamily: FONT_BLACK, color: tokens.ink, fontSize: 15 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  track: { height: 12, backgroundColor: tokens.soft, borderRadius: 8, overflow: "hidden", marginTop: 6 },
  trackFill: { height: "100%", backgroundColor: tokens.orange, borderRadius: 8 },
  banner: { marginHorizontal: 16, marginTop: 12, borderRadius: 18, padding: 16, flexDirection: "row", alignItems: "center", gap: 8, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 1, shadowRadius: 0, elevation: 3 },
  bannerKicker: { fontFamily: FONT, color: "rgba(255,255,255,.85)", fontSize: 12, letterSpacing: 1, textTransform: "uppercase" },
  bannerTitle: { fontFamily: FONT_BLACK, color: "#fff", fontSize: 20 },
  bannerDesc: { fontFamily: "Nunito_700Bold", color: "rgba(255,255,255,.92)", fontSize: 13, marginTop: 2 },
  guide: { width: 42, height: 42, borderRadius: 14, borderWidth: 2, borderColor: "rgba(255,255,255,.7)", alignItems: "center", justifyContent: "center" },
  circle: { width: 74, height: 74, borderRadius: 37, alignItems: "center", justifyContent: "center", borderWidth: 4, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 1, shadowRadius: 0, elevation: 4 },
  circleLocked: { backgroundColor: "#E7EEEF", borderColor: "#D5DEE1", shadowColor: "#C5D0D3" },
  circleRing: { borderWidth: 6 },
  startTip: { color: "#fff", fontFamily: FONT_BLACK, fontSize: 12, letterSpacing: 0.6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, overflow: "hidden", marginBottom: 6 },
  pop: { marginHorizontal: 28, marginBottom: 8, borderRadius: 18, padding: 14 },
  popTitle: { fontFamily: FONT_BLACK, fontSize: 16, color: tokens.ink },
  popBody: { fontFamily: "Nunito_700Bold", fontSize: 13, color: tokens.muted, marginTop: 4 },
  mascot: { position: "absolute", top: 36 },
  input: { borderWidth: 2, borderColor: tokens.line, borderRadius: 16, padding: 14, fontFamily: FONT, fontSize: 16, marginTop: 10, minHeight: 52, color: tokens.ink },
  age: { flexDirection: "row", gap: 10, alignItems: "center", marginTop: 12 },
  ageBox: { width: 28, height: 28, borderRadius: 8, borderWidth: 2, borderColor: tokens.primary, alignItems: "center", justifyContent: "center" },
  choice: { fontFamily: FONT, fontSize: 16, color: tokens.ink },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  chip: { borderWidth: 2, borderColor: tokens.line, borderRadius: 999, paddingVertical: 10, paddingHorizontal: 14, backgroundColor: "#fff", minHeight: 44 },
  chipOn: { borderColor: tokens.primary, backgroundColor: tokens.primaryLight },
  chipOk: { borderColor: tokens.green, backgroundColor: tokens.greenLight },
  chipBad: { borderColor: tokens.red, backgroundColor: tokens.redLight },
  chipText: { fontFamily: FONT, color: tokens.ink },
  lessonTop: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 },
  heartCount: { fontFamily: FONT_BLACK, color: tokens.red, fontSize: 16 },
  foot: { padding: 16 },
  sheet: { padding: 18, paddingBottom: 24, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  sheetOk: { backgroundColor: tokens.greenLight },
  sheetBad: { backgroundColor: tokens.redLight },
  sheetTitle: { fontFamily: FONT_BLACK, fontSize: 22, color: tokens.ink },
  completeTitle: { fontFamily: FONT_BLACK, fontSize: 28, color: tokens.orange, marginTop: 8 },
  statRow: { flexDirection: "row", gap: 8, marginTop: 16 },
  statCard: { flex: 1, borderWidth: 2, borderRadius: 16, padding: 8, alignItems: "center", backgroundColor: "#fff", gap: 2 },
  statValue: { fontFamily: FONT_BLACK, fontSize: 16 },
  streakCard: { flexDirection: "row", gap: 10, alignItems: "center", backgroundColor: "#FFF6E8", borderRadius: 16, padding: 12, marginTop: 14 },
  hero: { borderRadius: 22, padding: 16, marginTop: 8, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 1, shadowRadius: 0, elevation: 3, overflow: "hidden" },
  heroTitle: { fontFamily: FONT_BLACK, color: "#fff", fontSize: 20, marginTop: 6, paddingRight: 72 },
  heroBody: { fontFamily: "Nunito_700Bold", color: "rgba(255,255,255,.92)", fontSize: 14, marginTop: 4, paddingRight: 80 },
  heroArt: { position: "absolute", right: 4, bottom: 4 },
  tag: { alignSelf: "flex-start", backgroundColor: "rgba(255,255,255,.22)", color: "#fff", fontFamily: FONT, fontSize: 12, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, overflow: "hidden" },
  card: { backgroundColor: "#fff", borderWidth: 2, borderColor: tokens.line, borderRadius: 18, padding: 14, marginTop: 8 },
  drill: { flexDirection: "row", gap: 12, alignItems: "center", borderWidth: 2, borderColor: tokens.line, borderRadius: 16, padding: 12, marginTop: 8, backgroundColor: "#fff" },
  ico: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  zone: { fontFamily: FONT, color: tokens.muted, marginTop: 12, textAlign: "center", fontSize: 12, letterSpacing: 0.4 },
  rank: { fontFamily: FONT_BLACK, width: 22, textAlign: "center" },
  badge: { width: "47%", backgroundColor: tokens.soft, borderRadius: 16, padding: 10, alignItems: "center", gap: 4 },
  badgeName: { fontFamily: FONT, fontSize: 12, color: tokens.ink, textAlign: "center" },
  xpBig: { fontFamily: FONT_BLACK, fontSize: 36, color: tokens.orange, textAlign: "center" },
  stars: { flexDirection: "row", gap: 6, marginTop: 8 },
  star: { fontSize: 32 },
  bone: { height: 54, borderRadius: 16, backgroundColor: tokens.soft },
  boneLg: { height: 28, width: 160, borderRadius: 10, backgroundColor: tokens.soft, marginTop: 24 },
  boneNode: { width: 74, height: 74, borderRadius: 37, backgroundColor: tokens.soft },
} as Record<string, ViewStyle | TextStyle>);
