import { Spin } from "antd";
import { Navigate } from "react-router";
import { useAuth } from "./AuthProvider";

export default function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { profile, loading } = useAuth();
  if (loading) return <div style={{ minHeight: "60vh", display: "grid", placeItems: "center" }}><Spin size="large" /></div>;
  if (!profile) return <Navigate to="/login" replace />;
  return <>{children}</>;
}
