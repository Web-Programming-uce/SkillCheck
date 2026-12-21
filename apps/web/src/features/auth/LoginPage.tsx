import { useEffect, useState } from "react";
import { useLocation, useNavigate, Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button, Card, TextField } from "@skillcheck/ui";
import { Notice, PageHeader } from "../../shared/components/PageElements";
import { loginSchema, registrationSchema } from "./schemas";
import { mockAuth } from "./AuthProvider";
import { NativeLoginCancelled } from "./NativeOidcClient";
import { safeDestination } from "./AuthClient";
import { useAuthStore } from "./authStore";

const loginFormSchema = loginSchema.extend({
  displayName: z.string().optional(),
  confirmation: z.string().optional(),
});
type Values = z.infer<typeof loginFormSchema>;
const fields = [
  ["displayName", "Nombre", "text", "name"],
  ["email", "Correo electrónico", "email", "email"],
  ["password", "Contraseña", "password", "current-password"],
  ["confirmation", "Confirmar contraseña", "password", "new-password"],
] as const;

export function LoginPage({ registration = false }: { registration?: boolean }) {
  const client = useAuthStore((state) => state.client);
  const location = useLocation();
  const navigate = useNavigate();
  const completeSignIn = useAuthStore((state) => state.completeSignIn);
  useEffect(() => () => { void client?.cancelLogin?.(); }, [client]);
  const destination = safeDestination(location.state?.destination);
  const [redirecting, setRedirecting] = useState(false);
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<Values>({
    resolver: zodResolver(registration ? loginFormSchema.superRefine((values, context) => {
      const result = registrationSchema.safeParse(values);
      if (!result.success) {
        for (const issue of result.error.issues) context.addIssue({ code: "custom", path: issue.path, message: issue.message });
      }
    }) : loginFormSchema),
  });

  async function submit(values?: Values) {
    if (!client || redirecting) return;
    setRedirecting(true);
    try {
      await (registration ? client.register(destination, values?.email) : client.login(destination, values?.email));
      if (await completeSignIn()) {
        navigate(destination, { replace: true });
      } else if (client.cancelLogin) {
        setRedirecting(false);
      }
    } catch (error) {
      if (!(error instanceof NativeLoginCancelled)) {
        setError("root", { message: "No pudimos iniciar la sesión. Inténtalo de nuevo." });
      }
      setRedirecting(false);
    }
  }

  const title = registration ? "Crear cuenta" : "Iniciar sesión";

  return <section className="mx-auto max-w-lg">
    <Card className="grid gap-ui-lg p-ui-lg sm:p-ui-xl">
      <PageHeader title={title} description={mockAuth ? undefined :
        "Continuarás en el portal de acceso de SkillCheck."} />
      {!client && <Notice tone="warning">La autenticación no está disponible.</Notice>}
      {client?.cancelLogin && redirecting && <Notice>
        <p>Completa la autenticación en tu navegador.</p>
        <Button className="justify-self-start" variant="secondary" type="button"
          onClick={() => void client.cancelLogin?.()}>Cancelar inicio de sesión</Button>
      </Notice>}
      <form className="grid gap-ui-md" noValidate onSubmit={mockAuth ? handleSubmit(submit) : (event) => {
        event.preventDefault();
        void submit();
      }}>
        {mockAuth && fields.filter(([name]) => registration || name === "email" || name === "password")
          .map(([name, label, type, autocomplete]) => <TextField key={name} label={label} id={name} type={type}
            autoComplete={registration && name === "password" ? "new-password" : autocomplete}
            error={errors[name]?.message} {...register(name)} />)}
        {errors.root && <Notice tone="error">{errors.root.message}</Notice>}
        <Button type="submit" loading={isSubmitting || redirecting} disabled={!client || isSubmitting || redirecting}>{title}</Button>
      </form>
      <div className="flex flex-wrap items-center gap-x-ui-sm border-t border-ui-divider pt-ui-sm text-ui-sm">
        <span className="text-ui-text-muted">{registration ? "¿Ya tienes cuenta?" : "¿Aún no tienes cuenta?"}</span>
        <Link className="sc-ui-text-link" to={registration ? "/login" : "/registro"} state={{ destination }}>
          {registration ? "Iniciar sesión" : "Crear cuenta"}
        </Link>
      </div>
    </Card>
  </section>;
}
