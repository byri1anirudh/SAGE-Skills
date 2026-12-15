import { mayuSvg, type MayuMood } from "@skillsetu/ui";

export function Mayu({
  mood = "happy",
  size = 120,
  className = "",
}: {
  mood?: MayuMood;
  size?: number;
  className?: string;
}) {
  return (
    <span
      className={`inline-block leading-none ${className}`}
      dangerouslySetInnerHTML={{ __html: mayuSvg(mood, size) }}
    />
  );
}
