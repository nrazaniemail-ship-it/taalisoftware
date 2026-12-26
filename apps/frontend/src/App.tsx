import { Result } from "antd";
import type { ReactNode } from "react";
import { Refine } from "@refinedev/core";
import routerBindings from "@refinedev/react-router";
import { BrowserRouter, Navigate, Route, Routes, useParams } from "react-router";
import AppLayout from "./components/layout/AppLayout";
import Dashboard from "./pages/Dashboard";
import OrganizationDetail from "./pages/OrganizationDetail";
import Organizations from "./pages/Organizations";
import Projects from "./pages/Projects";
import ProjectDetail from "./pages/ProjectDetail";
import PortalSelectPage from "./pages/PortalSelect";
import OrgPortalHome from "./pages/OrgPortalHome";
import Directory from "./pages/Directory";
import CenterEvaluation from "./pages/CenterEvaluation";
import { CenterProvider, useCenter } from "./components/layout/CenterContext";
import MyProject from "./pages/MyProject";
import MyEvaluation from "./pages/MyEvaluation";
import CenterSettings from "./pages/CenterSettings";
import CenterRules from "./pages/CenterRules";
import CompletedProjects from "./pages/CompletedProjects";
import LegacyPage, { NoAccess } from "./portal/LegacyPage";
import AutoBackup from "./portal/AutoBackup";
import DeclList from "./pages/org/DeclList";
import DeclForms from "./pages/org/DeclForms";
import Impl from "./pages/org/Impl";
import Evaluation from "./pages/org/Evaluation";
import Analysis from "./pages/org/Analysis";
import OrgDashboard from "./pages/org/Dashboard";
import Evz from "./pages/org/Evz";
import Book from "./pages/org/Book";
import Out from "./pages/org/Out";
import { usePortalUser } from "./portal/PortalUser";
import OrgPortalLayout from "./portal/OrgPortalLayout";
import PersonProfile from "./pages/PersonProfile";
import OrgSettings from "./pages/OrgSettings";
import OrgSubmit from "./pages/OrgSubmit";
import CenterSubmissions from "./pages/CenterSubmissions";
import ProtectedRoute from "./auth/ProtectedRoute";
import { AuthProvider } from "./auth/AuthProvider";

const resources = [
  { name: "dashboard", list: "/" },
  { name: "organizations", list: "/organizations", show: "/organizations/:id" },
  { name: "projects", list: "/projects", show: "/projects/:id" },
];

function RequireHead({ children }: { children: ReactNode }) {
  const { level } = usePortalUser();
  return level >= 3 ? <>{children}</> : <NoAccess />;
}

/** «کاربران»: the Center head sees the whole directory; every other user sees only his or her own profile. */
function DirectoryEntry() {
  const { isHead, user } = useCenter();
  if (!user || (user.roles === undefined)) return null;
  if (isHead) return <Directory />;
  return <Navigate to={`/directory/${user.id}`} replace />;
}
function OwnProfileOnly({ children }: { children: ReactNode }) {
  const { isHead, user } = useCenter();
  const { id } = useParams();
  if (!user || user.roles === undefined) return null;
  if (isHead || id === user.id) return <>{children}</>;
  return <Navigate to={`/directory/${user.id}`} replace />;
}

/** «ارزشیابی»: the Center head and lead assessors. */
function RequireEvaluator({ children }: { children: ReactNode }) {
  const { isHead, user } = useCenter();
  if (isHead || user?.roles?.includes("lead_assessor")) return <>{children}</>;
  if (user && user.roles === undefined) return null;
  return <Result status="403" title="دسترسی ندارید" subTitle="ورود به بخش «ارزشیابی» فقط برای مسئول مرکز و سرارزیابان ممکن است." />;
}

function RequireLevel({ min, children }: { min: number; children: ReactNode }) {
  const { level } = usePortalUser();
  return level >= min ? <>{children}</> : <NoAccess />;
}

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, "")}>
      <AuthProvider>
        <Refine routerProvider={routerBindings} resources={resources} options={{ syncWithLocation: true }}>
          <Routes>
            <Route path="/portals" element={<PortalSelectPage />} />
            <Route path="/login" element={<Navigate to="/portals" replace />} />
            <Route path="/portal" element={<ProtectedRoute portal="organization"><AutoBackup><OrgPortalLayout /></AutoBackup></ProtectedRoute>}>
              <Route index element={<OrgPortalHome />} />
              <Route path="settings" element={<OrgSettings />} />
              <Route path="submit" element={<RequireHead><OrgSubmit /></RequireHead>} />
              <Route path="legacy/dform/*" element={<RequireLevel min={1}><DeclForms /></RequireLevel>} />
              <Route path="legacy/book" element={<RequireLevel min={1}><Book /></RequireLevel>} />
              <Route path="legacy/out" element={<RequireLevel min={3}><Out /></RequireLevel>} />
              <Route path="legacy/evz" element={<RequireLevel min={2}><Evz /></RequireLevel>} />
              <Route path="legacy/home" element={<RequireLevel min={3}><OrgDashboard /></RequireLevel>} />
              <Route path="legacy/ana" element={<RequireLevel min={3}><Analysis /></RequireLevel>} />
              <Route path="legacy/eval/*" element={<RequireLevel min={2}><Evaluation /></RequireLevel>} />
              <Route path="legacy/impl/*" element={<RequireLevel min={2}><Impl /></RequireLevel>} />
              <Route path="legacy/decl" element={<RequireLevel min={1}><DeclList /></RequireLevel>} />
              <Route path="legacy/:section" element={<LegacyPage />} />
            </Route>
            <Route path="/" element={<ProtectedRoute portal="center"><CenterProvider><AppLayout /></CenterProvider></ProtectedRoute>}>
              <Route index element={<Dashboard />} />
              <Route path="organizations" element={<Organizations />} />
              <Route path="organizations/:id" element={<OrganizationDetail />} />
              <Route path="projects" element={<Projects />} />
                            <Route path="directory" element={<DirectoryEntry />} />
              <Route path="directory/:id" element={<OwnProfileOnly><PersonProfile /></OwnProfileOnly>} />
              <Route path="my-project/:id" element={<MyProject />} />
              <Route path="my-eval/:projectId/*" element={<MyEvaluation />} />
              <Route path="settings" element={<CenterSettings />} />
              <Route path="evaluation" element={<RequireEvaluator><CenterEvaluation /></RequireEvaluator>} />
              <Route path="rules" element={<CenterRules />} />
              <Route path="completed" element={<CompletedProjects />} />
              <Route path="submissions" element={<CenterSubmissions />} />
              <Route path="projects/:id" element={<ProjectDetail />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Refine>
      </AuthProvider>
    </BrowserRouter>
  );
}
