import { initials } from "../lib/format";
import { cx } from "../lib/format";

interface AvatarProps {
  name: string;
  color?: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
  ring?: boolean;
}

export default function Avatar({
  name,
  color = "#2a6442",
  size = "md",
  className,
  ring = false,
}: AvatarProps) {
  return (
    <span
      className={cx("avatar", `avatar-${size}`, ring && "avatar-ring", className)}
      style={{ backgroundColor: color }}
      title={name}
      aria-label={name}
    >
      {initials(name)}
    </span>
  );
}
