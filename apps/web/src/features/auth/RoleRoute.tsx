import { Card } from "@skillcheck/ui";
import { Link, Outlet } from "react-router-dom";
import { PageHeader } from "../../shared/components/PageElements";
import { useAuthStore } from "./authStore";

export function RoleRoute({ role }: { role: string }) {
  const user = useAuthStore((state) => state.user);
  return user?.roles.includes(role) ? <Outlet /> :
    <section className="mx-auto max-w-lg">
      <Card className="grid gap-ui-lg">
        <PageHeader title="Sin permiso" description="Tu cuenta no tiene acceso a esta sección." />
        <Link className="sc-ui-button justify-self-start" to="/">Volver al inicio</Link>
      </Card>
    </section>;
}
