import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge, Button, Card, Checkbox, Select, TextField } from "@skillcheck/ui";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { ApiClientError, apiFetch } from "../../shared/api/http";
import { preferencesSchema } from "./schemas";
import { LoadingState, Notice, PageHeader, RetryState, sectionTitleClass } from "../../shared/components/PageElements";

type Preferences = z.infer<typeof preferencesSchema>;
interface Profile {
  id: string;
  email: string;
  displayName: string;
  roles: string[];
  entitlement: string;
  preferences: Preferences;
}

export function ProfilePage() {
  const profile = useQuery({
    queryKey: ["me"],
    meta: { inlineError: true },
    queryFn: ({ signal }) => apiFetch<Profile>("/me", { auth: true, signal }),
  });

  return <section className="grid max-w-3xl gap-ui-lg">
    <PageHeader title="Perfil" action={<Link className="sc-ui-text-link" to="/premium">Ver Premium de prueba</Link>} />
    {profile.isPending ? <LoadingState>Cargando perfil…</LoadingState> : profile.data ?
      <PreferencesForm profile={profile.data} /> :
      <RetryState message="No pudimos cargar tu perfil." retry={() => void profile.refetch()} />}
  </section>;
}

function PreferencesForm({ profile }: { profile: Profile }) {
  const queries = useQueryClient();
  const { register, handleSubmit, setError, reset, formState: { errors } } = useForm<Preferences>({
    resolver: zodResolver(preferencesSchema),
    defaultValues: profile.preferences,
  });
  const save = useMutation({
    meta: { inlineError: true },
    mutationFn: (body: Preferences) => apiFetch<Profile>("/me/preferences", { auth: true, method: "PUT", body }),
    onSuccess: (updated) => {
      queries.setQueryData(["me"], updated);
      reset(updated.preferences);
    },
    onError: (error) => {
      if (error instanceof ApiClientError && error.fieldErrors.length) {
        for (const { field } of error.fieldErrors) {
          if (Object.hasOwn(preferencesSchema.shape, field)) {
            setError(field as keyof Preferences, { message: "Revisa este valor." }, { shouldFocus: true });
          }
        }
      }
    },
  });

  return <>
    <Card className="flex flex-wrap items-start justify-between gap-ui-sm wrap-anywhere">
      <div className="min-w-0">
        <h2 className={sectionTitleClass}>{profile.displayName || "Mi cuenta"}</h2>
        <p className="text-ui-text-muted">{profile.email}</p>
      </div>
      <Badge variant="info">Plan: {profile.entitlement === "DEMO_PREMIUM" ? "Premium de prueba" :
        profile.entitlement === "FREE" ? "Gratis" : profile.entitlement}</Badge>
    </Card>
    <Card>
    <form className="grid gap-ui-md" noValidate onSubmit={handleSubmit((values) => { if (!save.isPending) save.mutate(values); })}>
      <h2 className={sectionTitleClass}>Preferencias</h2>
      <Select label="Idioma preferido" {...register("preferredLanguage")} error={errors.preferredLanguage?.message}>
        <option value="ES">Español</option><option value="EN">Inglés</option>
      </Select>
      <TextField label="Retención de audio (días)" type="number" min={1} max={30}
        error={errors.audioRetentionDays?.message}
        {...register("audioRetentionDays", { valueAsNumber: true })} />
      <Checkbox label="Recibir informe semanal" {...register("weeklyReportOptIn")} error={errors.weeklyReportOptIn?.message} />
      <Button className="justify-self-start" type="submit" loading={save.isPending}>Guardar preferencias</Button>
      {save.isError && !Object.keys(errors).length && <Notice tone="error">No pudimos guardar tus preferencias.</Notice>}
      {save.isSuccess && <Notice tone="success">Preferencias guardadas.</Notice>}
    </form>
    </Card>
  </>;
}
