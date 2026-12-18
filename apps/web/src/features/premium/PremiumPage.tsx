import { Button, Card, Spinner } from "@skillcheck/ui";
import { Link, useSearchParams } from "react-router-dom";
import { useAuthStore } from "../auth/authStore";
import { usePremiumCheckout } from "./usePremiumCheckout";

const errors = {
  unavailable: "Checkout de prueba no está disponible por ahora. Tu plan no cambió.",
  creation: "No pudimos crear la sesión de prueba. Vuelve a comprobar tu plan antes de reintentar.",
  destination: "El destino recibido no corresponde a una sesión de prueba de Stripe Checkout.",
  browser: "No pudimos abrir Stripe Checkout en el navegador externo.",
  storage: "No pudimos preparar el regreso a SkillCheck. Vuelve a intentar desde una pestaña que permita almacenamiento de sesión.",
  expired: "La verificación terminó después de dos minutos sin confirmación. Consulta el plan en tu perfil.",
  session: "No pudimos verificar el plan con tu sesión actual. Vuelve a iniciar sesión para consultar tu plan.",
};
const linkClass = "inline-flex min-h-ui-target items-center font-ui-semibold text-ui-link underline underline-offset-4";

export function PremiumPage() {
  const ownerId = useAuthStore((auth) => auth.user?.id);
  const [search] = useSearchParams();
  return ownerId ? <PremiumCheckout key={ownerId} ownerId={ownerId} cancelledReturn={search.get("checkout") === "cancelled"} /> : null;
}

function PremiumCheckout({ ownerId, cancelledReturn }: { ownerId: string; cancelledReturn: boolean }) {
  const checkout = usePremiumCheckout(ownerId, cancelledReturn);
  const { state } = checkout;

  return (
    <section aria-labelledby="premium-heading" className="mx-auto grid max-w-5xl gap-6 py-5 sm:gap-8 sm:py-10">
      <Link className={`${linkClass} justify-self-start`} to="/perfil">Volver al perfil</Link>
      <div className="grid gap-4 rounded-ui-lg border border-ui-divider bg-ui-surface-raised p-6 sm:p-10">
        <h1 id="premium-heading" className="text-3xl font-ui-bold leading-ui-heading sm:text-5xl">Premium de prueba</h1>
        <p className="max-w-prose text-ui-lg leading-ui-body text-ui-text-muted">
          Practica tu comunicación oral en inglés con retos de 60 a 90 segundos.
        </p>
      </div>
      <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-6">
        <Card className="grid gap-3">
          <h2 className="text-ui-xl font-ui-semibold">Qué incluye</h2>
          <ul className="grid list-disc gap-2 ps-ui-lg leading-ui-body">
            <li>Retos de comunicación oral en inglés.</li>
            <li>Retroalimentación y puntuación después de cada intento.</li>
          </ul>
          <p className="text-ui-text-muted">Stripe Checkout se usa en modalidad de prueba. No ingreses datos de una tarjeta real.</p>
        </Card>
        <Card className="grid gap-4 wrap-anywhere">
          <h2 className="text-ui-xl font-ui-semibold">Tu plan</h2>
          {state.kind === "inactive" && (
            <>
              {(checkout.plan.isPending || checkout.plan.isFetching) && <p role="status">Consultando tu plan…</p>}
              {checkout.plan.isError && (
                <>
                  <p role="alert">No pudimos consultar tu plan.</p>
                  <Button variant="secondary" className="justify-self-start" onClick={() => void checkout.plan.refetch()}>Reintentar</Button>
                </>
              )}
              {checkout.plan.isSuccess && !checkout.plan.isFetching && checkout.plan.data === "FREE" && <p>Tu plan actual es Gratis.</p>}
              {!checkout.online && <p>Conéctate a internet para iniciar Checkout.</p>}
              <Button className="justify-self-start" disabled={!checkout.canStart} onClick={() => void checkout.startCheckout()}>
                Abrir Checkout de prueba
              </Button>
            </>
          )}
          {(state.kind === "creating" || state.kind === "redirecting") && (
            <div className="flex items-center gap-3" role="status">
              <Spinner />
              <p>{state.kind === "creating" ? "Creando sesión de prueba…" : "Abriendo Stripe Checkout…"}</p>
            </div>
          )}
          {state.kind === "pending" && (
            <>
              <p role="status" className="font-ui-semibold">Esperando confirmación del plan.</p>
              <p>Cuando termines en Stripe Checkout, vuelve a SkillCheck. Verificaremos tu plan durante un máximo de dos minutos.</p>
              {!checkout.online ? <p>La verificación se reanudará cuando te conectes.</p> : checkout.verificationUnavailable && (
                <p>No pudimos consultar tu plan. Volveremos a intentarlo.</p>
              )}
              <Button variant="secondary" className="justify-self-start" onClick={checkout.cancelVerification}>Cancelar verificación</Button>
            </>
          )}
          {state.kind === "success" && (
            <>
              <p role="status" className="font-ui-semibold text-ui-success-text">Premium de prueba activo.</p>
              <Link className={`${linkClass} justify-self-start`} to="/">Ir al catálogo</Link>
            </>
          )}
          {state.kind === "cancelled" && (
            <>
              <p role="status">Verificación cancelada.</p>
              <Button variant="secondary" className="justify-self-start" onClick={checkout.reviewPlan}>Volver a consultar mi plan</Button>
            </>
          )}
          {state.kind === "error" && (
            <>
              <p role="alert" className="text-ui-danger-text">{errors[state.reason]}</p>
              {state.reason === "expired" || state.reason === "session" ? (
                <Link className={`${linkClass} justify-self-start`} to="/perfil">Consultar mi perfil</Link>
              ) : (
                <Button variant="secondary" className="justify-self-start" onClick={checkout.reviewPlan}>Volver a consultar mi plan</Button>
              )}
            </>
          )}
        </Card>
      </div>
    </section>
  );
}
