
import { Card } from "@skillcheck/ui";
import { Link } from "react-router-dom";
import { PageHeader } from "./PageElements";

export function NotFound() {
  return (
    <section className="mx-auto max-w-lg">
      <Card className="grid gap-ui-lg">
        <PageHeader title="Página no encontrada" description="Vuelve al catálogo para elegir un reto." />
        <Link to="/" className="sc-ui-button justify-self-start">Volver al catálogo</Link>
      </Card>
    </section>
  );
}
