import { Component, createElement, useCallback, useEffect, useState, type ReactNode } from "react";
import { AccessibilityInfo, Image, Platform, Text, View } from "react-native";
import { SvgXml } from "react-native-svg";
import { companionVisual } from "./companionMachine";
import { lotusArt } from "./lotusArt";
import { lotusStageId } from "./pythonCourse";
import { stageArt } from "./stagesArt";

function loadRive(): ((props: { animation: string; movement: number; cracks: number; size: number; onError: () => void; onPlay: () => void }) => ReactNode) | null {
  if (Platform.OS === "web") return null;
  try {
    return require("./CompanionRive").CompanionRive;
  } catch {
    return null;
  }
}

type EggProps = {
  movement: number;
  cracks: number;
  size: number;
  reaction?: "still" | "happy" | "miss";
  name?: string;
  /** Chapter 3: warm light through the cracks, brighter each section. */
  light?: number;
  /** Chapter 4: shell pieces that have fallen off. */
  shells?: number;
  hatched?: boolean;
  /** Chapter 5: 0 is a damp hatchling, 4 is fully dry. Still no feathers. */
  dry?: number;
  /** Section id whose stage portrait should be shown, such as "2.3". */
  stageId?: string;
  companion?: "peacock" | "lotus";
};

let eggCss = false;
function ensureEggCss() {
  if (eggCss || Platform.OS !== "web" || typeof document === "undefined") return;
  eggCss = true;
  const style = document.createElement("style");
  style.textContent = "@keyframes sage-breathe{0%,100%{transform:scale(1)}50%{transform:scale(1.04)}}@keyframes sage-twinkle{0%,100%{opacity:.25}50%{opacity:1}}@keyframes sage-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}@keyframes sage-blink{0%,92%,100%{transform:scaleY(1)}96%{transform:scaleY(.1)}}@keyframes sage-fall{0%{transform:translateY(0);opacity:1}100%{transform:translateY(16px);opacity:.35}}@keyframes sage-wobble{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(7deg)}}.sage-breathe{animation:sage-breathe 3.6s ease-in-out infinite;transform-origin:center}.sage-spark{animation:sage-twinkle 1.6s ease-in-out infinite}.sage-bob{animation:sage-bob 2.4s ease-in-out infinite}.sage-blink{transform-box:fill-box;transform-origin:center;animation:sage-blink 4s infinite}.sage-fall{animation:sage-fall 1.8s ease-in-out infinite alternate}.sage-wobble{animation:sage-wobble 1.1s ease-in-out infinite;transform-origin:center bottom}@media (prefers-reduced-motion:reduce){.sage-breathe,.sage-spark,.sage-bob,.sage-blink,.sage-fall,.sage-wobble{animation:none}}";
  document.head.appendChild(style);
}

/** A peacock egg. Chapter 1 wobbles and grows, chapter 2 cracks, chapter 3 lights the cracks, chapter 4 sheds shell. After chapter 4 the chick stays. */
export function CompanionEgg({ reaction = "still", ...props }: EggProps) {
  const fallback = <StaticEgg {...props} />;
  return (
    <EggBoundary fallback={fallback}>
      <EggReaction reaction={reaction}>
        <EggBody {...props} />
      </EggReaction>
    </EggBoundary>
  );
}

class EggBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function eggVisual(movement: number, cracks: number, reduceMotion = false) {
  try {
    const visual = companionVisual(movement, cracks, reduceMotion);
    if (visual?.animation) return visual;
  } catch {
    // A broken companion description still draws the still egg.
  }
  return { animation: "idle" as const, movement: 0, cracks: 0, wiggle: 0, label: "Companion egg, still" };
}

function StagePortrait({ stageId, size, reduce, companion = "peacock" }: { stageId: string; size: number; reduce: boolean; companion?: "peacock" | "lotus" }) {
  const shown = companion === "lotus" ? lotusStageId(stageId) : stageId;
  const wobble = companion === "peacock" && stageId.startsWith("1.") && !reduce;
  const image = <Image source={companion === "lotus" ? lotusArt(shown) : stageArt(shown)} style={{ width: size, height: size }} resizeMode="contain" accessibilityIgnoresInvertColors />;
  return (
    <View key={`${companion}-${shown}`} testID={companion === "lotus" ? `lotus-stage-${shown}` : `companion-stage-${stageId}`} style={{ width: size, height: size }} accessibilityLabel={`${companion} stage ${shown}`}>
      {wobble && Platform.OS === "web" ? createElement("div", { className: "sage-wobble", style: { width: size, height: size } }, image) : image}
    </View>
  );
}

function StaticEgg({ movement, cracks, size, name, light = 0, shells = 0, hatched = false, dry = 0, stageId = "1.1", companion = "peacock" }: EggProps) {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    ensureEggCss();
    const webReduce = Platform.OS === "web" && typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => setReduce(value || webReduce)).catch(() => setReduce(webReduce));
  }, []);
  if (stageId) {
    return (
      <View style={{ width: size, alignItems: "center" }}>
        <StagePortrait stageId={stageId} size={size} reduce={reduce} companion={companion} />
        {name ? <Text style={{ color: "#E8C872", fontFamily: "Nunito_800ExtraBold", fontSize: Math.max(14, Math.round(size / 9)), marginTop: 6, textAlign: "center" }}>{name}</Text> : null}
      </View>
    );
  }
  if (hatched) return <BabyCompanion name={name} size={size} dry={dry} />;
  const visual = eggVisual(movement, cracks, reduce);
  const grown = 0.78 + visual.movement * 0.06;
  const wobble = reduce ? 0 : shells > 0 ? 14 + shells * 3 : visual.wiggle;
  const duration = shells > 0 ? 260 : Math.max(420, 980 - visual.movement * 90);
  const svg = <EggSvg cracks={visual.cracks} light={light} shells={shells} size={size} scale={grown} label={visual.label} />;
  const body = wobble > 0 ? <Wiggle degrees={wobble} duration={duration}>{svg}</Wiggle> : svg;
  const portraitId = light > 0 && shells === 0 ? "companion-glow" : shells > 0 ? "companion-shells" : `companion-${visual.animation}`;
  return (
    <View style={{ width: size, alignItems: "center" }} testID={portraitId} accessibilityLabel={visual.label}>
      <View style={{ width: size, height: size }}>
        {Platform.OS === "web" && !reduce ? createElement("div", { className: "sage-breathe", style: { width: size, height: size } }, body) : body}
        <Sparkles size={size} reduce={reduce} burst={false} />
      </View>
      {name ? <Text style={{ color: "#F7F1E4", fontFamily: "Nunito_800ExtraBold", fontSize: Math.max(12, Math.round(size / 10)), marginTop: 6, marginBottom: 8, textAlign: "center" }}>{name}</Text> : null}
    </View>
  );
}

function EggBody({ movement, cracks, size, name, light, shells, hatched, dry, stageId, companion }: EggProps) {
  const visual = eggVisual(movement, cracks);
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [RiveEgg, setRiveEgg] = useState<ReturnType<typeof loadRive>>(null);
  const onError = useCallback(() => setFailed(true), []);
  const onPlay = useCallback(() => setPlaying(true), []);
  useEffect(() => {
    setRiveEgg(loadRive());
  }, []);
  const svg = <EggSvg cracks={visual.cracks} size={size} label={visual.label} />;
  const still = visual.wiggle > 0 ? <Wiggle degrees={visual.wiggle}>{svg}</Wiggle> : svg;
  if (failed || !RiveEgg || Platform.OS === "web") return <StaticEgg {...{ movement, cracks, size, name, light, shells, hatched, dry, stageId, companion }} />;
  return (
    <View style={{ width: size, height: size }} testID={`companion-${visual.animation}`} accessibilityLabel={visual.label}>
      {playing ? null : still}
      <View style={{ position: "absolute", width: size, height: size, opacity: playing ? 1 : 0 }} pointerEvents="none">
        <RiveEgg animation={visual.animation} movement={visual.movement} cracks={visual.cracks} size={size} onError={onError} onPlay={onPlay} />
      </View>
    </View>
  );
}

function EggReaction({ reaction, children }: { reaction: "still" | "happy" | "miss"; children: ReactNode }) {
  const reanimated = loadReanimated();
  if (reaction === "still" || !reanimated?.default?.View || !reanimated.useAnimatedStyle || !reanimated.useSharedValue) {
    return <View>{children}</View>;
  }
  return (
    <ReactingEgg reaction={reaction} reanimated={reanimated}>
      {children}
    </ReactingEgg>
  );
}

function ReactingEgg({
  reaction,
  reanimated,
  children,
}: {
  reaction: "happy" | "miss";
  reanimated: NonNullable<ReturnType<typeof loadReanimated>>;
  children: ReactNode;
}) {
  const { default: Animated, useAnimatedStyle, useSharedValue, withRepeat, withTiming } = reanimated;
  const swing = useSharedValue(0);
  useEffect(() => {
    swing.value = withRepeat(withTiming(1, { duration: reaction === "happy" ? 420 : 180 }), reaction === "happy" ? 3 : 4, true);
  }, [reaction, swing, withRepeat, withTiming]);
  const style = useAnimatedStyle(() =>
    reaction === "happy"
      ? { transform: [{ translateY: (swing.value - 0.5) * -14 }, { scale: 1 + swing.value * 0.06 }] }
      : { transform: [{ translateX: (swing.value - 0.5) * 8 }] },
  );
  return <Animated.View style={style}>{children}</Animated.View>;
}

function loadReanimated(): typeof import("react-native-reanimated") | null {
  try {
    return require("react-native-reanimated");
  } catch {
    return null;
  }
}

function Wiggle({ degrees, duration = 700, children }: { degrees: number; duration?: number; children: ReactNode }) {
  const reanimated = loadReanimated();
  if (!reanimated?.default?.View || !reanimated.useAnimatedStyle || !reanimated.useSharedValue) return <View>{children}</View>;
  return (
    <AnimatedWiggle degrees={degrees} duration={duration} reanimated={reanimated}>
      {children}
    </AnimatedWiggle>
  );
}

function AnimatedWiggle({
  degrees,
  duration,
  reanimated,
  children,
}: {
  degrees: number;
  duration: number;
  reanimated: NonNullable<ReturnType<typeof loadReanimated>>;
  children: ReactNode;
}) {
  const { default: Animated, useAnimatedStyle, useSharedValue, withRepeat, withTiming } = reanimated;
  const swing = useSharedValue(0);
  useEffect(() => {
    swing.value = withRepeat(withTiming(1, { duration }), -1, true);
  }, [duration, swing, withRepeat, withTiming]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${swing.value * degrees}deg` }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

function EggSvg({ cracks, light = 0, shells = 0, size, scale = 1, label }: { cracks: number; light?: number; shells?: number; size: number; scale?: number; label: string }) {
  const id = `egg${size}${cracks}${light}${shells}`;
  const lines = [
    "M76 50 C82 58 86 62 90 70",
    "M58 64 C66 70 72 78 78 86",
    "M92 72 C98 80 100 88 104 96",
    "M66 46 C62 54 60 60 58 68",
    "M84 90 C90 98 94 104 98 110",
    "M50 84 C56 92 60 98 66 104",
    "M74 98 C78 106 80 112 84 118",
  ].slice(0, Math.max(0, Math.min(7, cracks)));
  const beam = Math.min(4, Math.max(0, light));
  const marks = lines.map((d) => `<path d="${d}" stroke="#FFF6D0" stroke-width="${4 + beam * 1.6}" fill="none" stroke-linecap="round" opacity="${beam ? 0.95 : 0}" filter="url(#${id}g)"/><path d="${d}" stroke="#8A5A2A" stroke-width="1.4" fill="none" stroke-linecap="round"/>`).join("");
  const pieces = [
    { x: 108, y: 28, r: -28, delay: "0s" },
    { x: 4, y: 96, r: 22, delay: "0.4s" },
    { x: 104, y: 108, r: 14, delay: "0.8s" },
  ].slice(0, Math.max(0, Math.min(3, shells)));
  const shellXml = pieces.map((spot) => `<g class="sage-fall" style="animation-delay:${spot.delay}"><g transform="translate(${spot.x} ${spot.y}) rotate(${spot.r})"><path d="M0 0 C16 -8 24 6 12 18 C2 20 -8 8 0 0Z" fill="#F6E7C8" stroke="#C4A46A" stroke-width="1.4"/></g></g>`).join("");
  const rays = beam ? [
    [70, 72, 40, 16, 58, 52],
    [80, 68, 122, 22, 94, 62],
    [86, 88, 126, 112, 92, 98],
    [58, 92, 16, 118, 50, 100],
  ].slice(0, beam).map(([x1, y1, x2, y2, x3, y3]) => `<polygon points="${x1},${y1} ${x2},${y2} ${x3},${y3}" fill="#FFE08A" opacity="${0.62 + beam * 0.06}"/>`).join("") : "";
  const rx = (30 + 8 * (scale - 0.78)).toFixed(1);
  const ry = (42 + 10 * (scale - 0.78)).toFixed(1);
  const speck = [[54, 70], [78, 58], [96, 76], [62, 96], [88, 98], [48, 86], [74, 84], [90, 64]].map(([x, y], i) => `<ellipse cx="${x}" cy="${y}" rx="${1.1 + (i % 3) * 0.4}" ry="${0.8 + (i % 2) * 0.3}" fill="#8C6239" opacity=".38"/>`).join("");
  const lightXml = beam ? `<ellipse cx="70" cy="78" rx="${14 + beam * 4}" ry="${18 + beam * 5}" fill="#FFF1C2" opacity="${0.42 + beam * 0.1}" filter="url(#${id}g)"/>` : "";
  const xml = `<svg width="${size}" height="${size}" viewBox="0 0 140 140" role="img" aria-label="${label}"><defs><radialGradient id="${id}s" cx="40%" cy="34%" r="72%"><stop offset="0%" stop-color="#FFF6E4"/><stop offset="48%" stop-color="#F3E0B8"/><stop offset="100%" stop-color="#E2C48A"/></radialGradient><linearGradient id="${id}i" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#7FBFBF" stop-opacity=".5"/><stop offset="55%" stop-color="#E8C872" stop-opacity=".28"/><stop offset="100%" stop-color="#7FBFBF" stop-opacity="0"/></linearGradient><radialGradient id="${id}h" cx="34%" cy="30%" r="26%"><stop offset="0%" stop-color="#fff" stop-opacity=".95"/><stop offset="100%" stop-color="#fff" stop-opacity="0"/></radialGradient><filter id="${id}g"><feGaussianBlur stdDeviation="${1.6 + beam * 0.7}"/></filter></defs><ellipse cx="70" cy="124" rx="${Number(rx) + 6}" ry="8" fill="#E8C872" opacity="${0.22 + beam * 0.1}"/><ellipse cx="70" cy="74" rx="${Number(rx) + 16}" ry="${Number(ry) + 16}" fill="#FFE08A" opacity="${beam ? 0.18 + beam * 0.08 : 0.08}"/><ellipse cx="70" cy="74" rx="${Number(rx) + 12}" ry="${Number(ry) + 12}" fill="#7FBFBF" opacity=".16"/>${rays}<ellipse cx="70" cy="74" rx="${rx}" ry="${ry}" fill="url(#${id}s)" stroke="#E4C98A" stroke-width="2.5"/><ellipse cx="70" cy="74" rx="${rx}" ry="${ry}" fill="url(#${id}i)"/>${speck}<ellipse cx="56" cy="56" rx="14" ry="9" fill="url(#${id}h)"/>${lightXml}${marks}${shellXml}</svg>`;
  if (Platform.OS === "web") {
    return createElement("div", {
      "aria-label": label,
      style: { width: size, height: size },
      dangerouslySetInnerHTML: { __html: xml },
    });
  }
  return <SvgXml xml={xml} width={size} height={size} />;
}

function Sparkles({ size, reduce, burst }: { size: number; reduce: boolean; burst: boolean }) {
  const spots = [
    { left: size * 0.08, top: size * 0.12 },
    { left: size * 0.78, top: size * 0.08 },
    { left: size * 0.84, top: size * 0.62 },
    { left: size * 0.12, top: size * 0.7 },
    { left: size * 0.48, top: size * 0.02 },
  ];
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width: size, height: size }}>
      {spots.slice(0, burst ? 5 : 4).map((spot, index) => Platform.OS === "web" && !reduce
        ? createElement("div", { key: index, className: "sage-spark", style: { position: "absolute", left: spot.left, top: spot.top, width: 6, height: 6, borderRadius: 3, background: "#E8C872", animationDelay: `${index * 0.25}s` } })
        : <View key={index} style={{ position: "absolute", left: spot.left, top: spot.top, width: 6, height: 6, borderRadius: 3, backgroundColor: "#E8C872", opacity: reduce ? 0.7 : 0.45 }} />)}
    </View>
  );
}

function BabyCompanion({ name, size, dry = 0 }: { name?: string; size: number; dry?: number }) {
  const t = Math.min(4, Math.max(0, dry)) / 4;
  const gloss = (0.7 * (1 - t)).toFixed(2);
  const spread = 8 + t * 18;
  const left = (70 - spread).toFixed(1);
  const right = (70 + spread).toFixed(1);
  const down = t >= 1 ? "#F6E2C4" : t >= 0.5 ? "#E4C4A0" : "#C9A67C";
  const body = t >= 1 ? "#F3D7B0" : "#D7B48C";
  const stage = dry >= 4 ? "companion-dry" : dry <= 0 ? "companion-wet" : "companion-drying";
  const xml = `<svg width="${size}" height="${size}" viewBox="0 0 140 140" role="img" aria-label="${name || "your companion"}"><ellipse cx="70" cy="126" rx="26" ry="5" fill="#E8C872" opacity=".28"/><ellipse cx="${left}" cy="106" rx="${14 + t * 2}" ry="12" fill="${down}"/><ellipse cx="${right}" cy="106" rx="${14 + t * 2}" ry="12" fill="${down}"/><ellipse cx="70" cy="110" rx="${26 + t * 4}" ry="${16 + t * 4}" fill="${body}"/><ellipse cx="62" cy="112" rx="8" ry="6" fill="${down}" opacity="${(0.35 + t * 0.45).toFixed(2)}"/><ellipse cx="80" cy="100" rx="7" ry="5" fill="${down}" opacity="${(0.2 + t * 0.5).toFixed(2)}"/><circle cx="70" cy="70" r="26" fill="${down}"/><ellipse cx="52" cy="78" rx="6" ry="3.4" fill="#E7A090" opacity=".75"/><ellipse cx="88" cy="78" rx="6" ry="3.4" fill="#E7A090" opacity=".75"/><ellipse cx="58" cy="60" rx="12" ry="7" fill="#F4FFFC" opacity="${gloss}"/><ellipse cx="84" cy="96" rx="16" ry="9" fill="#E7F4F2" opacity="${gloss}"/><g class="sage-blink"><ellipse cx="60" cy="68" rx="7.2" ry="8.2" fill="#0B1F3A"/><ellipse cx="82" cy="68" rx="7.2" ry="8.2" fill="#0B1F3A"/><circle cx="62.4" cy="65" r="2.4" fill="#fff"/><circle cx="84.4" cy="65" r="2.4" fill="#fff"/></g><path d="M65 80 L70 86 L75 80 Z" fill="#E39A4A"/><path d="M60 48 C56 30 66 40 64 48" fill="${down}" stroke="#E8C872" stroke-width="1.2"/><path d="M70 46 C70 26 74 26 70 46" fill="${down}" stroke="#7FBFBF" stroke-width="1.2"/><path d="M80 48 C84 30 74 40 76 48" fill="${down}" stroke="#E8C872" stroke-width="1.2"/><circle cx="57" cy="30" r="2.3" fill="#1F8A8A"/><circle cx="72" cy="24" r="2.5" fill="#E8C872"/><circle cx="85" cy="30" r="2.3" fill="#1F8A8A"/></svg>`;
  const chick = Platform.OS === "web"
    ? createElement("div", { className: "sage-bob", style: { width: size, height: size }, dangerouslySetInnerHTML: { __html: xml } })
    : <SvgXml xml={xml} width={size} height={size} />;
  return (
    <View style={{ width: size, alignItems: "center" }} testID="companion-baby" accessibilityLabel={name || "your companion"}>
      <View testID={stage} accessibilityLabel={dry >= 4 ? "Dry fluffy chick" : dry <= 0 ? "Damp hatchling" : "Chick drying"}>
        {chick}
      </View>
      {name ? <Text style={{ color: "#E8C872", fontFamily: "Nunito_800ExtraBold", fontSize: Math.max(14, Math.round(size / 9)), marginTop: 6, textAlign: "center" }}>{name}</Text> : null}
    </View>
  );
}

/** Cracks spread, the shell splits, light bursts, and the named baby stays. */
export function HatchMoment({ name, size = 220 }: { name: string; size?: number }) {
  const [phase, setPhase] = useState<"crack" | "split" | "light" | "baby">("crack");
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    ensureEggCss();
    const webReduce = Platform.OS === "web" && typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      const still = value || webReduce;
      setReduce(still);
      if (still) setPhase("baby");
    }).catch(() => { if (webReduce) setPhase("baby"); });
    if (webReduce) return;
    const timers = [
      setTimeout(() => setPhase("split"), 700),
      setTimeout(() => setPhase("light"), 1400),
      setTimeout(() => setPhase("baby"), 2100),
    ];
    return () => timers.forEach(clearTimeout);
  }, []);
  return (
    <View testID="hatch-moment" accessibilityLabel={`${name} hatches`} style={{ width: size, alignItems: "center", minHeight: size }}>
      {phase === "baby" ? (
        <View style={{ width: size, alignItems: "center" }}>
          <BabyCompanion name={name} size={size} dry={0} />
          <Sparkles size={size} reduce={reduce} burst />
        </View>
      ) : (
        <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
          {phase === "light" ? <View testID="hatch-light" style={{ position: "absolute", width: size * 0.7, height: size * 0.7, borderRadius: size, backgroundColor: "#E8C872", opacity: 0.85 }} /> : null}
          <View style={{ flexDirection: "row", transform: [{ translateX: phase === "split" ? -8 : 0 }] }}>
            <EggSvg cracks={3} light={phase === "crack" ? 2 : 4} shells={phase === "crack" ? 0 : 3} size={size * 0.8} scale={1} label="Shell opening" />
          </View>
        </View>
      )}
    </View>
  );
}
