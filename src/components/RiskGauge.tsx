import { cx } from "../lib/format";

interface RiskGaugeProps {
  score: number | null | undefined;
  compact?: boolean;
  showDisclaimer?: boolean;
}

export function riskTone(score: number | null | undefined): "low" | "moderate" | "high" | "none" {
  if (score == null) return "none";
  if (score >= 7) return "high";
  if (score >= 4) return "moderate";
  return "low";
}

export default function RiskGauge({ score, compact = false, showDisclaimer = false }: RiskGaugeProps) {
  const tone = riskTone(score);
  const value = score ?? 0;
  return (
    <div className={cx("risk-gauge", `risk-${tone}`, compact && "risk-gauge-compact")}>
      <div className="risk-value-row">
        <span className="risk-value">{score == null ? "—" : value}</span>
        <span className="risk-denominator">/10</span>
        <span className="risk-label">
          {score == null ? "Not screened" : tone === "high" ? "High visual risk" : tone === "moderate" ? "Moderate visual risk" : "Low visual risk"}
        </span>
      </div>
      <div className="risk-track" role="meter" aria-valuemin={1} aria-valuemax={10} aria-valuenow={value} aria-label="Preliminary visual risk score">
        {Array.from({ length: 10 }, (_, index) => (
          <span
            key={index}
            className={cx("risk-segment", index < value && "is-filled")}
            style={{ transitionDelay: `${index * 25}ms` }}
          />
        ))}
      </div>
      <div className="risk-scale">
        <span>Lower concern</span>
        <span>Inspect</span>
      </div>
      {showDisclaimer ? (
        <p className="risk-disclaimer">A preliminary visual risk estimate, never a diagnosis.</p>
      ) : null}
    </div>
  );
}
