import {
  CalendarDays,
  CircleHelp,
  FlaskConical,
  ScanEye,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import type { ReactNode } from "react";
import { cx, formatDateTime } from "../lib/format";
import type { AiAnalysis } from "../types";
import RiskGauge from "./RiskGauge";

function modeMeta(mode: string) {
  if (mode === "live") {
    return {
      icon: ScanEye,
      label: "Live AI vision screening",
      eyebrow: "Preliminary AI screening",
      tone: "live",
    };
  }
  return {
    icon: FlaskConical,
    label: "Demonstration mode",
    eyebrow: "Clearly labelled demonstration",
    tone: "demo",
  };
}

export default function AiAnalysisCard({
  analysis,
  compact = false,
  actions,
}: {
  analysis: AiAnalysis;
  compact?: boolean;
  actions?: ReactNode;
}) {
  const meta = modeMeta(analysis.mode);
  const ModeIcon = meta.icon;

  return (
    <section className={cx("ai-card", `ai-card-${meta.tone}`, compact && "ai-card-compact")}>
      <div className="ai-mode-banner">
        <span className="ai-mode-icon">
          <ModeIcon size={18} />
        </span>
        <div>
          <span className="ai-mode-eyebrow">{meta.eyebrow}</span>
          <strong>{meta.label}</strong>
        </div>
        {analysis.seeded ? <span className="sample-pill">Sample record</span> : null}
        <span className={cx("ai-risk-pill", analysis.riskLevel)}>
          {analysis.riskLevel === "high" ? "Higher visual concern" : analysis.riskLevel === "moderate" ? "Monitor closely" : "Lower visual concern"}
        </span>
      </div>

      {analysis.mode !== "live" ? (
        <div className="ai-demo-warning">
          <TriangleAlert size={18} />
          <div>
            <strong>These are sample results, not real photo analysis.</strong>
            <p>{analysis.notice}</p>
            {analysis.fallbackReason ? <p className="ai-fallback-reason">{analysis.fallbackReason}</p> : null}
          </div>
        </div>
      ) : (
        <div className="ai-live-note">
          <Sparkles size={17} />
          <p>{analysis.notice}</p>
        </div>
      )}

      <div className="ai-card-main">
        <div className="ai-score-column">
          <RiskGauge score={analysis.riskScore} showDisclaimer />
          <div className="ai-confidence">
            <span>Screen confidence</span>
            <strong className={analysis.confidence}>{analysis.confidence}</strong>
          </div>
        </div>
        <div className="ai-summary-column">
          <p className="ai-summary">{analysis.summary}</p>
          <p className="ai-explanation">{analysis.explanation}</p>
          <div className="ai-signs">
            <div className="ai-signs-head">
              <h4>Visible signs considered</h4>
              <span>{analysis.signs.length ? `${analysis.signs.length} noted` : "None noted"}</span>
            </div>
            {analysis.signs.length ? (
              analysis.signs.map((sign) => (
                <div className="ai-sign" key={sign.key}>
                  <div className="ai-sign-copy">
                    <strong>{sign.label}</strong>
                    <p>{sign.description}</p>
                  </div>
                  <div className="ai-sign-confidence">
                    <span>{Math.round(sign.confidence * 100)}%</span>
                    <div className="confidence-track">
                      <span style={{ width: `${Math.round(sign.confidence * 100)}%` }} />
                    </div>
                    <small>{sign.confidenceLabel || (sign.confidence >= 0.75 ? "high" : sign.confidence >= 0.45 ? "moderate" : "low")}</small>
                  </div>
                </div>
              ))
            ) : (
              <div className="ai-no-signs">
                <CircleHelp size={18} />
                <p>No specific visual signs were listed. That does not prove the tree is healthy — a clear photo may simply not show the trunk or canopy in enough detail.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="ai-recommendation">
        <span className="ai-recommendation-icon">
          <ShieldCheck size={19} />
        </span>
        <div>
          <strong>Suggested next step</strong>
          <p>{analysis.recommendedAction}</p>
        </div>
      </div>

      <div className="ai-disclaimer">
        <ShieldAlert size={17} />
        <p>{analysis.disclaimer}</p>
      </div>

      <div className="ai-card-footer">
        <span>
          <CalendarDays size={14} /> {formatDateTime(analysis.analyzedAt)}
        </span>
        {analysis.provider ? <span>{analysis.provider}{analysis.model ? ` · ${analysis.model}` : ""}</span> : null}
      </div>

      {actions ? <div className="ai-card-actions">{actions}</div> : null}
    </section>
  );
}
