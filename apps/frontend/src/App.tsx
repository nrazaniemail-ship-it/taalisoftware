import { Refine } from "@refinedev/core";
import routerBindings from "@refinedev/react-router";
import { BrowserRouter, Route, Routes } from "react-router";
import AppLayout from "./components/layout/AppLayout";
import Dashboard from "./pages/Dashboard";
import OrganizationDetail from "./pages/OrganizationDetail";
import Organizations from "./pages/Organizations";
import Projects from "./pages/Projects";

const resources = [
  { name: "dashboard", list: "/" },
  { name: "organizations", list: "/organizations", show: "/organizations/:id" },
  { name: "projects", list: "/projects" },
];

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, "")}>
      <Refine
        routerProvider={routerBindings}
        resources={resources}
        options={{ syncWithLocation: true }}
      >
        <Routes>
          <Route element={<AppLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="organizations" element={<Organizations />} />
            <Route path="organizations/:id" element={<OrganizationDetail />} />
            <Route path="projects" element={<Projects />} />
          </Route>
        </Routes>
      </Refine>
    </BrowserRouter>
  );
}
