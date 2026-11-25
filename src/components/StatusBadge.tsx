import { Crown, ShieldCheck } from "lucide-react";
import { REPORT_STATUS_META, TREE_STATUS_META, PRIORITY_META } from "../lib/constants";
import { cx } from "../lib/format";
import type { TreeStatus } from "../types";

interface StatusBadgeProps {
  status: TreeStatus;
  label?: string;
  color?: string;
  confirmed?: boolean;
  size?: "sm" | "md";
  className?: string;
}

export function TreeStatusBadge({
  status,
  label,
  color,
  confirmed,
  size = "md",
  className,
}: StatusBadgeProps) {
  const meta = TREE_STATUS_META[status] || TREE_STATUS_META.clear;
  return (
    <span
      className={cx("status-badge", `status-${status}`, `status-badge-${size}`, className)}
      style={color ? ({ "--status-color": color } as React.CSSProperties) : undefined}
    >
      <span className="status-dot" style={{ background: color || meta.color }} />
      {confirmed ? <ShieldCheck size={13} /> : null}
      <span>{label || (confirmed ? "EAB confirmed" : meta.short)}</span>
    </span>
  );
}

export function ReportStatusBadge({
  status,
  className,
  showIcon = false,
}: {
  status: string;
  className?: string;
  showIcon?: boolean;
}) {
  const meta = REPORT_STATUS_META[status] || {
    label: status,
    tone: "neutral",
    description: "",
  };
  return (
    <span className={cx("report-status-badge", `tone-${meta.tone}`, className)}>
      {showIcon && meta.tone === "green" ? <ShieldCheck size={13} /> : null}
      {status === "confirmed_eab" ? <Crown size={13} /> : null}
      {meta.label}
    </span>
  );
}

export function PriorityBadge({
  priority,
  withLabel = true,
}: {
  priority: string;
  withLabel?: boolean;
}) {
  const meta = PRIORITY_META[priority] || PRIORITY_META.normal;
  return (
    <span className={cx("priority-badge", `tone-${meta.tone}`)}>
      <span className="priority-dot" />
      {withLabel ? meta.label : null}
    </span>
  );
}
