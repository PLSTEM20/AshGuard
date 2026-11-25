import { ArrowUpRight, Eye, LockKeyhole, MapPin, ShieldCheck, Users } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { cx, formatDistance, relativeTime } from "../lib/format";import type { TreeSummary } from "../types";
import Avatar from "./Avatar";
import TreeFace from "./TreeFace";
import { TreeStatusBadge } from "./StatusBadge";

interface TreeCardProps {
  tree: TreeSummary;
  to?: string;
  className?: string;
  compact?: boolean;
  meta?: ReactNode;
  actions?: ReactNode;
}

export default function TreeCard({
  tree,
  to,
  className,
  compact = false,
  meta,
  actions,
}: TreeCardProps) {
  const body = (
    <article className={cx("tree-card", compact && "tree-card-compact", className)} style={{ "--tree-accent": tree.statusColor } as React.CSSProperties}>
      <div className="tree-card-media">
        {tree.photoUrl ? (
          <img src={tree.photoUrl} alt={`${tree.commonName} ${tree.code}`} loading="lazy" />
        ) : (
          <div className="tree-card-face-fallback">
            <TreeFace expression={tree.expression} color={tree.statusColor} size={compact ? 50 : 64} />
          </div>
        )}
        <span className="tree-card-status">
          <TreeStatusBadge status={tree.monitoringStatus} label={tree.statusShort} confirmed={tree.confirmedEab} size="sm" />
        </span>
        {tree.approximateLocation ? (
          <span className="tree-card-private" title="Exact location protected">
            <LockKeyhole size={12} /> Approximate
          </span>
        ) : null}
      </div>
      <div className="tree-card-body">
        <div className="tree-card-title-row">
          <div>
            <span className="tree-card-code">{tree.code}</span>
            <h3>{tree.commonName}</h3>
          </div>
          <TreeFace expression={tree.expression} color={tree.statusColor} size={compact ? 36 : 42} className="tree-card-face" />
        </div>
        <p className="tree-card-location">
          <MapPin size={14} />
          <span>{tree.locationLabel}</span>
        </p>
        <div className="tree-card-meta">
          <span className="tree-card-owner">
            <Avatar name={tree.owner.name} color={tree.owner.avatarColor} size="xs" />
            {tree.owner.name}
          </span>
          <span className="meta-separator" aria-hidden="true" />
          <span>{tree.latestObservationAt ? `Checked ${relativeTime(tree.latestObservationAt)}` : "No observation yet"}</span>
        </div>
        {meta ? <div className="tree-card-custom-meta">{meta}</div> : null}
        <div className="tree-card-foot">
          <div className="tree-card-signals">
            {tree.riskScore != null ? (
              <span className={cx("mini-risk", tree.riskScore >= 7 ? "high" : tree.riskScore >= 4 ? "moderate" : "low")}>
                Visual risk {tree.riskScore}/10
              </span>
            ) : (
              <span className="mini-risk none">Not screened</span>
            )}
            <span className="tree-follower-count">
              <Users size={13} /> {tree.followers}
            </span>
          </div>
          {to ? (
            <span className="tree-card-open">
              Open <ArrowUpRight size={15} />
            </span>
          ) : null}
        </div>
        {actions ? (
          <div className="tree-card-actions" onClick={(event) => event.stopPropagation()}>
            {actions}
          </div>
        ) : null}
      </div>
    </article>
  );

  if (!to) return body;
  return (
    <Link to={to} className="tree-card-link" aria-label={`Open ${tree.code} ${tree.commonName}`}>
      {body}
    </Link>
  );
}

export function TreeListRow({
  tree,
  to,
  selected,
  onSelect,
  countLabel,
}: {
  tree: TreeSummary;
  to?: string;
  selected?: boolean;
  onSelect?: () => void;
  countLabel?: string;
}) {
  const content = (
    <div className={cx("tree-list-row", selected && "is-selected")}>
      <div className="tree-list-row-face" style={{ "--tree-accent": tree.statusColor } as React.CSSProperties}>
        <TreeFace expression={tree.expression} color={tree.statusColor} size={42} />
      </div>
      <div className="tree-list-row-copy">
        <div className="tree-list-row-top">
          <span className="tree-card-code">{tree.code}</span>
          <TreeStatusBadge status={tree.monitoringStatus} label={tree.statusShort} confirmed={tree.confirmedEab} size="sm" />
        </div>
        <strong>{tree.commonName}</strong>
        <span>{tree.locationLabel}</span>
        <div className="tree-list-row-meta">
          {tree.riskScore != null ? <span>Risk {tree.riskScore}/10</span> : <span>Not screened</span>}
          <span>·</span>
          <span>{tree.latestObservationAt ? relativeTime(tree.latestObservationAt) : "Awaiting first check"}</span>
          {countLabel ? (
            <>
              <span>·</span>
              <span>{countLabel}</span>
            </>
          ) : null}
        </div>
      </div>
      {tree.approximateLocation ? <LockKeyhole size={14} className="tree-list-row-lock" /> : <Eye size={14} className="tree-list-row-lock" />}
    </div>
  );

  if (to && !onSelect) {
    return (
      <Link to={to} className="tree-list-row-link">
        {content}
      </Link>
    );
  }
  return (
    <button type="button" className="tree-list-row-button" onClick={onSelect}>
      {content}
    </button>
  );
}

export function TreePrivacyNote({ tree }: { tree: TreeSummary }) {
  if (!tree.privacy || tree.privacy === "public") {
    return (
      <p className="privacy-note">
        <ShieldCheck size={15} />
        Exact location is shared because this tree is on public land or the reporter granted permission.
      </p>
    );
  }
  if (tree.canViewExactLocation) {
    return (
      <p className="privacy-note">
        <LockKeyhole size={15} />
        Exact location is limited to the reporter and authorized professionals. The public map shows an approximate area.
      </p>
    );
  }
  return (
    <p className="privacy-note">
      <LockKeyhole size={15} />
      Exact location is protected. This map shows an approximate area only — never a private address.
    </p>
  );
}

export function TreeDistance({ km }: { km: number }) {
  return <span className="tree-distance">{formatDistance(km)}</span>;
}
