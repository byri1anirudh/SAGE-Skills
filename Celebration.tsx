import { Component, useEffect, useState, type ReactNode } from "react";
import { AccessibilityInfo, Text, View } from "react-native";

/**
 * LottieView is an ES class. On this React 19 / Hermes build, rendering the
 * required default called that class without `new` and replaced the lesson
 * with the boot error. Celebrations stay function components.
 */
class EffectBoundary extends Component<{ children: ReactNode }, { down: boolean }> {
  state = { down: false };

  static getDerivedStateFromError() {
    return { down: true };
  }

  render() {
    return this.state.down ? null : this.props.children;
  }
}

export function Celebration({ kind }: { kind: "correct" | "section" | "chapter" | "check" }) {
  return (
    <EffectBoundary>
      <Confetti active={kind !== "correct"} />
      <Burst kind={kind} />
    </EffectBoundary>
  );
}

function Confetti({ active }: { active: boolean }) {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduce).catch(() => setReduce(false));
  }, []);
  if (!active) return null;
  const dots = Array.from({ length: 18 }, (_, index) => {
    const left = (index * 37) % 100;
    const delay = (index % 6) * 80;
    return (
      <View
        key={index}
        style={{
          position: "absolute",
          left: `${left}%`,
          top: 8 + (index % 5) * 10,
          width: index % 2 ? 8 : 12,
          height: index % 2 ? 8 : 12,
          borderRadius: 6,
          backgroundColor: index % 3 === 0 ? "#E8C872" : "#F7F1E4",
          opacity: reduce ? 0.9 : 0.85,
          transform: [{ translateY: reduce ? 0 : (index % 4) * 6 }],
        }}
      />
    );
  });
  return (
    <View pointerEvents="none" style={{ height: 72, width: "100%", overflow: "hidden" }} testID="confetti">
      {reduce ? null : <ConfettiMotion delayHint={dots.length}>{dots}</ConfettiMotion>}
      {reduce ? dots : null}
    </View>
  );
}

function ConfettiMotion({ children }: { children: ReactNode; delayHint?: number }) {
  const reanimated = loadReanimated();
  if (!reanimated) return <View style={{ height: 72 }}>{children}</View>;
  return <Falling reanimated={reanimated}>{children}</Falling>;
}

function Falling({ reanimated, children }: { reanimated: NonNullable<ReturnType<typeof loadReanimated>>; children: ReactNode }) {
  const { default: Animated, useAnimatedStyle, useSharedValue, withRepeat, withTiming } = reanimated;
  const drop = useSharedValue(0);
  useEffect(() => {
    drop.value = withRepeat(withTiming(1, { duration: 1400 }), -1, false);
  }, [drop, withRepeat, withTiming]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: drop.value * 36 }] }));
  return <Animated.View style={[{ height: 72, width: "100%" }, style]}>{children}</Animated.View>;
}

function loadReanimated(): typeof import("react-native-reanimated") | null {
  try {
    return require("react-native-reanimated");
  } catch {
    return null;
  }
}

function Burst({ kind }: { kind: "correct" | "section" | "chapter" | "check" }) {
  const count = kind === "correct" ? 5 : 7;
  const label = kind === "correct" ? "Correct" : kind === "check" ? "Chapter check" : kind === "chapter" ? "Chapter saved" : "Section saved";
  return (
    <View pointerEvents="none" style={{ alignItems: "center", gap: 6 }} testID={`celebration-${kind}`}>
      <View style={{ flexDirection: "row", gap: 8, height: 28, alignItems: "center" }}>
        {Array.from({ length: count }, (_, index) => (
          <View
            key={index}
            style={{
              width: kind === "correct" ? 10 : 14,
              height: kind === "correct" ? 10 : 14,
              borderRadius: 8,
              backgroundColor: index % 2 === 0 ? "#E8C872" : "#F7F1E4",
            }}
          />
        ))}
      </View>
      <Text style={{ color: "#E8C872", fontFamily: "Nunito_800ExtraBold", fontSize: 13 }}>{label}</Text>
    </View>
  );
}
