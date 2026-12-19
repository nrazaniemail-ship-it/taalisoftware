import { Refine } from "@refinedev/core";
import routerBindings from "@refinedev/react-router";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import AppLayout from "./components/layout/AppLayout";
import Dashboard from "./pages/Dashboard";
import OrganizationDetail from "./pages/OrganizationDetail";
import Organizations from "./pages/Organizations";
import Projects, { AssessorDirectory } from "./pages/Projects";
import ProjectDetail from "./pages/ProjectDetail";
import LoginPage from "./pages/Login";
import PortalSelectPage from "./pages/PortalSelect";
import ForgotPasswordPage from "./pages/ForgotPassword";
import ResetPasswordPage from "./pages/ResetPassword";
import OrgPortalHome from "./pages/OrgPortalHome";
import Directory from "./pages/Directory";
import OrgPortalLayout from "./portal/OrgPortalLayout";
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

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, "")}>
      <AuthProvider>
        <Refine routerProvider={routerBindings} resources={resources} options={{ syncWithLocation: true }}>
          <Routes>
            <Route path="/login" element={<PortalSelectPage />} />
            <Route path="/login/:portal" element={<LoginPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/portal" element={<ProtectedRoute portal="organization"><OrgPortalLayout /></ProtectedRoute>}>
              <Route index element={<OrgPortalHome />} />
              <Route path="settings" element={<OrgSettings />} />
              <Route path="submit" element={<OrgSubmit />} />
            </Route>
            <Route path="/" element={<ProtectedRoute portal="center"><AppLayout /></ProtectedRoute>}>
              <Route index element={<Dashboard />} />
              <Route path="organizations" element={<Organizations />} />
              <Route path="organizations/:id" element={<OrganizationDetail />} />
              <Route path="projects" element={<Projects />} />
              <Route path="assessors" element={<AssessorDirectory />} />
              <Route path="directory" element={<Directory />} />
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
