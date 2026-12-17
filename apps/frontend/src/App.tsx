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
            <Route path="/login" element={<LoginPage />} />
            <Route path="*" element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
              <Route index element={<Dashboard />} />
              <Route path="organizations" element={<Organizations />} />
              <Route path="organizations/:id" element={<OrganizationDetail />} />
              <Route path="projects" element={<Projects />} />
              <Route path="assessors" element={<AssessorDirectory />} />
              <Route path="projects/:id" element={<ProjectDetail />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Refine>
      </AuthProvider>
    </BrowserRouter>
  );
}
