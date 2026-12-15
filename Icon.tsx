import { iconSvg } from "@skillsetu/ui";
import { createElement } from "react";
import { Platform } from "react-native";
import { SvgXml } from "react-native-svg";

export function Icon({ name, size = 24, color }: { name: string; size?: number; color?: string }) {
  const xml = iconSvg(name, size, color);
  if (Platform.OS === "web") {
    return createElement("div", {
      style: { width: size, height: size, display: "inline-flex" },
      dangerouslySetInnerHTML: { __html: xml },
    });
  }
  return <SvgXml xml={xml} width={size} height={size} />;
}
