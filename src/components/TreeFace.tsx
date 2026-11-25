import type { Expression } from "../types";
import { safeExpression, treeFaceSvg } from "../lib/treeFace";
import { cx } from "../lib/format";

interface TreeFaceProps {
  expression: Expression | string;
  color?: string;
  size?: number;
  className?: string;
  label?: string;
}

export default function TreeFace({
  expression,
  color = "#3f8a5b",
  size = 56,
  className,
  label,
}: TreeFaceProps) {
  const expressionSafe = safeExpression(expression);
  return (
    <span
      className={cx("tree-face", `tree-face-${expressionSafe}`, className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={label || `${expressionSafe} tree expression`}
      dangerouslySetInnerHTML={{ __html: treeFaceSvg(expression, color, size) }}
    />
  );
}
