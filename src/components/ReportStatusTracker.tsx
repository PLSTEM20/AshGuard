import { Check, Circle } from "lucide-react";
import { REPORT_STATUS_META } from "../lib/constants";
import { cx } from "../lib/format";
import type { Report } from "../types";
import { ReportStatusBadge } from "./StatusBadge";

const steps = [
  { key: "new_report", label: "Received" },
  { key: "pending_review", label: "Review" },
  { key: "inspection_needed", label: "Inspection" },
  { key: "under_investigation", label: "Investigation" },
  { key: "outcome", label: "Outcome" },
  { key: "resolved", label: "Monitoring" },
];

const statusStep: Record<string, number> = {
  new_report: 0,
  pending_review: 1,
  inspection_needed: 2,
  under_investigation: 3,
  confirmed_eab: 4,
  action_taken: 4,
  resolved: 5,
};

export default function ReportStatusTracker({
  report,
  compact = false,
}: {
  report: Pick<Report, "status" | "treeConfirmedEab">;
  compact?: boolean;
}) {
  const currentStep = statusStep[report.status] ?? 0;
  const meta = REPORT_STATUS_META[report.status];
  const outcomeLabel =
    report.status === "confirmed_eab"
      ? "EAB confirmed"
      : report.status === "action_taken"
        ? "Action taken"
        : report.status === "resolved"
          ? "Outcome recorded"
          : "Outcome";

  return (
    <div className={cx("report-tracker", compact && "report-tracker-compact")}>
      <div className="report-tracker-head">
        <div>
          <span className="report-tracker-eyebrow">Report status</span>
          <ReportStatusBadge status={report.status} />
        </div>
        <p>{meta?.description}</p>
      </div>
      <ol className="report-tracker-steps" aria-label="Report lifecycle">
        {steps.map((step, index) => {
          const complete = index < currentStep;
          const active = index === currentStep;
          const isOutcome = step.key === "outcome";
          return (
            <li
              key={step.key}
              className={cx(complete && "is-complete", active && "is-active", isOutcome && "is-outcome")}
              aria-current={active ? "step" : undefined}
            >
              <span className="report-step-dot">
                {complete ? <Check size={12} /> : active ? <span /> : <Circle size={9} />}
              </span>
              <span className="report-step-label">
                {isOutcome ? outcomeLabel : step.label}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
