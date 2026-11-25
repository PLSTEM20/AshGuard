import { cx } from "../lib/format";

interface LogoProps {
  size?: "sm" | "md" | "lg";
  variant?: "dark" | "light";
  showWordmark?: boolean;
  tagline?: string;
  className?: string;
}

export default function Logo({
  size = "md",
  variant = "dark",
  showWordmark = true,
  tagline,
  className,
}: LogoProps) {
  return (
    <span className={cx("logo", `logo-${size}`, `logo-${variant}`, className)}>
      <svg
        className="logo-mark"
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect width="64" height="64" rx="18" fill="currentColor" />
        <path d="M32 49V29" stroke="#dbe8b5" strokeWidth="3" strokeLinecap="round" />
        <path
          d="M32 34C23.8 34 18.8 28.7 18 19.2c9.2-1 14.2 4.2 14 12.6Z"
          fill="#a7c957"
        />
        <path
          d="M32 38c8.2 0 13.2-5.3 14-14.8-9.2-1-14.2 4.2-14 12.6Z"
          fill="#dbe8b5"
        />
        <path d="M22 49h20" stroke="#dbe8b5" strokeWidth="3" strokeLinecap="round" />
      </svg>
      {showWordmark ? (
        <span className="logo-copy">
          <span className="logo-wordmark">AshGuard</span>
          {tagline ? <span className="logo-tagline">{tagline}</span> : null}
        </span>
      ) : null}
    </span>
  );
}
