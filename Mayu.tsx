import { mayuSvg, type MayuMood } from "@skillsetu/ui";
import { createElement } from "react";
import { Platform } from "react-native";
import { SvgXml } from "react-native-svg";

export function Mayu({ mood = "happy", size = 120 }: { mood?: MayuMood; size?: number }) {
  const height = Math.round((size * 130) / 140);
  const xml = mayuSvg(mood, size);
  if (Platform.OS === "web") {
    return createElement("div", {
      style: { width: size, height, display: "inline-block" },
      dangerouslySetInnerHTML: { __html: xml },
    });
  }
  return <SvgXml xml={xml} width={size} height={height} />;
}
