import { useEffect } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import AppShell from "./components/AppShell";
import ProShell from "./components/ProShell";
import ProtectedRoute from "./components/ProtectedRoute";
import CommunityMap from "./pages/CommunityMap";
import Home from "./pages/Home";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import MyTrees from "./pages/MyTrees";
import NotFound from "./pages/NotFound";
import Notifications from "./pages/Notifications";
import ProfessionalAccess from "./pages/ProfessionalAccess";
import Profile from "./pages/Profile";
import Register from "./pages/Register";
import Restoration from "./pages/Restoration";
import Rewards from "./pages/Rewards";
import Scan from "./pages/Scan";
import TreeDetail from "./pages/TreeDetail";
import History from "./pages/pro/History";
import Inspections from "./pages/pro/Inspections";
import Organization from "./pages/pro/Organization";
import ProDashboard from "./pages/pro/ProDashboard";
import ProMap from "./pages/pro/ProMap";
import ProTreeDetail from "./pages/pro/ProTreeDetail";
import ProTrees from "./pages/pro/ProTrees";
import ReportDetail from "./pages/pro/ReportDetail";
import ReportInbox from "./pages/pro/ReportInbox";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/professional/access" element={<ProfessionalAccess />} />

        <Route element={<ProtectedRoute role="community" />}>
          <Route element={<AppShell />}>
            <Route path="/home" element={<Home />} />
            <Route path="/map" element={<CommunityMap />} />
            <Route path="/scan" element={<Scan />} />
            <Route path="/trees/:id" element={<TreeDetail />} />
            <Route path="/rewards" element={<Rewards />} />
            <Route path="/my-trees" element={<MyTrees />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/restoration" element={<Restoration />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute role="professional" />}>
          <Route element={<ProShell />}>
            <Route path="/pro" element={<ProDashboard />} />
            <Route path="/pro/reports" element={<ReportInbox />} />
            <Route path="/pro/reports/:id" element={<ReportDetail />} />
            <Route path="/pro/map" element={<ProMap />} />
            <Route path="/pro/trees" element={<ProTrees />} />
            <Route path="/pro/trees/:id" element={<ProTreeDetail />} />
            <Route path="/pro/inspections" element={<Inspections />} />
            <Route path="/pro/history" element={<History />} />
            <Route path="/pro/organization" element={<Organization />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}
