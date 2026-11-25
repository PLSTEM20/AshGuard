import { TREE_STATUS_META } from "../lib/constants";
import type { TreeStatus } from "../types";

export default function TreeStatusLegend({
  className = "",
  includeConfirmed = true,
}: {
  className?: string;
  includeConfirmed?: boolean;
}) {
  const keys: TreeStatus[] = ["clear", "monitor", "warning", "inspection"];
  return (
    <div className={`tree-status-legend ${className}`} aria-label="Tree status colour key">
      {keys.map((key) => {
        const meta = TREE_STATUS_META[key];
        return (
          <span key={key} className="tree-status-legend-item">
            <i style={{ background: meta.color }} />
            <span>{key === "inspection" ? "Professional priority" : key === "warning" ? "Warning signs" : meta.short}</span>
          </span>
        );
      })}
      {includeConfirmed ? (
        <span className="tree-status-legend-item">
          <i className="confirmed-legend-dot" />
          <span>EAB confirmed</span>
        </span>
      ) : null}
    </div>
  );
}
