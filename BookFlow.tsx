import { useEffect, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Image, Keyboard, Linking, Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, useWindowDimensions, View, type StyleProp, type TextStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import AsyncStorage from "@react-native-async-storage/async-storage";
import course from "./course12.json";
import { CompanionEgg, HatchMoment } from "./Art";
import { LearnPath } from "./LearnPath";
import { Celebration } from "./Celebration";
import { companionLabel } from "./companionMachine";
import { linkGoogle, unlinkGoogle } from "./firebaseSync";
import { signInConfigured } from "./googleAccount";
import { emptyProfile, profileComplete } from "./learnerProfile";
import { LearnerForm } from "./LearnerForm";
import { playClip, Spoken, stopNarration, unlockAudio, useNarrationNow } from "./Narration";
import { narration } from "./narration";
import { CurrentBob, OpeningMotion, PressableScale } from "./motion";
import { Profile } from "./Profile";
import { SignInScreen } from "./SignInScreen";
import { stepsFor, type LessonStep } from "./lessonSteps";
import { PYTHON_CATALOG, PYTHON_CHAPTER_NAMES, PYTHON_CHECKS, PYTHON_ID, PYTHON_PLAYABLE_CHECKS, pythonCheckpoint, pythonClip } from "./pythonCourse";
import { PYTHON_STEPS } from "./pythonSteps";
import { chapterCheckpoint } from "./chapterQuiz";
import { CHAPTER_1, CHAPTER_2, SECTION_CATALOG, TEST_UNLOCK_ALL, companionProgress } from "./stages";
import { saveSage, skillRecord, withActivity, type GoogleAccount, type MissedAsk, type SageState, type SkillRecord } from "./store";

const NAVY = "#0B1F3A";
const GOLD = "#E8C872";
const CREAM = "#F7F1E4";
const CARD = "#132848";
const FONT = "Nunito_800ExtraBold";
const DM = "digital-marketing";
const OPEN_KEY = "skillsetu.sage.opening.v1";
const horizontal = require("../../assets/brand/sage-horizontal-ui.png");

function Frame({ children, footer, testID, scroll = true, meter }: { children: ReactNode; footer?: ReactNode; testID?: string; scroll?: boolean; meter?: ReactNode }) {
  const insets = useSafeAreaInsets();
  const stage = useStage();
  const wide = stage !== "phone";
  const [keyboard, setKeyboard] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow", (event) => setKeyboard(event.endCoordinates.height));
    const hide = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide", () => setKeyboard(0));
    return () => { show.remove(); hide.remove(); };
  }, []);
  const bottom = keyboard > 0 ? keyboard : insets.bottom;
  return (
    <View style={[styles.screen, { paddingTop: insets.top }]} testID={testID}>
      <StatusBar style="light" />
      {meter}
      {scroll ? (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={[styles.pad, wide && { paddingHorizontal: stage === "desktop" ? 48 : 28, paddingTop: 24 }, { paddingBottom: footer ? 16 : bottom + 24 }]} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={{ flex: 1 }}>{children}</View>
      )}
      {footer ? <View style={{ flexShrink: 0, width: "100%", paddingHorizontal: wide ? 28 : 16, paddingTop: 8, paddingBottom: bottom + (wide ? 20 : 12), alignItems: "stretch" }}>{footer}</View> : null}
    </View>
  );
}

type Question = {
  type: "mcq" | "write";
  prompt: string;
  options?: string[];
  answer?: number;
  keywords?: string[];
  explain: string;
  source: string;
};
type Lesson = { id: string; title: string; module: number; sourcePages: string };
type Stage = "phone" | "tablet" | "desktop";

function useStage(): Stage {
  const { width } = useWindowDimensions();
  if (width >= 1024) return "desktop";
  if (width >= 768) return "tablet";
  return "phone";
}

export function BookFlow({ state, setState }: { state: SageState; setState: (next: SageState) => void }) {
  const [opening, setOpening] = useState<boolean | null>(null);
  const [reduce, setReduce] = useState(false);
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [resumeAt, setResumeAt] = useState(0);
  const [practiceQueue, setPracticeQueue] = useState<MissedAsk[] | null>(null);
  const [progressOpen, setProgressOpen] = useState(false);
  const [quiz, setQuiz] = useState<number | null>(null);
  const [replayHatch, setReplayHatch] = useState(false);
  const [profile, setProfile] = useState(false);
  const [skipSignIn, setSkipSignIn] = useState(false);
  const skillId = state.selectedCourse ?? DM;
  const catalog = skillId === PYTHON_ID ? PYTHON_CATALOG : SECTION_CATALOG;
  const record = skillRecord(state, skillId);
  const clipOf = (section: string, index: number) => (skillId === PYTHON_ID ? pythonClip(section, index) : `${section}-${index}`);

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduce).catch(() => setReduce(false));
    void AsyncStorage.getItem(OPEN_KEY).then((value) => setOpening(value !== "1"));
  }, []);

  function persist(next: SageState) {
    setState(next);
    void saveSage(next);
  }

  function remember(patch: Partial<SkillRecord>) {
    persist({ ...state, skills: { ...state.skills, [skillId]: withActivity({ ...record, ...patch }) } });
  }

  function setCompanion(name: string) {
    persist({
      ...state,
      skills: { ...state.skills, [skillId]: { ...record, started: record.started || name.trim().length > 0, companionName: name } },
    });
  }

  if (opening === null) return <View style={styles.screen} />;
  if (profile) {
    return (
      <Frame testID="profile">
        <Profile
          state={state}
          onClose={() => setProfile(false)}
          onSave={(next) => persist({ ...state, profile: next })}
          onSignedOut={() => {
            persist({ ...state, account: null });
            void unlinkGoogle();
            setProfile(false);
          }}
        />
      </Frame>
    );
  }
  if (opening) {
    return (
      <Opening
        reduce={reduce}
        onDone={() => {
          void AsyncStorage.setItem(OPEN_KEY, "1");
          setOpening(false);
        }}
      />
    );
  }
  if (signInConfigured(Platform.OS) && !state.account && !skipSignIn) {
    return (
      <Frame testID="sign-in">
        <SignInScreen onUnavailable={() => setSkipSignIn(true)} onSignedIn={(account: GoogleAccount, idToken: string) => {
          const same = state.profile.savedAt && state.profile.email === account.email;
          const next = { ...state, account, profile: same ? state.profile : emptyProfile({ fullName: account.displayName, email: account.email }) };
          persist(next);
          void linkGoogle(idToken, next).then((uid) => {
            if (uid) persist({ ...next, account: { ...account, uid } });
          }).catch(() => undefined);
        }} />
      </Frame>
    );
  }
  if (signInConfigured(Platform.OS) && state.account && !profileComplete(state.profile)) {
    return (
      <Frame testID="profile-required">
        <Text style={styles.h1}>Your profile</Text>
        <Text style={styles.lead}>Tell SAGE how to reach you. You can change this later.</Text>
        <LearnerForm
          initial={emptyProfile({ fullName: state.account.displayName, email: state.account.email })}
          submitLabel="Continue"
          onSubmit={(next) => persist({ ...state, profile: next })}
        />
      </Frame>
    );
  }
  const meter = <ProgressMeter record={record} onOpen={() => setProgressOpen(true)} />;
  if (progressOpen) {
    return <ProgressOverview record={record} onClose={() => setProgressOpen(false)} />;
  }
  if (practiceQueue) {
    const paired = practiceQueue.flatMap((item) => {
      const step = (skillId === PYTHON_ID ? PYTHON_STEPS[item.section] : stepsFor(item.section))?.[item.index];
      return step?.kind === "ask" && step.prompt === item.prompt ? [{ item, step }] : [];
    });
    const progress = companionProgress(record.completed);
    if (!paired.length) {
      return (
        <Frame testID="practice-empty" meter={meter} footer={<PressableScale style={styles.gold} onPress={() => setPracticeQueue(null)} testID="done-home"><Text style={styles.goldText}>Back to the path</Text></PressableScale>}>
          <Text style={styles.h1}>Nothing to practice</Text>
          <Text style={styles.lead}>Missed questions show up here after a wrong answer.</Text>
        </Frame>
      );
    }
    return (
      <StepPlayer
        steps={paired.map((row) => row.step)}
        kicker="Practice"
        companion={companionLabel(record.companionName)}
        movement={progress.movement}
        cracks={progress.cracks}
        light={progress.light}
        shells={progress.shells}
        hatched={progress.hatched}
        dry={progress.dry}
        chapter={1}
        alreadyDone
        clipPrefix="practice"
        clipFor={(index) => clipOf(paired[index]?.item.section ?? "1.1", paired[index]?.item.index ?? 0)}
        lessonId={paired[0]?.item.section ?? "1.1"}
        courseTitle={skillId === PYTHON_ID ? "Python Programming" : "Digital marketing"}
        companionKind={skillId === PYTHON_ID ? "lotus" : "peacock"}
        sections={catalog}
        initialIndex={0}
        meter={meter}
        onResult={(index, ok) => {
          const item = paired[index]?.item;
          if (!item) return;
          const missed = ok ? (record.missed ?? []).filter((miss) => !(miss.section === item.section && miss.prompt === item.prompt)) : (record.missed ?? []);
          remember({ missed, xp: (record.xp ?? 0) + (ok ? 10 : 0) });
        }}
        onClose={() => { stopNarration(); setPracticeQueue(null); }}
        onPass={() => { stopNarration(); setPracticeQueue(null); }}
      />
    );
  }
  if (lesson) {
    const steps = skillId === PYTHON_ID ? PYTHON_STEPS[lesson.id] ?? null : stepsFor(lesson.id);
    const progress = companionProgress(record.completed);
    const onPass = () => {
      const completed = record.completed.includes(lesson.id) ? record.completed : [...record.completed, lesson.id];
      const order = catalog.map((item) => item.id);
      const nextId = order.find((id) => !completed.includes(id)) ?? lesson.id;
      const fresh = !record.completed.includes(lesson.id);
      remember({ started: true, completed, xp: (record.xp ?? 0) + (fresh ? 20 : 0), lastLessonId: nextId, lastStep: 0 });
    };
    if (steps) {
      return (
        <StepPlayer
          steps={steps}
          kicker={`Section ${lesson.id}`}
          companion={companionLabel(record.companionName)}
          movement={progress.movement}
          cracks={progress.cracks}
          light={progress.light}
          shells={progress.shells}
          hatched={progress.hatched}
          dry={progress.dry}
          chapter={lesson.module === 5 ? 5 : lesson.module === 4 ? 4 : lesson.module === 3 ? 3 : lesson.module === 2 ? 2 : 1}
          alreadyDone={record.completed.includes(lesson.id)}
          clipPrefix={skillId === PYTHON_ID ? `py-${lesson.id}` : lesson.id}
          companionKind={skillId === PYTHON_ID ? "lotus" : "peacock"}
          sections={catalog}
          courseTitle={skillId === PYTHON_ID ? "Python Programming" : "Digital marketing"}
          lessonId={lesson.id}
          initialIndex={resumeAt}
          meter={meter}
          onStep={(index) => remember({ lastLessonId: lesson.id, lastStep: index })}
          onResult={(index, ok) => {
            const step = steps[index];
            if (step?.kind !== "ask") return;
            const missed = record.missed ?? [];
            const nextMissed = ok
              ? missed.filter((miss) => !(miss.section === lesson.id && miss.prompt === step.prompt))
              : missed.some((miss) => miss.section === lesson.id && miss.prompt === step.prompt)
                ? missed
                : [...missed, { section: lesson.id, index, prompt: step.prompt }];
            const prior = record.stats?.[lesson.id] ?? { correct: 0, asked: 0 };
            remember({
              missed: nextMissed,
              xp: (record.xp ?? 0) + (ok ? 10 : 0),
              lastLessonId: lesson.id,
              lastStep: index,
              stats: { ...record.stats, [lesson.id]: { correct: prior.correct + (ok ? 1 : 0), asked: prior.asked + 1 } },
            });
          }}
          onNext={() => {
            const order = catalog.map((item) => item.id);
            const nextId = order[order.indexOf(lesson.id) + 1];
            const next = catalog.find((item) => item.id === nextId && item.ready !== false);
            if (!next) { stopNarration(); setLesson(null); return; }
            playClip(clipOf(next.id, 0));
            setResumeAt(0);
            setLesson({ id: next.id, title: next.title, module: next.module, sourcePages: "" });
          }}
          onPractice={() => setPracticeQueue(record.missed ?? [])}
          practiceCount={record.missed?.length ?? 0}
          streak={record.streak ?? 0}
          onClose={() => { stopNarration(); setLesson(null); }}
          onPass={onPass}
        />
      );
    }
    return (
      <Frame testID="lesson-missing" footer={<PressableScale style={styles.gold} onPress={() => setLesson(null)}><Text style={styles.goldText}>Back</Text></PressableScale>}>
        <Text style={styles.h1}>{lesson.title}</Text>
        <Text style={styles.lead}>This section is not in the current build.</Text>
      </Frame>
    );
  }
  if (replayHatch) {
    return (
      <Frame testID="hatch-replay" footer={<PressableScale style={styles.gold} onPress={() => setReplayHatch(false)} testID="hatch-close"><Text style={styles.goldText}>Back to the path</Text></PressableScale>}>
        <HatchMoment name={companionLabel(record.companionName)} size={240} />
      </Frame>
    );
  }
  if (quiz) {
    const paper = skillId === PYTHON_ID ? pythonCheckpoint(quiz) : chapterCheckpoint(quiz as 1 | 2 | 3 | 4 | 5);
    const progress = companionProgress(record.completed);
    return (
      <StepPlayer
        steps={paper.map((item) => item.step)}
        clipFor={(index) => paper[index]?.clipId ?? "1.1-0"}
        clipPrefix="quiz"
        lessonId={`${quiz}.1`}
        kicker={`Chapter ${quiz} check`}
        companion={companionLabel(record.companionName)}
        movement={progress.movement}
        cracks={progress.cracks}
        light={progress.light}
        shells={progress.shells}
        hatched={progress.hatched}
        dry={progress.dry}
        chapter={quiz}
        courseTitle={skillId === PYTHON_ID ? "Python Programming" : "Digital marketing"}
        companionKind={skillId === PYTHON_ID ? "lotus" : "peacock"}
        sections={catalog}
        alreadyDone
        checkpoint
        streak={record.streak ?? 0}
        meter={meter}
        onResult={(index, ok) => {
          const step = paper[index]?.step;
          if (!step) return;
          const missed = record.missed ?? [];
          const nextMissed = ok
            ? missed.filter((miss) => miss.prompt !== step.prompt)
            : missed.some((miss) => miss.prompt === step.prompt)
              ? missed
              : [...missed, { section: paper[index].clipId.split("-")[0], index, prompt: step.prompt }];
          remember({ missed: nextMissed });
        }}
        onCheckpoint={(correct, asked) => {
          const bonus = correct * 10 + (correct >= 8 ? 40 : 0);
          const passed = new Set(record.passedQuizzes ?? []);
          if (correct >= 7) passed.add(quiz);
          remember({ xp: (record.xp ?? 0) + bonus, passedQuizzes: [...passed] });
        }}
        onClose={() => { stopNarration(); setQuiz(null); }}
        onPass={() => undefined}
      />
    );
  }

  const courseId = state.selectedCourse;
  if (!courseId) return <Chooser onProfile={() => setProfile(true)} onPick={(id) => { const existing = skillRecord(state, id); persist({ ...state, selectedCourse: id, skills: { ...state.skills, [id]: { ...existing, started: true, introduced: existing.introduced ?? false } } }); }} />;
  if (!record.introduced) {
    return (
      <EggIntro
        name={record.companionName ?? ""}
        onName={setCompanion}
        onProfile={() => setProfile(true)}
        noun={skillId === PYTHON_ID ? "lotus" : "peacock egg"}
        stageId="1.1"
        companion={skillId === PYTHON_ID ? "lotus" : "peacock"}
        onSwitch={(id) => { setLesson(null); persist({ ...state, selectedCourse: id }); }}
        onContinue={() => persist({ ...state, skills: { ...state.skills, [skillId]: { ...record, started: true, introduced: true } } })}
      />
    );
  }
  return (
    <Path
      state={state}
      onChangeCourse={() => persist({ ...state, selectedCourse: null })}
      onCompanion={setCompanion}
      reduce={reduce}
      onProfile={() => setProfile(true)}
      onLesson={(item, at) => { setResumeAt(at); setLesson(item); }}
      onPractice={() => setPracticeQueue(record.missed ?? [])}
      onProgress={() => setProgressOpen(true)}
      onQuiz={setQuiz}
      onHatch={() => setReplayHatch(true)}
      onSignIn={() => { if (signInConfigured(Platform.OS)) setSkipSignIn(false); }}
      onSwitch={(id) => { setLesson(null); setQuiz(null); setPracticeQueue(null); persist({ ...state, selectedCourse: id }); }}
    />
  );
}

function Opening({ reduce, onDone }: { reduce: boolean; onDone: () => void }) {
  const finish = useRef(onDone);
  finish.current = onDone;
  useEffect(() => {
    const timer = setTimeout(() => finish.current(), 5000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <Frame testID="opening" scroll={false}>
      <OpeningMotion reduce={reduce}>
        <Image source={horizontal} style={styles.openingLogo} resizeMode="contain" accessibilityLabel="SAGE, Skanda Academy for Guidance and Education" />
        <Text style={styles.skills}>SAGE Skills</Text>
        {reduce ? <Text style={styles.note}>Reduced motion</Text> : null}
        <PressableScale style={styles.gold} onPress={onDone} testID="skip-opening" accessibilityLabel="Skip opening"><Text style={styles.goldText}>Skip</Text></PressableScale>
      </OpeningMotion>
    </Frame>
  );
}

function Chooser({ onPick, onProfile }: { onPick: (id: string) => void; onProfile: () => void }) {
  return (
    <Frame testID="skill-chooser">
      <Text style={styles.h1}>Choose a skill</Text>
      <Text style={styles.lead}>Digital marketing and Python Programming are in this build. Each skill keeps its own companion and progress.</Text>
      <PressableScale style={styles.row} onPress={() => onPick(DM)} testID="skill-digital-marketing">
        <Text style={styles.demo}>Peacock egg</Text>
        <Text style={styles.cardTitle}>Digital marketing</Text>
      </PressableScale>
      <PressableScale style={styles.row} onPress={() => onPick(PYTHON_ID)} testID="skill-python">
        <Text style={styles.demo}>Lotus</Text>
        <Text style={styles.cardTitle}>Python Programming</Text>
      </PressableScale>
      <View style={styles.soon} testID="coming-soon"><Text style={styles.cardTitle}>New skills will be added later</Text></View>
      <Pressable onPress={onProfile} testID="open-profile"><Text style={styles.demo}>Profile</Text></Pressable>
    </Frame>
  );
}

function EggIntro({ name, onName, onContinue, onProfile, onSwitch, noun = "peacock egg", companion = "peacock" }: { name: string; onName: (name: string) => void; onContinue: () => void; onProfile: () => void; onSwitch?: (id: string) => void; noun?: string; companion?: "peacock" | "lotus"; stageId?: string }) {
  return (
    <Frame testID="egg-intro">
      <View testID="skill-switcher-bar" style={{ flexDirection: "row", gap: 8 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Switch to Digital marketing" onPress={() => onSwitch?.(DM)} testID="switch-bar-digital-marketing"><Text style={styles.demo}>Digital marketing</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Switch to Python Programming" onPress={() => onSwitch?.(PYTHON_ID)} testID="switch-bar-python"><Text style={styles.demo}>Python Programming</Text></Pressable>
      </View>
      <View style={styles.center}><CompanionEgg movement={0} cracks={0} size={160} stageId="1.1" companion={companion} /></View>
      <Text style={styles.h1}>{noun === "lotus" ? "Your lotus is in the pond. It will grow as you learn Python." : "Your companion is inside. It will grow alongside you as you learn."}</Text>
      <Text style={styles.lead}>Give it a name. You can change the name later. An empty name shows as your companion.</Text>
      <TextInput value={name} onChangeText={onName} placeholder="Name your companion" placeholderTextColor="#D5DEEA" accessibilityLabel="Companion name" style={styles.input} testID="companion-name" />
      <PressableScale style={styles.gold} onPress={onContinue} testID="egg-continue"><Text style={styles.goldText}>Start learning</Text></PressableScale>
      <Pressable onPress={onProfile} testID="open-profile"><Text style={styles.demo}>Profile</Text></Pressable>
    </Frame>
  );
}

function ProgressMeter({ record, onOpen }: { record: SkillRecord; onOpen?: () => void }) {
  const xp = record.xp ?? 0;
  const streak = record.streak ?? 0;
  const body = (
    <View testID="progress-meter" accessibilityLabel={`${xp} XP, ${streak} day streak`} style={{ flexDirection: "row", gap: 16, paddingHorizontal: 4, paddingVertical: 6 }}>
      <Text style={styles.demo}>{xp} XP</Text>
      <Text style={styles.demo}>{streak === 1 ? "1 day streak" : `${streak} day streak`}</Text>
    </View>
  );
  if (!onOpen) return body;
  return <Pressable accessibilityRole="button" accessibilityLabel="Open progress" onPress={onOpen} testID="open-progress">{body}</Pressable>;
}

function ProgressOverview({ record, onClose }: { record: SkillRecord; onClose: () => void }) {
  const stage = useStage();
  const wide = stage !== "phone";
  return (
    <Frame testID="progress-overview" meter={<ProgressMeter record={record} />} footer={<PressableScale style={styles.gold} onPress={onClose} testID="progress-back"><Text style={styles.goldText}>Back</Text></PressableScale>}>
      <Text style={[styles.h1, wide && { fontSize: 36 }]}>Progress</Text>
      <Text style={styles.lead}>{record.xp ?? 0} XP · {record.streak ?? 0} day streak · {record.missed?.length ?? 0} practice items waiting</Text>
      {SECTION_CATALOG.map((item) => {
        const done = record.completed.includes(item.id);
        const stat = record.stats?.[item.id];
        const accuracy = stat?.asked ? Math.round((stat.correct / stat.asked) * 100) : null;
        return (
          <View key={item.id} testID={`progress-${item.id}`} style={[styles.row, wide && { maxWidth: 720 }]}>
            <Text style={styles.cardTitle}>{item.id} · {item.title}</Text>
            <Text style={styles.cardBody}>{done ? "Finished" : "Not finished"}{accuracy == null ? "" : ` · ${accuracy}% accurate`}</Text>
          </View>
        );
      })}
    </Frame>
  );
}

function HeardChoice({ clipId, index, prefix, fallback, textStyle }: { clipId: string; index: number; prefix: string; fallback: string; textStyle?: StyleProp<TextStyle> }) {
  const now = useNarrationNow(clipId);
  const words = narration[clipId]?.options?.[index];
  const ms = now * 1000;
  if (!words?.length) return <Text style={textStyle}>{prefix}{fallback}</Text>;
  return (
    <Text style={textStyle}>
      {prefix}
      {words.map((word, wordIndex) => (
        <Text key={`${word.t}-${wordIndex}`} style={word.e > 0 && word.s <= ms && ms <= word.e + 120 ? { color: GOLD } : undefined}>
          {wordIndex ? ` ${word.t}` : word.t}
        </Text>
      ))}
    </Text>
  );
}

function Path({ state, reduce, onChangeCourse, onCompanion, onLesson, onQuiz, onProfile, onPractice, onProgress, onHatch, onSignIn, onSwitch }: { state: SageState; reduce: boolean; onChangeCourse: () => void; onCompanion: (name: string) => void; onLesson: (lesson: Lesson, at: number) => void; onQuiz: (module: number) => void; onProfile: () => void; onPractice: () => void; onProgress: () => void; onHatch: () => void; onSignIn: () => void; onSwitch: (id: string) => void }) {
  const skillId = state.selectedCourse ?? DM;
  const record = skillRecord(state, skillId);
  const python = skillId === PYTHON_ID;
  return (
    <LearnPath
      stage={useStage()}
      record={record}
      reduce={reduce}
      catalog={python ? PYTHON_CATALOG : SECTION_CATALOG}
      checks={python ? PYTHON_CHECKS : [1, 2, 3, 4, 5]}
      playableChecks={python ? PYTHON_PLAYABLE_CHECKS : [1, 2, 3, 4, 5]}
      chapterNames={python ? PYTHON_CHAPTER_NAMES : undefined}
      unlockAll={TEST_UNLOCK_ALL}
      companion={python ? "lotus" : "peacock"}
      clipFor={(id, index) => (python ? pythonClip(id, index) : `${id}-${index}`)}
      skills={[{ id: DM, title: "Digital marketing" }, { id: PYTHON_ID, title: "Python Programming" }]}
      activeSkill={skillId}
      onSwitch={onSwitch}
      onCompanion={onCompanion}
      onLesson={onLesson}
      onQuiz={onQuiz}
      onProfile={onProfile}
      onPractice={onPractice}
      onProgress={onProgress}
      onChangeCourse={onChangeCourse}
      onHatch={onHatch}
      onSignIn={onSignIn}
    />
  );
}

function Graphic({ kind }: { kind: string }) {
  if (kind === "seven") {
    return (
      <View style={styles.graphic} accessibilityLabel="Seven Ps. The original four are Product, Price, Place and Promotion. Services add People, Process and Physical evidence.">
        <Text style={styles.demo}>Original 4</Text>
        <Text style={styles.cardTitle}>Product · Price · Place · Promotion</Text>
        <Text style={styles.demo}>Added for services</Text>
        <Text style={styles.cardTitle}>People · Process · Physical evidence</Text>
      </View>
    );
  }
  if (kind === "seven-ps") {
    const core: [string, string][] = [["Product", "What you offer"], ["Price", "What they pay"], ["Place", "Where they get it"], ["Promotion", "How they hear about it"]];
    const extra: [string, string][] = [["People", "Who serves them"], ["Process", "How the service happens"], ["Physical evidence", "What they can see"]];
    return (
      <View style={styles.graphic} accessibilityLabel="Four Ps apply to every business: Product is what you offer, Price is what they pay, Place is where they get it, Promotion is how they hear about it. Services add People, Process and Physical evidence.">
        <Text style={styles.demo}>Every business</Text>
        {core.map(([name, meaning]) => <View key={name} style={styles.poe}><Text style={styles.cardTitle}>{name}</Text><Text style={styles.cardBody}>{meaning}</Text></View>)}
        <Text style={styles.demo}>Added for services</Text>
        {extra.map(([name, meaning]) => <View key={name} style={styles.poe}><Text style={styles.cardTitle}>{name}</Text><Text style={styles.cardBody}>{meaning}</Text></View>)}
      </View>
    );
  }
  if (kind === "poe") {
    return (
      <View style={styles.graphic} accessibilityLabel="Paid media is bought and stops with the budget. Owned media is yours. Earned media is reviews and shares.">
        <View style={styles.poe}><Text style={styles.cardTitle}>Paid</Text><Text style={styles.cardBody}>Ads. Stops when the budget stops.</Text></View>
        <View style={styles.poe}><Text style={styles.cardTitle}>Owned</Text><Text style={styles.cardBody}>Website, email, WhatsApp. You control it.</Text></View>
        <View style={styles.poe}><Text style={styles.cardTitle}>Earned</Text><Text style={styles.cardBody}>Reviews and shares. Hardest to control.</Text></View>
      </View>
    );
  }
  if (kind === "funnel") {
    return (
      <View style={styles.graphic} accessibilityLabel="Wide awareness at the top, then consideration, then a narrow conversion at the bottom.">
        <Text style={[styles.funnel, { marginHorizontal: 0 }]}>Awareness · many people notice you</Text>
        <Text style={[styles.funnel, { marginHorizontal: 18 }]}>Consideration · they compare</Text>
        <Text style={[styles.funnel, { marginHorizontal: 40 }]}>Conversion · they buy or enquire</Text>
      </View>
    );
  }
  if (kind === "site") {
    return (
      <View style={styles.graphic} accessibilityLabel="Domain is the address. Hosting is where the files live. A CMS is how you edit the pages. SSL adds the padlock.">
        <Text style={styles.pill}>Domain · the address people type</Text>
        <Text style={styles.pill}>Hosting · the computer that stores the files</Text>
        <Text style={styles.pill}>CMS · the tool that edits the pages</Text>
        <Text style={styles.pill}>SSL · the padlock and https</Text>
      </View>
    );
  }
  if (kind === "terms") {
    return (
      <View style={styles.graphic} accessibilityLabel="A brand is what people remember. Positioning is the place you want in their mind. A persona is a realistic profile from real conversations.">
        <View style={styles.poe}><Text style={styles.cardTitle}>Brand</Text><Text style={styles.cardBody}>What people feel and remember: name, promise, tone and how you treat them.</Text></View>
        <View style={styles.poe}><Text style={styles.cardTitle}>Positioning</Text><Text style={styles.cardBody}>For a target customer with a need, your brand is the category that gives one main benefit.</Text></View>
        <View style={styles.poe}><Text style={styles.cardTitle}>Persona</Text><Text style={styles.cardBody}>A short profile from real conversations, not a guess. Most businesses need two or three.</Text></View>
      </View>
    );
  }
  if (kind === "trust") {
    return (
      <View style={styles.graphic} accessibilityLabel="Plan a sitemap first. On mobile, LCP should be 2.5 seconds or less. Trust comes from real photos, reviews, certificates and contact details.">
        <View style={styles.poe}><Text style={styles.cardTitle}>Sitemap</Text><Text style={styles.cardBody}>Home, About, Services, proof, Contact, and the legal pages a payment gateway needs.</Text></View>
        <View style={styles.poe}><Text style={styles.cardTitle}>Speed</Text><Text style={styles.cardBody}>Good LCP is 2.5 seconds or less. Good INP is 200 ms or less. Good CLS is 0.1 or less.</Text></View>
        <View style={styles.poe}><Text style={styles.cardTitle}>Trust</Text><Text style={styles.cardBody}>Real photos, reviews, certificates, phone, and address. Stock images alone are weaker.</Text></View>
      </View>
    );
  }
  if (kind === "landing") {
    return (
      <View style={styles.graphic} accessibilityLabel="A landing page has one action. It answers what this is, why care, can I trust you, what do I get, and what do I do now. The page must match the ad.">
        <Text style={styles.pill}>1. What is this?</Text>
        <Text style={styles.pill}>2. Why should I care?</Text>
        <Text style={styles.pill}>3. Can I trust you?</Text>
        <Text style={styles.pill}>4. What do I get?</Text>
        <Text style={styles.pill}>5. What do I do now?</Text>
        <Text style={styles.cardBody}>One page, one action. The headline should match the ad that brought the visitor.</Text>
      </View>
    );
  }
  return null;
}

function LessonChrome({ testID, footer, children, lessonId, kicker, onClose, meter, sections = SECTION_CATALOG, courseTitle = "Digital marketing" }: { testID: string; footer?: ReactNode; children: ReactNode; lessonId: string; kicker: string; onClose: () => void; meter?: ReactNode; sections?: { id: string; title: string; ready?: boolean }[]; courseTitle?: string }) {
  const stage = useStage();
  if (stage === "phone") return <Frame testID={testID} footer={footer} meter={meter}>{children}</Frame>;
  const chapter = sections.map((item) => item.id);
  const rail = (
    <View testID="lesson-rail" style={{ width: stage === "desktop" ? 280 : undefined, paddingHorizontal: stage === "desktop" ? 22 : 20, paddingVertical: 16, gap: 8, borderRightWidth: stage === "desktop" ? 1 : 0, borderBottomWidth: stage === "tablet" ? 1 : 0, borderColor: "#2A4468", backgroundColor: "#09182E" }}>
      <Text style={styles.skills}>SAGE Skills</Text>
      {meter}
      <Text style={styles.demo}>{courseTitle}</Text>
      <Text style={styles.cardTitle}>{kicker}</Text>
      <View style={stage === "tablet" ? { flexDirection: "row", flexWrap: "wrap", gap: 8 } : { gap: 4 }}>
        {chapter.map((id) => {
          const item = sections.find((section) => section.id === id);
          const soon = item && item.ready === false ? " · coming soon" : "";
          return <Text key={id} style={[styles.note, id === lessonId && { color: GOLD }, soon ? { color: "#8FA3BC" } : null]}>{id}{item ? ` ${item.title}` : ""}{id === lessonId ? " · now" : ""}{soon}</Text>;
        })}
      </View>
      <Pressable onPress={() => { stopNarration(); onClose(); }} testID="lesson-back"><Text style={styles.demo}>Back to path</Text></Pressable>
    </View>
  );
  return (
    <View style={[styles.screen, { flexDirection: stage === "desktop" ? "row" : "column" }]}>
      {rail}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Frame testID={testID} footer={footer}>{children}</Frame>
      </View>
    </View>
  );
}

function CompanionChip({ name, movement, cracks, light = 0, shells = 0, hatched = false, dry = 0, stageId = "1.1", companion = "peacock", reaction }: { name: string; movement: number; cracks: number; light?: number; shells?: number; hatched?: boolean; dry?: number; stageId?: string; companion?: "peacock" | "lotus"; reaction: "still" | "happy" | "miss" }) {
  return (
    <View style={styles.pathHead} testID="companion-chip">
      <View style={styles.artSlot}>
        <CompanionEgg movement={movement} cracks={cracks} light={light} shells={shells} hatched={hatched} dry={dry} stageId={stageId} companion={companion} size={56} reaction={reaction} />
      </View>
      <Text style={styles.cardTitle}>{name}</Text>
    </View>
  );
}

function StepPlayer({
  steps, kicker, companion, movement, cracks, light = 0, shells = 0, hatched = false, dry = 0, chapter, alreadyDone, checkpoint = false, clipPrefix, clipFor, lessonId, initialIndex = 0, meter, onStep, onResult, onCheckpoint, onClose, onPass, onNext, onPractice, practiceCount = 0, streak = 0, sections = SECTION_CATALOG, companionKind = "peacock", courseTitle = "Digital marketing",
}: {
  steps: LessonStep[];
  kicker: string;
  companion: string;
  movement: number;
  cracks: number;
  light?: number;
  shells?: number;
  hatched?: boolean;
  dry?: number;
  chapter: number;
  checkpoint?: boolean;
  alreadyDone: boolean;
  clipPrefix: string;
  clipFor?: (index: number) => string;
  lessonId: string;
  initialIndex?: number;
  meter?: ReactNode;
  onStep?: (index: number) => void;
  onResult?: (index: number, ok: boolean) => void;
  onCheckpoint?: (correct: number, asked: number) => void;
  onClose: () => void;
  onPass: () => void;
  onNext?: () => void;
  onPractice?: () => void;
  practiceCount?: number;
  streak?: number;
  sections?: { id: string; title: string }[];
  companionKind?: "peacock" | "lotus";
  courseTitle?: string;
}) {
  const [index, setIndex] = useState(initialIndex);
  const [tally, setTally] = useState({ correct: 0, asked: 0 });
  const [picked, setPicked] = useState<number | null>(null);
  const [assigned, setAssigned] = useState<(string | null)[]>([]);
  const [activeMatch, setActiveMatch] = useState(0);
  const [sheet, setSheet] = useState<{ ok: boolean; text: string } | null>(null);
  const [done, setDone] = useState(false);
  const [saved, setSaved] = useState(false);
  const step = steps[index];
  const clipAt = (at = index) => (clipFor ? clipFor(at) : `${clipPrefix}-${at}`);
  const stage = useStage();
  const wide = stage !== "phone";
  const reaction: "still" | "happy" | "miss" = sheet ? (sheet.ok ? "happy" : "miss") : "still";
  const titleStyle = [styles.h1, wide ? { fontSize: stage === "desktop" ? 40 : 30 } : null];
  const bodyStyle = [styles.lead, wide ? { fontSize: 18, lineHeight: 28, maxWidth: "70ch" as unknown as number } : null];
  useEffect(() => {
    setPicked(null);
    setActiveMatch(0);
    setAssigned(step?.kind === "ask" && step.form === "match" ? step.pairs.map(() => null) : []);
  }, [index]);
  useEffect(() => { onStep?.(index); }, [index]);
  function finish() {
    stopNarration();
    if (!saved) {
      onPass();
      if (checkpoint) onCheckpoint?.(tally.correct, tally.asked);
      setSaved(true);
    }
    setDone(true);
  }

  function grade() {
    if (step?.kind !== "ask") return false;
    if (step.form === "match") return step.pairs.every((pair, i) => assigned[i] === pair.right);
    if (step.form === "bool") return picked === (step.answer ? 0 : 1);
    return picked === step.answer;
  }

  function ready() {
    if (step?.kind !== "ask" || sheet) return false;
    if (step.form === "match") return assigned.length === step.pairs.length && assigned.every(Boolean);
    return picked != null;
  }

  function check() {
    if (!ready() || step?.kind !== "ask") return;
    const ok = grade();
    setTally((prev) => ({ correct: prev.correct + (ok ? 1 : 0), asked: prev.asked + 1 }));
    onResult?.(index, ok);
    playClip(`${clipAt()}-why`);
    setSheet({ ok, text: `${step.explain} ${step.source}` });
  }

  function next() {
    if (sheet && !sheet.ok) {
      setSheet(null);
      setPicked(null);
      if (step?.kind === "ask" && step.form === "match") setAssigned(step.pairs.map(() => null));
      playClip(clipAt());
      return;
    }
    if (index + 1 < steps.length) {
      playClip(clipAt(index + 1));
      setIndex(index + 1);
      setPicked(null);
      setSheet(null);
      return;
    }
    finish();
  }

  const keys = useRef({ check, next, finish, step, sheet, done, activeMatch });
  keys.current = { check, next, finish, step, sheet, done, activeMatch };
  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || target?.isContentEditable) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const live = keys.current;
      if (event.key === "Enter") {
        event.preventDefault();
        if (live.done || !live.step) return;
        if (live.step.kind === "concept" || live.step.kind === "review") live.next();
        else if (live.step.kind === "recap") live.finish();
        else if (live.sheet) live.next();
        else live.check();
        return;
      }
      if (live.done || live.sheet || live.step?.kind !== "ask") return;
      const ask = live.step;
      const digit = Number(event.key);
      if (ask.form === "mcq" && digit >= 1 && digit <= ask.options.length) {
        stopNarration();
        setPicked(digit - 1);
      } else if (ask.form === "bool" && (event.key === "1" || event.key.toLowerCase() === "t")) {
        stopNarration();
        setPicked(0);
      } else if (ask.form === "bool" && (event.key === "2" || event.key.toLowerCase() === "f")) {
        stopNarration();
        setPicked(1);
      } else if (ask.form === "blank" && digit >= 1 && digit <= ask.choices.length) {
        stopNarration();
        setPicked(digit - 1);
      } else if (ask.form === "match" && digit >= 1 && digit <= ask.pairs.length) {
        setActiveMatch(digit - 1);
      } else if (ask.form === "match" && event.key.length === 1) {
        const letter = event.key.toLowerCase().charCodeAt(0) - 97;
        const rights = [...ask.pairs.map((pair) => pair.right)].sort();
        if (letter >= 0 && letter < rights.length) {
          const right = rights[letter];
          setAssigned((prev) => {
            const base = ask.pairs.map((_, i) => prev[i] ?? null);
            const cleared = base.map((value) => (value === right ? null : value));
            cleared[keys.current.activeMatch] = right;
            return cleared;
          });
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const action = [styles.gold, wide ? { minWidth: 260, paddingHorizontal: 28 } : null];

  if (done) {
    return (
      <LessonChrome sections={sections} courseTitle={courseTitle} testID="lesson-done" lessonId={lessonId} kicker={kicker} onClose={onClose} meter={meter} footer={<PressableScale style={action} onPress={onClose} testID="done-home"><Text style={styles.goldText}>Back to the path</Text></PressableScale>}>
        <Celebration kind={checkpoint ? "check" : "section"} />
        <View testID={checkpoint ? "quiz-result" : "section-celebration"} style={{ gap: 12, maxWidth: 720 }}>
          {checkpoint ? <CompanionEgg name={hatched ? companion : undefined} movement={movement} cracks={cracks} light={light} shells={shells} hatched={hatched} dry={dry} stageId={lessonId} companion={companionKind} size={stage === "desktop" ? 180 : 120} reaction="happy" /> : lessonId === "4.4" && hatched ? <HatchMoment name={companion} size={stage === "desktop" ? 220 : 160} /> : hatched ? <CompanionEgg name={companion} movement={movement} cracks={cracks} light={light} shells={shells} hatched dry={dry} stageId={lessonId} companion={companionKind} size={stage === "desktop" ? 180 : 120} reaction="happy" /> : <CompanionEgg movement={movement} cracks={cracks} light={light} shells={shells} stageId={lessonId} companion={companionKind} size={stage === "desktop" ? 180 : 120} reaction="happy" />}
          <Text style={titleStyle}>{checkpoint ? "Chapter check" : "Section saved"}</Text>
          <Text style={bodyStyle}>{checkpoint ? `${tally.correct} of ${tally.asked} · ${tally.correct * 10 + (tally.correct >= 8 ? 40 : 0)} bonus XP` : `${tally.correct * 10 + (alreadyDone ? 0 : 20)} XP this section · ${tally.asked ? Math.round((tally.correct / tally.asked) * 100) : 0}% accurate · ${streak} day streak`}</Text>
          <Text style={bodyStyle}>{checkpoint ? (tally.correct >= 7 ? `${companion} passed this chapter check.` : `${companion} can retry this chapter check.`) : lessonId === "4.4" && hatched ? `${companion} hatched. The down is still damp.` : hatched ? `${companion} stays featherless. Each chapter 5 section dries the down a little.` : `${companion} keeps this section. The egg grows, cracks, then glows. It hatches after section 4.4.`}</Text>
          <View style={wide ? { flexDirection: "row", gap: 12 } : { gap: 8 }}>
            {onNext ? <PressableScale style={action} onPress={onNext} testID="next-section" accessibilityLabel="Next section"><Text style={styles.goldText}>Next section</Text></PressableScale> : null}
            <PressableScale style={[styles.row, wide ? { minWidth: 220 } : null]} onPress={onPractice} disabled={!practiceCount} testID="celebrate-practice" accessibilityLabel="Practice mistakes"><Text style={styles.cardTitle}>{practiceCount ? `Practice ${practiceCount} mistakes` : "No mistakes to practice"}</Text></PressableScale>
          </View>
        </View>
      </LessonChrome>
    );
  }

  if (!step) return null;

  if (step.kind === "concept") {
    return (
      <LessonChrome sections={sections} courseTitle={courseTitle} testID="concept-card" lessonId={lessonId} kicker={kicker} onClose={onClose} meter={meter} footer={<PressableScale style={action} onPress={next} testID="concept-continue"><Text style={styles.goldText}>Continue</Text></PressableScale>}>
        <Text style={styles.demo}>{kicker}</Text>
        {wide ? (
          <View testID="lesson-hero" style={{ flexDirection: "row", gap: stage === "desktop" ? 40 : 24, alignItems: "center", width: "100%" }}>
            <CompanionEgg name={hatched ? companion : undefined} movement={movement} cracks={cracks} light={light} shells={shells} hatched={hatched} dry={dry} stageId={lessonId} companion={companionKind} size={stage === "desktop" ? 200 : 120} reaction="still" />
            <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
              <Text style={[styles.cardTitle, { fontSize: 22 }]}>{companion}</Text>
              <Spoken key={clipAt()} clipId={clipAt()} title={step.title} body={step.body} example={step.example} titleStyle={titleStyle} bodyStyle={bodyStyle} promptStyle={titleStyle} />
            </View>
          </View>
        ) : (
          <>
            <CompanionChip name={companion} movement={movement} cracks={cracks} light={light} shells={shells} hatched={hatched} dry={dry} stageId={lessonId} companion={companionKind} reaction="still" />
            <Spoken key={clipAt()} clipId={clipAt()} title={step.title} body={step.body} example={step.example} titleStyle={styles.h1} bodyStyle={styles.lead} promptStyle={styles.h1} />
          </>
        )}
        {step.visual ? <Graphic kind={step.visual} /> : null}
        {wide ? null : <Pressable onPress={() => { stopNarration(); onClose(); }} testID="lesson-back-inline"><Text style={styles.demo}>Back</Text></Pressable>}
      </LessonChrome>
    );
  }

  if (step.kind === "review") {
    return (
      <LessonChrome sections={sections} courseTitle={courseTitle} testID="section-review" lessonId={lessonId} kicker={kicker} onClose={onClose} meter={meter} footer={<PressableScale style={action} onPress={() => { unlockAudio(); next(); }} testID="concept-continue"><Text style={styles.goldText}>Start the review</Text></PressableScale>}>
        <Text style={styles.demo}>{kicker}</Text>
        <CompanionChip name={companion} movement={movement} cracks={cracks} light={light} shells={shells} hatched={hatched} dry={dry} stageId={lessonId} companion={companionKind} reaction="still" />
        <Spoken key={clipAt()} clipId={clipAt()} title={step.title} body={step.body} titleStyle={titleStyle} bodyStyle={bodyStyle} promptStyle={titleStyle} />
      </LessonChrome>
    );
  }

  if (step.kind === "recap") {
    return (
      <LessonChrome sections={sections} courseTitle={courseTitle} testID="section-recap" lessonId={lessonId} kicker={kicker} onClose={onClose} meter={meter} footer={<PressableScale style={action} onPress={finish} testID="recap-finish"><Text style={styles.goldText}>Finish section</Text></PressableScale>}>
        <CompanionChip name={companion} movement={movement} cracks={cracks} light={light} shells={shells} hatched={hatched} dry={dry} stageId={lessonId} companion={companionKind} reaction="still" />
        <Spoken key={clipAt()} clipId={clipAt()} title="Recap" body={step.body} titleStyle={titleStyle} bodyStyle={bodyStyle} promptStyle={titleStyle} />
        {step.practice ? <Text style={styles.note}>{step.practice}</Text> : null}
      </LessonChrome>
    );
  }

  return (
    <LessonChrome sections={sections} courseTitle={courseTitle} testID="lesson-screen" lessonId={lessonId} kicker={kicker} onClose={onClose} meter={meter} footer={sheet ? undefined : (
      <PressableScale style={[action, { alignSelf: "flex-start" }]} onPress={check} testID="check"><Text style={styles.goldText}>Check</Text></PressableScale>
    )}>
      <Text style={styles.demo}>{step.review ? `${kicker} · review` : kicker}</Text>
      <View style={wide ? { flexDirection: "row", gap: 28, alignItems: "flex-start", width: "100%" } : undefined}>
        {wide ? <CompanionEgg movement={movement} cracks={cracks} light={light} shells={shells} hatched={hatched} dry={dry} stageId={lessonId} companion={companionKind} size={stage === "desktop" ? 148 : 96} reaction={reaction} /> : <CompanionChip name={companion} movement={movement} cracks={cracks} light={light} shells={shells} hatched={hatched} dry={dry} stageId={lessonId} companion={companionKind} reaction={reaction} />}
        <View style={{ flex: 1, minWidth: 0, gap: 10 }}>
      {step.form === "blank" ? <Spoken key={clipAt()} clipId={clipAt()} titleStyle={titleStyle} bodyStyle={bodyStyle} promptStyle={titleStyle} /> : <Spoken key={clipAt()} clipId={clipAt()} prompt={step.prompt} titleStyle={titleStyle} bodyStyle={bodyStyle} promptStyle={titleStyle} />}
      {step.form === "mcq" ? (
        <View testID="option-grid" style={wide ? { flexDirection: "row", flexWrap: "wrap", gap: 12 } : { gap: 8 }}>
          {step.options.map((option, i) => (
            <Pressable key={option} accessibilityRole="button" accessibilityLabel={`Option ${i + 1}: ${option}`} testID={`option-${i}`} disabled={Boolean(sheet)} onPress={() => { stopNarration(); setPicked(i); }} style={[styles.row, wide && { flexGrow: 1, flexBasis: "46%", maxWidth: "48%" }, picked === i && styles.on]}>
              <HeardChoice clipId={clipAt()} index={i} prefix={`${i + 1}. `} fallback={option} textStyle={[styles.lead, wide && { fontSize: 18, lineHeight: 26 }]} />
            </Pressable>
          ))}
          {wide ? <Text style={styles.note}>Press 1–4 to choose, Enter to check.</Text> : null}
        </View>
      ) : null}
      {step.form === "bool" ? (
        <View style={wide ? { flexDirection: "row", gap: 12 } : { gap: 8 }}>
          {(["True", "False"] as const).map((label, i) => (
            <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} testID={label === "True" ? "bool-true" : "bool-false"} disabled={Boolean(sheet)} onPress={() => { stopNarration(); setPicked(i); }} style={[styles.row, wide && { flex: 1 }, picked === i && styles.on]}>
              <HeardChoice clipId={clipAt()} index={i} prefix={`${i + 1}. `} fallback={label} textStyle={[styles.lead, wide ? { fontSize: 18 } : null]} />
            </Pressable>
          ))}
        </View>
      ) : null}
      {step.form === "blank" ? (
        <View testID="blank-question">
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "flex-end" }} accessibilityLabel={`${step.before} ${step.after}`}>
            <Text style={bodyStyle}>{step.before} </Text>
            <View style={{ width: 112, minHeight: 28, marginHorizontal: 6, borderBottomWidth: 2, borderBottomColor: GOLD, justifyContent: "flex-end" }} accessibilityLabel="Answer slot">
              <Text style={[bodyStyle, { color: GOLD }]}>{picked == null ? " " : step.choices[picked]}</Text>
            </View>
            <Text style={bodyStyle}>{step.after}</Text>
          </View>
          <View style={wide ? { flexDirection: "row", flexWrap: "wrap", gap: 12 } : styles.wrap}>
            {step.choices.map((choice, i) => (
              <Pressable key={choice} accessibilityRole="button" accessibilityLabel={`Option ${i + 1}: ${choice}`} testID={`blank-${i}`} disabled={Boolean(sheet)} onPress={() => { stopNarration(); setPicked(i); }} style={[styles.row, wide && { width: "31%", flexGrow: 1 }, picked === i && styles.on]}>
                <HeardChoice clipId={clipAt()} index={i} prefix={`${i + 1}. `} fallback={choice} textStyle={[styles.lead, wide ? { fontSize: 18 } : null]} />
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
      {step.form === "match" ? (
        <View testID="match-question">
          {step.pairs.map((pair, i) => (
            <Pressable key={pair.left} testID={`match-left-${i}`} disabled={Boolean(sheet)} onPress={() => { stopNarration(); setActiveMatch(i); }} style={[styles.row, activeMatch === i && styles.on]}>
              <Text style={styles.cardTitle}>{pair.left}</Text>
              <Text style={styles.cardBody}>{assigned[i] ?? "Choose a match"}</Text>
            </Pressable>
          ))}
          <View style={styles.wrap}>
            {[...step.pairs.map((pair) => pair.right)].sort().map((right, choice) => (
              <Pressable key={right} accessibilityRole="button" accessibilityLabel={`Option ${choice + 1}: ${right}`} testID={`match-right-${right}`} disabled={Boolean(sheet)} onPress={() => setAssigned((prev) => {
                const next = step.form === "match" ? step.pairs.map((_, i) => prev[i] ?? null) : prev;
                const cleared = next.map((value) => (value === right ? null : value));
                cleared[activeMatch] = right;
                return cleared;
              })} style={[styles.row, assigned.includes(right) && styles.on]}>
                <HeardChoice clipId={clipAt()} index={choice} prefix="" fallback={right} textStyle={styles.lead} />
              </Pressable>
            ))}
            <Text style={styles.note}>{`Press 1–${step.pairs.length} to choose a row, ${String.fromCharCode(65)}–${String.fromCharCode(64 + [...step.pairs.map((pair) => pair.right)].sort().length)} to set the match, Enter to check.`}</Text>
          </View>
        </View>
      ) : null}
      {sheet ? (
        <View testID={sheet.ok ? "sheet-ok" : "sheet-miss"} style={{ width: "100%", gap: 8 }}>
          {sheet.ok ? <Celebration kind="correct" /> : null}
          <Text style={titleStyle}>{sheet.ok ? "That's right" : "Not quite"}</Text>
          {step.kind === "ask" ? <Spoken key={`${clipAt()}-why`} clipId={`${clipAt()}-why`} body={step.explain} titleStyle={titleStyle} bodyStyle={bodyStyle} promptStyle={titleStyle} /> : <Text style={bodyStyle}>{sheet.text}</Text>}
          {step.kind === "ask" ? <Text style={styles.note}>{step.source}</Text> : null}
          <PressableScale style={[action, { alignSelf: "stretch" }]} onPress={next} testID="continue"><Text style={styles.goldText}>{sheet.ok ? "Continue" : "Try again"}</Text></PressableScale>
        </View>
      ) : null}
        </View>
      </View>
    </LessonChrome>
  );
}

function Player({
  title, kicker, explanation, example, practice, graphic, questions, companion, movement = 0, cracks = 0, passAt, celebrate, onClose, onPass,
}: {
  title: string; kicker: string; explanation: string; example: string; practice: string; graphic: string;
  questions: Question[]; companion: string; movement?: number; cracks?: number; passAt?: number; celebrate: "section" | "chapter"; onClose: () => void; onPass: () => void;
}) {
  const [step, setStep] = useState<"teach" | "ask" | "done">("teach");
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | string | null>(null);
  const [sheet, setSheet] = useState<{ ok: boolean; text: string } | null>(null);
  const [correct, setCorrect] = useState(0);
  const [misses, setMisses] = useState(0);
  const question = questions[index];
  const needed = passAt ?? Math.ceil(questions.length * 0.6);

  function check() {
    if (!question || picked == null || sheet) return;
    const ok = question.type === "mcq"
      ? picked === question.answer
      : question.keywords?.some((word) => String(picked).toLowerCase().includes(word.toLowerCase())) ?? false;
    if (ok) setCorrect((n) => n + 1);
    else setMisses((n) => n + 1);
    setSheet({ ok, text: `${question.explain} ${question.source}` });
  }

  function next() {
    if (!question) return;
    if (sheet && !sheet.ok) {
      setSheet(null);
      setPicked(null);
      return;
    }
    if (index + 1 < questions.length) {
      setIndex(index + 1);
      setPicked(null);
      setSheet(null);
      return;
    }
    if (correct + (sheet?.ok ? 0 : 0) >= needed || correct >= needed) onPass();
    setStep("done");
  }

  if (step === "teach") {
    return (
      <Frame testID="teach-screen" footer={<PressableScale style={styles.gold} onPress={() => setStep("ask")} testID="teach-continue"><Text style={styles.goldText}>Answer the questions</Text></PressableScale>}>
        <Text style={styles.demo}>{kicker}</Text>
        <Text style={styles.h1}>{title}</Text>
        <CompanionChip name={companion} movement={movement} cracks={cracks} reaction="still" />
        <Graphic kind={graphic} />
        <Text style={styles.lead}>{explanation}</Text>
        {example ? <View style={styles.example}><Text style={styles.demo}>Example from the book</Text><Text style={styles.lead}>{example}</Text></View> : null}
        {practice ? <Text style={styles.note}>Practice: {practice}</Text> : null}
        <Pressable onPress={onClose}><Text style={styles.demo}>Back</Text></Pressable>
      </Frame>
    );
  }
  if (step === "done") {
    const passed = correct >= needed;
    return (
      <Frame testID="lesson-done" footer={<PressableScale style={styles.gold} onPress={onClose} testID="done-home"><Text style={styles.goldText}>Back</Text></PressableScale>}>
        {passed ? <Celebration kind={celebrate} /> : null}
        <CompanionChip name={companion} movement={movement} cracks={cracks} reaction={passed ? "happy" : "still"} />
        <Text style={styles.h1}>{passed ? "Saved" : "Not passed yet"}</Text>
        <Text style={styles.lead}>{correct} right, {misses} to retry. {passed ? `${companion} keeps the progress from this finished section.` : "Retry the missed idea, then check again."}</Text>
      </Frame>
    );
  }
  return (
    <Frame testID="lesson-screen" footer={sheet ? (
      <View testID={sheet.ok ? "sheet-ok" : "sheet-miss"}>
        {sheet.ok ? <Celebration kind="correct" /> : null}
        <Text style={styles.h1}>{sheet.ok ? "That's right" : "Not quite"}</Text>
        <Text style={styles.lead}>{sheet.text}</Text>
        <PressableScale style={styles.gold} onPress={next} testID="continue"><Text style={styles.goldText}>{sheet.ok ? "Continue" : "Try again"}</Text></PressableScale>
      </View>
    ) : (
      <PressableScale style={styles.gold} onPress={check} testID="check"><Text style={styles.goldText}>Check</Text></PressableScale>
    )}>
      <CompanionChip name={companion} movement={movement} cracks={cracks} reaction={sheet ? (sheet.ok ? "happy" : "miss") : "still"} />
      <Text style={styles.h1}>{question.prompt}</Text>
      {question.type === "mcq" ? question.options?.map((option, i) => (
        <Pressable key={option} testID={`option-${i}`} disabled={Boolean(sheet)} onPress={() => setPicked(i)} style={[styles.row, picked === i && styles.on]}>
          <Text style={styles.lead}>{i + 1}. {option}</Text>
        </Pressable>
      )) : (
        <TextInput style={styles.input} value={typeof picked === "string" ? picked : ""} onChangeText={setPicked} accessibilityLabel="Your answer" placeholder="Your answer" placeholderTextColor="#D5DEEA" />
      )}
    </Frame>
  );
}

function Feedback() {
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState("");
  return (
    <View style={styles.feedback} testID="feedback">
      <Text style={styles.cardTitle}>Send feedback</Text>
      <View style={styles.stars}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable key={n} onPress={() => setStars(n)} accessibilityLabel={`${n} star${n > 1 ? "s" : ""}`}><Text style={{ color: n <= stars ? GOLD : "#8FA0B8", fontSize: 28 }}>{n <= stars ? "★" : "☆"}</Text></Pressable>
        ))}
      </View>
      <TextInput style={styles.input} value={comment} onChangeText={setComment} placeholder="What should change?" placeholderTextColor="#D5DEEA" accessibilityLabel="Feedback comment" />
      <PressableScale style={[styles.gold, { opacity: stars ? 1 : 0.45 }]} disabled={!stars} onPress={() => {
        const message = `SAGE Skills\nRating: ${stars}/5\n\n${comment.trim() || "(no comment)"}`;
        void Share.share({ message }).catch(() => Linking.openURL(`mailto:?subject=${encodeURIComponent("SAGE Skills feedback")}&body=${encodeURIComponent(message)}`));
      }}><Text style={styles.goldText}>Send feedback</Text></PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: NAVY },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 12 },
  openingLogo: { width: "78%", height: 120 },
  pathHead: { flexDirection: "row", gap: 12, alignItems: "flex-start", width: "100%" },
  pad: { padding: 16, paddingBottom: 36, gap: 8 },
  logo: { width: "100%", height: 48 },
  skills: { color: GOLD, fontFamily: "Nunito_900Black", fontSize: 22 },
  h1: { color: CREAM, fontFamily: "Nunito_900Black", fontSize: 22 },
  lead: { color: CREAM, fontFamily: FONT, fontSize: 15, lineHeight: 21 },
  note: { color: "#C9D4E4", fontFamily: "Nunito_700Bold", fontSize: 13, lineHeight: 18 },
  demo: { color: GOLD, fontFamily: FONT, fontSize: 13 },
  card: { backgroundColor: CARD, borderRadius: 16, padding: 12, flexDirection: "row", gap: 12, alignItems: "flex-start", width: "100%" },
  artSlot: { width: 64, height: 64, flexShrink: 0, overflow: "hidden" },
  cardText: { flex: 1, minWidth: 0, flexShrink: 1 },
  cardTitle: { color: CREAM, fontFamily: "Nunito_900Black", fontSize: 16 },
  cardBody: { color: "#C9D4E4", fontFamily: "Nunito_700Bold", fontSize: 13 },
  row: { backgroundColor: CARD, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: "#2A4468", minHeight: 64, justifyContent: "center" },
  nodeRow: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 84, paddingVertical: 6 },
  node: { width: 64, height: 64, borderRadius: 32, backgroundColor: "#24385A", alignItems: "center", justifyContent: "center", borderBottomWidth: 5, borderBottomColor: "#0A1830" },
  nodeNow: { backgroundColor: GOLD, borderBottomColor: "#8C6A22" },
  nodeDone: { backgroundColor: "#C9A227", borderBottomColor: "#6E5814" },
  nodeNum: { color: CREAM, fontFamily: "Nunito_900Black", fontSize: 22 },
  nodeInk: { color: NAVY },
  graphic: { backgroundColor: CARD, borderRadius: 16, padding: 12, gap: 8 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  poe: { backgroundColor: "#0E2240", borderRadius: 12, padding: 10, borderLeftWidth: 4, borderLeftColor: GOLD },
  funnel: { backgroundColor: GOLD, color: NAVY, fontFamily: FONT, textAlign: "center", paddingVertical: 10, borderRadius: 8, overflow: "hidden" },
  pillSoft: { color: CREAM, borderWidth: 1, borderColor: GOLD, borderRadius: 10, paddingVertical: 6, paddingHorizontal: 8, fontFamily: FONT, overflow: "hidden" },
  on: { borderColor: GOLD },
  soon: { backgroundColor: CARD, borderRadius: 16, padding: 14 },
  input: { borderWidth: 2, borderColor: "#2A4468", borderRadius: 12, padding: 12, color: CREAM, fontFamily: FONT, width: "100%" },
  checkRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  check: { backgroundColor: CARD, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 14, borderWidth: 1, borderColor: GOLD },
  gold: { backgroundColor: GOLD, minHeight: 48, borderRadius: 12, alignItems: "center", justifyContent: "center", paddingHorizontal: 12, marginTop: 6 },
  goldText: { color: "#1A1408", fontFamily: "Nunito_900Black", fontSize: 16 },
  pill: { color: NAVY, backgroundColor: GOLD, borderRadius: 10, paddingVertical: 6, paddingHorizontal: 8, marginTop: 4, fontFamily: FONT, overflow: "hidden" },
  example: { borderLeftWidth: 4, borderLeftColor: GOLD, paddingLeft: 10 },
  sheet: { backgroundColor: "#123028", padding: 14, gap: 6 },
  feedback: { backgroundColor: CARD, borderRadius: 16, padding: 12, gap: 8, width: "100%" },
  stars: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
