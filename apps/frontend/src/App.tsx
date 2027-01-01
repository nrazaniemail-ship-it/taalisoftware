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
import ProjectStep from "./pages/ProjectStep";
import PortalSelectPage from "./pages/PortalSelect";
import OrgPortalHome from "./pages/OrgPortalHome";
import Directory from "./pages/Directory";
import CenterEvaluation from "./pages/CenterEvaluation";
import { CenterProvider, useCenter } from "./components/layout/CenterContext";
import ProjectCycles from "./pages/ProjectCycles";
import ProjectEvaluation from "./pages/ProjectEvaluation";
import CenterAssess from "./pages/CenterAssess";
import MyEvaluation from "./pages/MyEvaluation";
import { CENTER_SECTIONS } from "./lib/accessMatrix";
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
import EvzHome from "./pages/org/EvzHome";
import ProjectEvz from "./pages/org/ProjectEvz";
import Book from "./pages/org/Book";
import Out from "./pages/org/Out";
import { usePortalUser } from "./portal/PortalUser";
import OrgPortalLayout from "./portal/OrgPortalLayout";
import ClubPath from "./pages/org/ClubPath";
import RankingCycle from "./pages/RankingCycle";
import PersonProfile from "./pages/PersonProfile";
import OrgSettings, { OrgUsers } from "./pages/OrgSettings";
import OrgUserProfile from "./pages/OrgUserProfile";
import { clubAllowed } from "./lib/legacyAccess";
import OrgSubmit from "./pages/OrgSubmit";
import ExcellencePath from "./pages/ExcellencePath";
import DashboardList from "./pages/DashboardList";
import CenterSubmissions from "./pages/CenterSubmissions";
import ProtectedRoute from "./auth/ProtectedRoute";
import { AuthProvider } from "./auth/AuthProvider";

const resources = [
  { name: "dashboard", list: "/" },
  { name: "organizations", list: "/organizations", show: "/organizations/:id" },
  { name: "projects", list: "/projects", show: "/projects/:id" },
];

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

/** A Center section opens only for roles ticked in «تنظیمات ← دسترسی». The dashboard sends people to the first section they may open. */
function RequireSection({ section, children }: { section: string; children: ReactNode }) {
  const { allowed, user } = useCenter();
  if (!user || user.roles === undefined) return null;
  if (allowed(section)) return <>{children}</>;
  if (section === "/") {
    const first = CENTER_SECTIONS.find((x) => x.key !== "/" && allowed(x.key));
    if (first) return <Navigate to={first.key} replace />;
  }
  return <Result status="403" title="دسترسی ندارید" subTitle="دسترسی شما به این بخش را مسئول مرکز تعالی در «تنظیمات ← دسترسی» تعیین می‌کند." />;
}

/** A Club section opens only for roles ticked in «تنظیمات ← دسترسی». */
function RequireClub({ section, children }: { section: string; children: ReactNode }) {
  const { me } = usePortalUser();
  return clubAllowed(me, section) ? <>{children}</> : <NoAccess />;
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
              <Route path="users" element={<RequireClub section="/portal/users"><OrgUsers /></RequireClub>} />
              <Route path="users/:id" element={<RequireClub section="/portal/users"><OrgUserProfile /></RequireClub>} />
              <Route path="path" element={<ClubPath />} />
              <Route path="settings" element={<RequireClub section="/portal/settings"><OrgSettings /></RequireClub>} />
              <Route path="submit" element={<RequireClub section="/portal/submit"><OrgSubmit /></RequireClub>} />
              <Route path="legacy/dform/*" element={<RequireClub section="/portal/legacy/decl"><DeclForms /></RequireClub>} />
              <Route path="legacy/book" element={<RequireClub section="/portal/legacy/book"><Book /></RequireClub>} />
              <Route path="legacy/out" element={<RequireClub section="/portal/legacy/out"><Out /></RequireClub>} />
              <Route path="legacy/evz" element={<RequireClub section="/portal/legacy/evz"><EvzHome /></RequireClub>} />
              <Route path="legacy/evz/:projectId" element={<RequireClub section="/portal/legacy/evz"><ProjectEvz /></RequireClub>} />
              <Route path="legacy/home" element={<RequireClub section="/portal/legacy/home"><OrgDashboard /></RequireClub>} />
              <Route path="legacy/ana" element={<RequireClub section="/portal/legacy/ana"><Analysis /></RequireClub>} />
              <Route path="legacy/eval/*" element={<RequireClub section="/portal/legacy/eval"><Evaluation /></RequireClub>} />
              <Route path="legacy/impl/*" element={<RequireClub section="/portal/legacy/impl"><Impl /></RequireClub>} />
              <Route path="legacy/decl" element={<RequireClub section="/portal/legacy/decl"><DeclList /></RequireClub>} />
              <Route path="legacy/:section" element={<LegacyPage />} />
            </Route>
            <Route path="/" element={<ProtectedRoute portal="center"><CenterProvider><AppLayout /></CenterProvider></ProtectedRoute>}>
              <Route index element={<RequireSection section="/"><Dashboard /></RequireSection>} />
              <Route path="organizations" element={<RequireSection section="/organizations"><Organizations /></RequireSection>} />
              <Route path="organizations/:id" element={<RequireSection section="/organizations"><OrganizationDetail /></RequireSection>} />
              <Route path="projects" element={<RequireSection section="/projects"><ProjectCycles /></RequireSection>} />
              <Route path="projects/cycles/:cycleId" element={<RequireSection section="/projects"><Projects /></RequireSection>} />
                            <Route path="directory" element={<RequireSection section="/directory"><DirectoryEntry /></RequireSection>} />
              <Route path="directory/ranking/:cycleId" element={<RequireSection section="/directory"><RankingCycle /></RequireSection>} />
              <Route path="directory/:id" element={<RequireSection section="/directory"><OwnProfileOnly><PersonProfile /></OwnProfileOnly></RequireSection>} />
              <Route path="evaluation/:projectId" element={<RequireSection section="/evaluation"><ProjectEvaluation /></RequireSection>} />
              <Route path="assess" element={<RequireSection section="/assess"><CenterAssess /></RequireSection>} />
              <Route path="assess/:projectId/*" element={<RequireSection section="/assess"><MyEvaluation /></RequireSection>} />
              <Route path="settings" element={<RequireSection section="/settings"><CenterSettings /></RequireSection>} />
              <Route path="evaluation" element={<RequireSection section="/evaluation"><CenterEvaluation /></RequireSection>} />
              <Route path="path" element={<RequireSection section="/path"><ExcellencePath /></RequireSection>} />
              <Route path="rules" element={<RequireSection section="/rules"><CenterRules /></RequireSection>} />
              <Route path="dash/:kind" element={<RequireSection section="/"><DashboardList /></RequireSection>} />
              <Route path="completed" element={<RequireSection section="/"><CompletedProjects /></RequireSection>} />
              <Route path="submissions" element={<RequireSection section="/submissions"><CenterSubmissions /></RequireSection>} />
              <Route path="projects/:id/steps/:n" element={<RequireSection section="/projects"><ProjectStep /></RequireSection>} />
              <Route path="projects/:id" element={<RequireSection section="/projects"><ProjectDetail /></RequireSection>} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Refine>
      </AuthProvider>
    </BrowserRouter>
  );
}
