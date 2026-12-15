import type { MayuMood } from "@skillsetu/config";

const C = {
  body: "#1F6FD6",
  dark: "#1554A8",
  belly: "#86D3F5",
  vane: "#14946A",
  vaneLight: "#3CCB8E",
  gold: "#F5B400",
  teal: "#11B5C6",
  navy: "#1B2D78",
  beak: "#FF9600",
  ink: "#1F2937",
};

/** Inline SVG for the peacock species design. Moods: happy, cheer (tail fans), sad, think. The learner names the companion. */
export function mayuSvg(mood: MayuMood = "happy", size = 120, extraClass = ""): string {
  const cx = 70;
  const cy = 86;
  const feather = (a: number, len: number, s: number) => {
    const tipY = cy - len;
    const ey = tipY + 16 * s;
    return `<g transform="rotate(${a} ${cx} ${cy})">
        <path d="M${cx} ${cy} L${cx} ${ey}" stroke="${C.vane}" stroke-width="${2.4 * s}" stroke-linecap="round"/>
        <ellipse cx="${cx}" cy="${ey}" rx="${11 * s}" ry="${16 * s}" fill="${C.vane}"/>
        <ellipse cx="${cx}" cy="${ey - 1 * s}" rx="${8.5 * s}" ry="${12.5 * s}" fill="${C.vaneLight}"/>
        <ellipse cx="${cx}" cy="${ey}" rx="${6.4 * s}" ry="${7.6 * s}" fill="${C.gold}"/>
        <ellipse cx="${cx}" cy="${ey + 0.5 * s}" rx="${4.6 * s}" ry="${5.6 * s}" fill="${C.teal}"/>
        <ellipse cx="${cx}" cy="${ey + 1 * s}" rx="${2.6 * s}" ry="${3.3 * s}" fill="${C.navy}"/>
      </g>`;
  };

  let tail = "";
  if (mood === "cheer") {
    tail =
      `<path d="M${cx - 54} ${cy} A54 54 0 0 1 ${cx + 54} ${cy} Z" fill="#0F7A57"/>` +
      [-84, -60, -36, -12, 12, 36, 60, 84].map((a) => feather(a, 60, 1)).join("");
  } else if (mood === "sad") {
    tail = [118, 138, 158].map((a) => feather(a, 46, 0.78)).join("");
  } else {
    tail = [-52, -27, 27, 52].map((a) => feather(a, 54, 0.86)).join("");
  }

  const wings =
    mood === "cheer"
      ? `<ellipse cx="40" cy="74" rx="8" ry="16" fill="${C.dark}" transform="rotate(-50 40 74)"/><ellipse cx="100" cy="74" rx="8" ry="16" fill="${C.dark}" transform="rotate(50 100 74)"/>`
      : `<ellipse cx="45" cy="94" rx="8" ry="16" fill="${C.dark}" transform="rotate(18 45 94)"/><ellipse cx="95" cy="94" rx="8" ry="16" fill="${C.dark}" transform="rotate(-18 95 94)"/>`;

  const px = mood === "think" ? 2.5 : 0;
  const py = mood === "think" ? -3 : mood === "sad" ? 2 : 0;
  const beak =
    mood === "cheer"
      ? `<ellipse cx="70" cy="87" rx="4.5" ry="4" fill="#B8323B"/><path d="M63.5 81.5 Q70 78.5 76.5 81.5 L70 86.5 Z" fill="${C.beak}"/><path d="M66 88.5 L74 88.5 L70 94 Z" fill="#E07F00"/>`
      : `<path d="M64.5 81 Q70 78.5 75.5 81 L70 ${mood === "sad" ? 90 : 88.5} Z" fill="${C.beak}"/>`;
  const brows =
    mood === "sad"
      ? `<path d="M51 66.5 L61 62.5 M89 66.5 L79 62.5" stroke="${C.ink}" stroke-width="3" stroke-linecap="round"/>`
      : mood === "think"
        ? `<path d="M52 63.5 L61 63.5 M79 60.5 Q84 56.5 89 60.5" stroke="${C.ink}" stroke-width="3" stroke-linecap="round" fill="none"/>`
        : "";
  const tear = mood === "sad" ? `<path d="M86 79 q3.2 6 0 8.2 q-3.2 -2.2 0 -8.2z" fill="#1CB0F6"/>` : "";
  const sparkle =
    mood === "cheer"
      ? `<g fill="${C.gold}"><path d="M18 30 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z"/><path d="M122 24 l1.6 4 4 1.6 -4 1.6 -1.6 4 -1.6 -4 -4 -1.6 4 -1.6z"/></g>`
      : "";

  const height = Math.round((size * 130) / 140);
  const cls = ["mascot", extraClass].filter(Boolean).join(" ");
  return `<svg class="${cls}" width="${size}" height="${height}" viewBox="0 0 140 130" role="img" aria-label="Peacock companion, ${mood}">
      <ellipse cx="70" cy="124" rx="34" ry="4.5" fill="#000" opacity=".08"/>
      ${tail}${sparkle}
      <ellipse cx="61" cy="118" rx="8" ry="5" fill="${C.beak}"/><ellipse cx="79" cy="118" rx="8" ry="5" fill="${C.beak}"/>
      ${wings}
      <g stroke="${C.body}" stroke-width="2.6" stroke-linecap="round" fill="none"><path d="M70 56 Q64 46 62 38"/><path d="M70 56 L70 33"/><path d="M70 56 Q76 46 78 38"/></g>
      <g><circle cx="62" cy="37" r="4" fill="${C.teal}"/><circle cx="70" cy="32" r="4.4" fill="${C.teal}"/><circle cx="78" cy="37" r="4" fill="${C.teal}"/>
        <circle cx="62" cy="37" r="1.8" fill="${C.navy}"/><circle cx="70" cy="32" r="2" fill="${C.navy}"/><circle cx="78" cy="37" r="1.8" fill="${C.navy}"/></g>
      <ellipse cx="70" cy="85" rx="28" ry="32" fill="${C.body}"/>
      <ellipse cx="70" cy="99" rx="17" ry="16" fill="${C.belly}"/>
      <path d="M62 97 q4 4 8 0 q4 4 8 0 M58 105 q4 4 8 0 q4 4 8 0 q4 4 8 0" stroke="#5DBDE8" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      <ellipse cx="60" cy="73" rx="10" ry="10.5" fill="#fff"/><ellipse cx="80" cy="73" rx="10" ry="10.5" fill="#fff"/>
      <circle cx="${61 + px}" cy="${74 + py}" r="5" fill="${C.ink}"/><circle cx="${81 + px}" cy="${74 + py}" r="5" fill="${C.ink}"/>
      <circle cx="${62.8 + px}" cy="${71.8 + py}" r="1.8" fill="#fff"/><circle cx="${82.8 + px}" cy="${71.8 + py}" r="1.8" fill="#fff"/>
      ${brows}${tear}
      <circle cx="50" cy="85" r="4.5" fill="#FF8FB1" opacity=".7"/><circle cx="90" cy="85" r="4.5" fill="#FF8FB1" opacity=".7"/>
      ${beak}
    </svg>`;
}
