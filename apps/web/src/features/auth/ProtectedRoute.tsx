import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuthStore } from "./authStore";
import { LoadingState } from "../../shared/components/PageElements";

export function ProtectedRoute() {
  const status = useAuthStore((state) => state.status);
  const { pathname, search } = useLocation();
  if (status === "initializing") return <LoadingState>Cargando sesión…</LoadingState>;
  return status === "authenticated" ? <Outlet /> :
    <Navigate replace to="/login" state={{ destination: pathname + search }} />;
}
