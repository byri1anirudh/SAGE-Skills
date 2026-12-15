import { iconSvg } from "@skillsetu/ui";

export function Icon({
  name,
  size = 24,
  color,
  className = "",
}: {
  name: string;
  size?: number;
  color?: string;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex leading-none ${className}`}
      dangerouslySetInnerHTML={{ __html: iconSvg(name, size, color) }}
    />
  );
}
