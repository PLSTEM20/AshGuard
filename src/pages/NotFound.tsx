import { ArrowLeft, Compass, Home, MapPinned } from "lucide-react";
import { Link } from "react-router-dom";
import Logo from "../components/Logo";
import TreeFace from "../components/TreeFace";
import { useAuth } from "../context/AuthContext";
import { useDocumentTitle } from "../lib/useApi";

export default function NotFound() {
  useDocumentTitle("Page not found");
  const { user } = useAuth();
  const workspace = user?.role === "professional" ? "/pro" : user ? "/home" : "/";

  return (
    <div className="not-found-page">
      <header className="not-found-nav">
        <Link to="/" aria-label="AshGuard home"><Logo size="md" /></Link>
        <Link to={workspace} className="btn btn-secondary btn-sm">
          {user ? "Back to workspace" : "Back to home"} <Home size={15} />
        </Link>
      </header>
      <main className="not-found-main">
        <div className="not-found-art" aria-hidden="true">
          <span className="not-found-sun" />
          <TreeFace expression="worried" color="#2a6442" size={128} />
          <span className="not-found-path" />
          <span className="not-found-marker"><Compass size={20} /></span>
        </div>
        <div className="not-found-copy">
          <span className="eyebrow">404 · Trail not found</span>
          <h1>This path leads out of the grove.</h1>
          <p>The page you were looking for does not exist, or it may have moved. The canopy is still right where you left it.</p>
          <div className="not-found-actions">
            <Link to={workspace} className="btn btn-primary"><ArrowLeft size={16} /> {user ? "Return to workspace" : "Return home"}</Link>
            {user?.role === "community" ? <Link to="/map" className="btn btn-secondary"><MapPinned size={16} /> Open tree map</Link> : null}
            {user?.role === "professional" ? <Link to="/pro/map" className="btn btn-secondary"><MapPinned size={16} /> Open service map</Link> : null}
          </div>
          <p className="not-found-hint">If a link inside AshGuard brought you here, the page may still be under construction. Every visible navigation link is intended to work.</p>
        </div>
      </main>
    </div>
  );
}
