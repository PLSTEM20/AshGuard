import { lazy, Suspense, useEffect } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import AppShell from "./components/AppShell";
import { PageLoader } from "./components/Loading";
import ProShell from "./components/ProShell";
import ProtectedRoute from "./components/ProtectedRoute";

const CommunityMap = lazy(() => import("./pages/CommunityMap"));
const Home = lazy(() => import("./pages/Home"));
const Landing = lazy(() => import("./pages/Landing"));
const Login = lazy(() => import("./pages/Login"));
const MyTrees = lazy(() => import("./pages/MyTrees"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Notifications = lazy(() => import("./pages/Notifications"));
const ProfessionalAccess = lazy(() => import("./pages/ProfessionalAccess"));
const Profile = lazy(() => import("./pages/Profile"));
const Register = lazy(() => import("./pages/Register"));
const Restoration = lazy(() => import("./pages/Restoration"));
const Rewards = lazy(() => import("./pages/Rewards"));
const Scan = lazy(() => import("./pages/Scan"));
const TreeDetail = lazy(() => import("./pages/TreeDetail"));
const History = lazy(() => import("./pages/pro/History"));
const Inspections = lazy(() => import("./pages/pro/Inspections"));
const Organization = lazy(() => import("./pages/pro/Organization"));
const ProDashboard = lazy(() => import("./pages/pro/ProDashboard"));
const ProMap = lazy(() => import("./pages/pro/ProMap"));
const ProTreeDetail = lazy(() => import("./pages/pro/ProTreeDetail"));
const ProTrees = lazy(() => import("./pages/pro/ProTrees"));
const ReportDetail = lazy(() => import("./pages/pro/ReportDetail"));
const ReportInbox = lazy(() => import("./pages/pro/ReportInbox"));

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
      <Suspense fallback={<PageLoader />}>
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
      </Suspense>
    </>
  );
}
