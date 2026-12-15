/** SkillSetu design tokens. Visual source of truth is the approved prototype. */
export const tokens = {
  primary: "#0E7490",
  primaryDark: "#0B5A70",
  primaryLight: "#DDF3F7",
  green: "#58CC02",
  greenDark: "#46A302",
  greenLight: "#D7FFB8",
  red: "#FF4B4B",
  redDark: "#D93A3A",
  redLight: "#FFDFE0",
  orange: "#FF9600",
  orangeDark: "#D97F00",
  yellow: "#FFC800",
  yellowDark: "#E0A800",
  blue: "#1CB0F6",
  blueDark: "#1899D6",
  ink: "#2F2F3A",
  muted: "#7A7A8C",
  line: "#E1E9EB",
  soft: "#F1F7F8",
  bg: "#FFFFFF",
  peacock: "#1F6FD6",
  peacockDark: "#1554A8",
  belly: "#86D3F5",
  feather: "#14946A",
  featherLight: "#3CCB8E",
  gold: "#F5B400",
  tealSpot: "#11B5C6",
  navy: "#1B2D78",
  frame: "#0F2A33",
  radius: 16,
  font: "Nunito",
} as const;

export type TokenName = keyof typeof tokens;

export const moods = ["happy", "cheer", "sad", "think"] as const;
export type MayuMood = (typeof moods)[number];
