import { LoaderCircle } from "lucide-react";
import Logo from "./Logo";

export function Spinner({ size = 18, label }: { size?: number; label?: string }) {
  return (
    <span className="inline-spinner" aria-label={label || "Loading"}>
      <LoaderCircle size={size} className="spin" />
    </span>
  );
}

export function PageLoader({ label = "Growing your view…" }: { label?: string }) {
  return (
    <div className="page-loader" role="status" aria-live="polite">
      <Logo size="md" />
      <span className="loader-bar" aria-hidden="true">
        <span />
      </span>
      <p>{label}</p>
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`skeleton ${className}`} aria-hidden="true" />;
}

export function CardSkeleton() {
  return (
    <div className="card skeleton-card">
      <Skeleton className="skeleton-media" />
      <Skeleton className="skeleton-line skeleton-line-sm" />
      <Skeleton className="skeleton-line" />
      <Skeleton className="skeleton-line skeleton-line-md" />
    </div>
  );
}

export function InlineLoading({ text = "Working…" }: { text?: string }) {
  return (
    <span className="inline-loading">
      <Spinner size={16} /> {text}
    </span>
  );
}
