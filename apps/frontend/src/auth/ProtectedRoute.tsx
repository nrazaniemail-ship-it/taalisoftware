import { Spin } from "antd";
import { Navigate } from "react-router";
import { useAuth, type PortalKey } from "./AuthProvider";

interface Props {
  children: React.ReactNode;
  /** When set, the user must have entered this portal through the login page. */
  portal?: PortalKey;
}

export default function ProtectedRoute({ children, portal }: Props) {
  const { profile, loading, portal: activePortal, previewMode } = useAuth();
  if (previewMode) {
    if (!activePortal || (portal && activePortal !== portal)) return <Navigate to="/login" replace />;
    return <>{children}</>;
  }
  if (loading) return <div style={{ minHeight: "60vh", display: "grid", placeItems: "center" }}><Spin size="large" /></div>;
  if (!profile) return <Navigate to={portal ? `/login/${portal}` : "/login"} replace />;
  if (portal && activePortal !== portal) return <Navigate to="/login" replace />;
  return <>{children}</>;
}
