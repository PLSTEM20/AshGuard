import {
  ArrowRight,
  BellRing,
  BrainCircuit,
  Camera,
  Check,
  ChevronDown,
  ClipboardCheck,
  FlaskConical,
  HeartHandshake,
  LockKeyhole,
  MapPin,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Sprout,
  TreeDeciduous,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useConfig } from "../context/ConfigContext";
import { TREE_STATUS_META } from "../lib/constants";
import Logo from "../components/Logo";
import TreeFace from "../components/TreeFace";

const stepItems = [
  {
    icon: Camera,
    number: "01",
    title: "Look closer",
    text: "Photograph a trunk, bark, or patch of canopy. Add a short field note about what caught your eye.",
  },
  {
    icon: BrainCircuit,
    number: "02",
    title: "Get a preliminary read",
    text: "AshGuard notes possible visual warning signs and explains its uncertainty. It never calls the result a diagnosis.",
  },
  {
    icon: ShieldCheck,
    number: "03",
    title: "Connect to a professional",
    text: "Send the record to the organization that covers the tree. If no one covers it, we say so plainly.",
  },
  {
    icon: Sprout,
    number: "04",
    title: "Turn concern into care",
    text: "Follow inspections, public findings, and next actions. Keep a long-term record that neighbors can trust.",
  },
];

export default function Landing() {
  const { user } = useAuth();
  const { config } = useConfig();
  const workspaceLink = user?.role === "professional" ? "/pro" : "/home";
  const liveAI = config?.aiMode === "live";

  return (
    <div className="landing">
      <header className="landing-nav">
        <Link to="/" aria-label="AshGuard home">
          <Logo size="md" />
        </Link>
        <nav className="landing-nav-links" aria-label="About AshGuard">
          <a href="#how-it-works">How it works</a>
          <a href="#signals">The signals</a>
          <a href="#professionals">For professionals</a>
          <a href="#honesty">Built honestly</a>
        </nav>
        <div className="landing-nav-actions">
          {user ? (
            <Link to={workspaceLink} className="btn btn-primary btn-sm">
              Open workspace <ArrowRight size={15} />
            </Link>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost btn-sm">
                Sign in
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm">
                Join the watch <ArrowRight size={15} />
              </Link>
            </>
          )}
        </div>
      </header>

      <main>
        <section className="landing-hero">
          <div className="landing-hero-glow" aria-hidden="true" />
          <div className="landing-hero-copy">
            <span className="landing-kicker">
              <span className="landing-kicker-dot" /> Community-powered forest health
            </span>
            <h1>
              Watch the ash.
              <span>Protect the forest.</span>
            </h1>
            <p className="landing-hero-lead">
              Emerald ash borer moves quietly. AshGuard gives neighbors a clear way to notice warning signs,
              record what they see, and reach the people who can inspect and act.
            </p>
            <div className="landing-hero-actions">
              <Link to={user ? workspaceLink : "/register"} className="btn btn-primary btn-lg">
                {user ? "Return to your trees" : "Start watching your neighborhood"} <ArrowRight size={18} />
              </Link>
              <Link to="/login?demo=community" className="btn btn-secondary btn-lg">
                <Sparkles size={17} /> Try the community demo
              </Link>
            </div>
            <div className="landing-hero-trust">
              <span><ShieldCheck size={16} /> Professional confirmation required</span>
              <span><LockKeyhole size={16} /> Private locations protected</span>
              <span><FlaskConical size={16} /> AI limits stated plainly</span>
            </div>
          </div>

          <div className="landing-hero-visual">
            <div className="hero-photo-card">
              <img src="/seed/ash-canopy.jpg" alt="Sunlight through the canopy of a green ash tree" />
              <div className="hero-photo-scrim" />
              <div className="hero-photo-head">
                <span className="hero-photo-label">Pilot observation</span>
                <span className="hero-photo-time">Sample record</span>
              </div>
              <div className="hero-photo-tree">
                <TreeFace expression="worried" color={TREE_STATUS_META.warning.color} size={68} />
                <div>
                  <span>ASH-1042 · Green ash</span>
                  <strong>Possible warning signs</strong>
                  <small>Lakeview Park · north grove</small>
                </div>
              </div>
            </div>

            <div className="hero-floating-card hero-floating-screening">
              <span className="hero-floating-icon">
                <FlaskConical size={18} />
              </span>
              <div>
                <span>Preliminary screening</span>
                <strong>Labelled demonstration</strong>
                <small>Not a diagnosis. A professional decides.</small>
              </div>
            </div>

            <div className="hero-floating-card hero-floating-update">
              <span className="hero-floating-avatar">ER</span>
              <div>
                <span>Professional update</span>
                <strong>Inspection scheduled</strong>
                <small>Hennepin Urban Forest Alliance</small>
              </div>
              <span className="hero-live-dot" aria-label="new" />
            </div>

            <div className="hero-leaf-shape" aria-hidden="true" />
          </div>
        </section>

        <section className="landing-snapshot" aria-label="Pilot snapshot">
          <div className="snapshot-label">
            <span>Pilot workspace</span>
            <strong>Sample data, real workflow</strong>
          </div>
          <div className="snapshot-stat"><strong>12</strong><span>ash trees mapped</span></div>
          <div className="snapshot-stat"><strong>19</strong><span>observations logged</span></div>
          <div className="snapshot-stat"><strong>7</strong><span>reports in the loop</span></div>
          <div className="snapshot-stat"><strong>1</strong><span>professional confirmation</span></div>
          <Link to="/login?demo=community" className="snapshot-link">
            Walk the full loop <ArrowRight size={15} />
          </Link>
        </section>

        <section className="landing-section landing-how" id="how-it-works">
          <div className="landing-section-head">
            <p className="eyebrow">One clear loop</p>
            <h2>From a sidewalk photo to a professional decision.</h2>
            <p>
              A community observation is useful only when it reaches the right person with enough context.
              AshGuard keeps that handoff visible at every step.
            </p>
          </div>
          <div className="landing-steps">
            {stepItems.map(({ icon: Icon, number, title, text }) => (
              <article className="landing-step" key={number}>
                <div className="landing-step-top">
                  <span className="landing-step-icon"><Icon size={22} /></span>
                  <span className="landing-step-number">{number}</span>
                </div>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="landing-section landing-signals" id="signals">
          <div className="landing-signals-copy">
            <p className="eyebrow">Read the canopy, not the alarm</p>
            <h2>Four honest signals. One tree at a time.</h2>
            <p>
              Tree expressions and colours change with what is actually on record. A warning colour means
              “look closer,” never “confirmed infestation.” A certified professional changes that final status.
            </p>
            <Link to="/login?demo=community" className="text-link">
              Explore the live status map <ArrowRight size={16} />
            </Link>
          </div>
          <div className="signal-grid">
            {(["clear", "monitor", "warning", "inspection"] as const).map((key) => {
              const meta = TREE_STATUS_META[key];
              return (
                <article className="signal-card" key={key} style={{ "--signal-color": meta.color } as React.CSSProperties}>
                  <TreeFace expression={meta.expression} color={meta.color} size={58} />
                  <div>
                    <span>{key === "inspection" ? "Professional attention" : meta.short}</span>
                    <strong>{key === "clear" ? "Keep watching" : key === "monitor" ? "Worth another look" : key === "warning" ? "Possible warning signs" : "Inspection requested"}</strong>
                    <p>{meta.description}</p>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section className="landing-professionals" id="professionals">
          <div className="pro-promo-copy">
            <p className="eyebrow eyebrow-light">For environmental professionals</p>
            <h2>Arrive with context, not a cold call.</h2>
            <p>
              Get a prioritized inbox of community reports with photos, preliminary screening, location
              privacy, tree history, and service-area ownership. Record inspections, publish findings, and
              keep residents informed.
            </p>
            <div className="pro-promo-points">
              <span><Check size={15} /> Triage by urgency and signal</span>
              <span><Check size={15} /> Only certified professionals confirm EAB</span>
              <span><Check size={15} /> Inspection and action history in one place</span>
            </div>
            <div className="pro-promo-actions">
              <Link to="/professional/access" className="btn btn-light btn-lg">
                Request professional access <ArrowRight size={17} />
              </Link>
              <Link to="/login?demo=professional" className="text-link text-link-light">
                Open the professional demo <ArrowRight size={15} />
              </Link>
            </div>
          </div>
          <div className="pro-promo-window" aria-label="Illustration of professional report inbox">
            <div className="pro-window-top">
              <span className="pro-window-dots"><i /><i /><i /></span>
              <span>Hennepin Urban Forest Alliance</span>
              <span className="pro-window-live"><i /> Pilot</span>
            </div>
            <div className="pro-window-summary">
              <div><span>Open reports</span><strong>5</strong></div>
              <div><span>Urgent</span><strong>2</strong></div>
              <div><span>Inspections due</span><strong>2</strong></div>
            </div>
            <div className="pro-window-queue">
              <p>Priority queue</p>
              {[
                ["RPT-2026-0165", "Larval galleries under loose bark", "Urgent"],
                ["RPT-2026-0142", "Possible EAB exit holes on park ash", "High"],
                ["RPT-2026-0178", "Suspicious holes on trail-side white ash", "High"],
              ].map(([ticket, title, priority]) => (
                <div className="pro-window-row" key={ticket}>
                  <span className="pro-window-tree"><TreeDeciduous size={17} /></span>
                  <div><strong>{title}</strong><small>{ticket} · Green ash</small></div>
                  <span className={`pro-window-priority ${priority.toLowerCase()}`}>{priority}</span>
                </div>
              ))}
            </div>
            <div className="pro-window-footer">
              <ClipboardCheck size={16} /> Inspection scheduled · tomorrow, 10:00 AM
            </div>
          </div>
        </section>

        <section className="landing-section landing-honesty" id="honesty">
          <div className="landing-section-head">
            <p className="eyebrow">Trust is part of the product</p>
            <h2>What AshGuard will never pretend to know.</h2>
            <p>
              Environmental tools should be careful with certainty. This pilot labels sample material,
              limits AI claims, and protects private locations by default.
            </p>
          </div>
          <div className="honesty-grid">
            <article className="honesty-card">
              <span className="honesty-icon"><BrainCircuit size={21} /></span>
              <h3>{liveAI ? "AI is a first look" : "Demonstration is labelled"}</h3>
              <p>
                {liveAI
                  ? "Live vision screening is configured, but AI output is still preliminary and can be wrong. Only a qualified professional can confirm EAB."
                  : "No live vision provider is connected. Screening results are clearly labeled sample output for interface testing — never presented as real analysis."}
              </p>
              <span className="honesty-foot"><FlaskConical size={14} /> {config?.aiStatus || "Screening mode is shown before you submit."}</span>
            </article>
            <article className="honesty-card">
              <span className="honesty-icon"><ScanLine size={21} /></span>
              <h3>Rewards follow verified action</h3>
              <p>
                Points are for useful photographs, tree registrations, restoration, and reports that reach
                professional review. Filing an unverified infestation claim does not earn points.
              </p>
              <span className="honesty-foot"><HeartHandshake size={14} /> Designed to encourage care, not alarm</span>
            </article>
            <article className="honesty-card">
              <span className="honesty-icon"><LockKeyhole size={21} /></span>
              <h3>Private places stay private</h3>
              <p>
                A tree on private land can appear as an approximate area on the community map. Exact
                coordinates and photos are limited to the reporter and authorized professionals.
              </p>
              <span className="honesty-foot"><MapPin size={14} /> Camera and location ask first</span>
            </article>
            <article className="honesty-card">
              <span className="honesty-icon"><Users size={21} /></span>
              <h3>Drones are a roadmap item</h3>
              <p>
                The record structure is ready for future aerial canopy surveys, but drone capture is not
                enabled in this build. No imaginary aircraft, no imaginary data.
              </p>
              <span className="honesty-foot"><BellRing size={14} /> {config?.features.drones.status === "planned" ? "Planned architecture only" : "Future architecture"}</span>
            </article>
          </div>
        </section>

        {config?.organizations.length ? (
          <section className="landing-partners">
            <span>Pilot workspace designed for</span>
            <div>
              {config.organizations.map((org) => (
                <div className="partner-chip" key={org.id}>
                  <span className="partner-mark">{org.name.charAt(0)}</span>
                  <div>
                    <strong>{org.name}</strong>
                    <small>{org.kind} · {org.serviceArea}</small>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        <section className="landing-cta">
          <div className="landing-cta-inner">
            <TreeFace expression="happy" color="#dbe8b5" size={72} />
            <div>
              <p className="eyebrow eyebrow-light">The next ash is on your way home</p>
              <h2>Start with one tree.</h2>
              <p>Register a neighborhood ash, add a photo, and help build the early-warning record together.</p>
            </div>
            <div className="landing-cta-actions">
              <Link to="/register" className="btn btn-light btn-lg">
                Join AshGuard <ArrowRight size={17} />
              </Link>
              <Link to="/professional/access" className="btn btn-outline-light btn-lg">
                Professional access
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-footer-brand">
          <Logo size="sm" variant="dark" />
          <p>A community forest-health pilot for the West Metro. Sample records are clearly marked.</p>
        </div>
        <div className="landing-footer-links">
          <div>
            <strong>Explore</strong>
            <a href="#how-it-works">How it works</a>
            <a href="#signals">Tree signals</a>
            <a href="#honesty">Trust & privacy</a>
          </div>
          <div>
            <strong>Join</strong>
            <Link to="/register">Community account</Link>
            <Link to="/professional/access">Professional access</Link>
            <Link to="/login">Sign in</Link>
          </div>
          <div>
            <strong>Pilot</strong>
            <span>West Metro, Minnesota</span>
            <span>AI: {config?.aiMode === "live" ? "Live screening · preliminary" : "Demonstration mode"}</span>
            <span>Drones: planned, not enabled</span>
          </div>
        </div>
        <div className="landing-footer-bottom">
          <span>© {new Date().getFullYear()} AshGuard prototype</span>
          <span>No private address is shown without permission.</span>
          <span className="footer-credits">Canopy photo: Matt Lavin · CC BY-SA 2.0 · pilot seed asset</span>
        </div>
      </footer>
    </div>
  );
}
