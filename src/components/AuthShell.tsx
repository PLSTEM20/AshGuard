import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ShieldCheck, Sprout } from "lucide-react";
import Logo from "./Logo";

export default function AuthShell({
  eyebrow,
  title,
  description,
  children,
  footer,
  backTo = "/",
  backLabel = "Back to AshGuard",
}: {
  eyebrow: string;
  title: ReactNode;
  description: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  backTo?: string;
  backLabel?: string;
}) {
  return (
    <div className="auth-page">
      <aside className="auth-aside">
        <div className="auth-aside-photo" aria-hidden="true" />
        <div className="auth-aside-scrim" aria-hidden="true" />
        <div className="auth-aside-top">
          <Link to="/" aria-label="AshGuard home">
            <Logo size="md" variant="light" />
          </Link>
        </div>
        <div className="auth-aside-copy">
          <span className="auth-aside-kicker">
            <Sprout size={15} /> Community canopy watch
          </span>
          <h2>Every ash tells a story. Neighbors help write it.</h2>
          <p>
            Photograph what you see, understand the warning signs, and hand the next step to a qualified
            professional when it matters.
          </p>
          <div className="auth-aside-points">
            <span><ShieldCheck size={15} /> Certified review for EAB</span>
            <span><ShieldCheck size={15} /> Private locations protected</span>
            <span><ShieldCheck size={15} /> Honest, labelled screening</span>
          </div>
        </div>
        <p className="auth-aside-note">
          Pilot workspace · sample trees and reports are demonstration records.
        </p>
      </aside>

      <main className="auth-main">
        <div className="auth-main-inner">
          <div className="auth-mobile-brand">
            <Link to="/" aria-label="AshGuard home">
              <Logo size="sm" variant="dark" />
            </Link>
          </div>
          <Link to={backTo} className="auth-back">
            <ArrowLeft size={15} /> {backLabel}
          </Link>
          <div className="auth-heading">
            <p className="eyebrow">{eyebrow}</p>
            <h1>{title}</h1>
            <p>{description}</p>
          </div>
          {children}
          {footer ? <div className="auth-footer">{footer}</div> : null}
        </div>
      </main>
    </div>
  );
}
