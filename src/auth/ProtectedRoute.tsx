import { Navigate } from "react-router";
import { useAuth, type PortalKey } from "./AuthProvider";

interface Props {
  children: React.ReactNode;
  /** The portal this workspace belongs to; without a matching choice the portal chooser is shown. */
  portal: PortalKey;
}

export default function ProtectedRoute({ children, portal }: Props) {
  const { portal: activePortal } = useAuth();
  if (activePortal !== portal) return <Navigate to="/portals" replace />;
  return <>{children}</>;
}
