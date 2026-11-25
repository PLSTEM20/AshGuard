import type { Expression } from "../types";

export function safeExpression(expression: string | undefined | null): Expression {
  if (expression === "worried" || expression === "alert") return expression;
  return "happy";
}

export function safeColor(color: string | undefined | null): string {
  return /^#[0-9a-fA-F]{6}$/.test(color || "") ? (color as string) : "#3f8a5b";
}

export function treeFaceSvg(
  expressionInput: string | undefined | null,
  colorInput?: string | null,
  size = 64,
): string {
  const expression = safeExpression(expressionInput);
  const color = safeColor(colorInput);
  const mouths: Record<Expression, string> = {
    happy: '<path d="M24 37 Q32 44 40 37" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>',
    worried:
      '<path d="M25 41 Q32 36.5 39 41" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
    alert:
      '<ellipse cx="32" cy="41.5" rx="3.4" ry="4.2" fill="currentColor"/>',
  };
  const eyes: Record<Expression, string> = {
    happy:
      '<circle cx="24" cy="29" r="2.5" fill="currentColor"/><circle cx="40" cy="29" r="2.5" fill="currentColor"/>',
    worried:
      '<path d="M20 25.5 L27 28" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M44 25.5 L37 28" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="24" cy="31" r="2.3" fill="currentColor"/><circle cx="40" cy="31" r="2.3" fill="currentColor"/>',
    alert:
      '<circle cx="24" cy="29.5" r="3" fill="currentColor"/><circle cx="40" cy="29.5" r="3" fill="currentColor"/><path d="M19.5 23.7 Q24 21.5 28.5 23.7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M35.5 23.7 Q40 21.5 44.5 23.7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  };
  const face =
    expression === "alert"
      ? `<circle cx="32" cy="32" r="21" fill="#fffaf0" stroke="${color}" stroke-width="3"/>`
      : `<circle cx="32" cy="32" r="21" fill="#fffdf7" stroke="${color}" stroke-width="3"/>`;
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="display:block">
    <path d="M32 14 C29.5 9 30.5 6 34 4 C36 8 35.2 11.5 32 14Z" fill="${color}" opacity=".9"/>
    <path d="M31 13 C26 11 23.5 7.5 24 3 C28.5 4 31 7.5 31 13Z" fill="${color}" opacity=".55"/>
    ${face}
    ${eyes[expression]}
    ${mouths[expression]}
    <path d="M44.5 44.5 Q48 47 48.5 51" stroke="${color}" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".35"/>
  </svg>`;
}

export function mapTreeMarkerHtml(
  expression: string | undefined,
  color: string | undefined,
  selected = false,
): string {
  return `<div class="map-tree-marker ${selected ? "is-selected" : ""}" style="--marker-color:${safeColor(color)}">${treeFaceSvg(expression, color, selected ? 50 : 42)}</div>`;
}
