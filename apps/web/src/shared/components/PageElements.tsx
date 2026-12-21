import { Button, Card, Spinner } from "@skillcheck/ui";
import type { ReactNode } from "react";

export const sectionTitleClass = "text-ui-xl font-ui-semibold leading-ui-heading";
export const metricGridClass = "grid grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))] gap-ui-md";
export const dialogActionsClass = "flex flex-wrap justify-end gap-ui-sm max-[30rem]:[&>button]:w-full";

export function PageHeader({ title, description, action }: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-ui-md">
      <div className="min-w-0">
        <h1 className="wrap-anywhere text-[clamp(1.85rem,4vw,2.75rem)] font-ui-bold leading-ui-heading tracking-tight">{title}</h1>
        {description && <p className="mt-ui-xs max-w-prose text-ui-text-muted">{description}</p>}
      </div>
      {action}
    </header>
  );
}

export function Notice({ children, tone = "info", live = true }: {
  children: ReactNode;
  tone?: "info" | "error" | "success" | "warning";
  live?: boolean;
}) {
  const color = {
    info: "border-ui-divider text-ui-text",
    error: "border-ui-danger-text text-ui-danger-text",
    success: "border-ui-success-text text-ui-success-text",
    warning: "border-ui-accent-text text-ui-accent-text",
  }[tone];

  return <div role={live ? tone === "error" ? "alert" : "status" : undefined}
    className={`grid min-w-0 gap-ui-xs rounded-ui-md border bg-ui-surface p-ui-md wrap-anywhere ${color}`}>
    {children}
  </div>;
}

export function LoadingState({ children }: { children: string }) {
  return <Card role="status" className="flex items-center gap-ui-sm text-ui-text-muted">
    <span aria-hidden="true"><Spinner /></span>
    <span>{children}</span>
  </Card>;
}

export function EmptyState({ title, children, action }: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return <Card className="grid justify-items-center gap-ui-sm py-ui-xl text-center">
    <h2 className={sectionTitleClass}>{title}</h2>
    {children && <p className="max-w-prose text-ui-text-muted">{children}</p>}
    {action}
  </Card>;
}

export function RetryState({ message, retry }: { message: string; retry: () => void }) {
  return <Notice tone="error">
    <p>{message}</p>
    <Button variant="secondary" className="justify-self-start" onClick={retry}>Reintentar</Button>
  </Notice>;
}

export function MetricCard({ label, children }: { label: string; children: ReactNode }) {
  return <Card className="grid content-start gap-ui-xs wrap-anywhere">
    <dt className="text-ui-sm font-ui-semibold text-ui-text-muted">{label}</dt>
    <dd className="text-ui-xl font-ui-bold leading-ui-heading tabular-nums">{children}</dd>
  </Card>;
}

export function Pagination({ page, totalPages, busy, onChange }: {
  page: number;
  totalPages?: number;
  busy: boolean;
  onChange: (page: number) => void;
}) {
  return <nav aria-label="Paginación" className="flex flex-wrap items-center justify-center gap-ui-sm sm:justify-end">
    <Button size="sm" variant="secondary" disabled={page === 0 || busy} onClick={() => onChange(page - 1)}>Anterior</Button>
    <span className="text-center text-ui-sm text-ui-text-muted tabular-nums">
      Página {page + 1}{totalPages && totalPages > page ? ` de ${totalPages}` : ""}
    </span>
    <Button size="sm" variant="secondary" disabled={totalPages === undefined || busy || page + 1 >= totalPages}
      onClick={() => onChange(page + 1)}>Siguiente</Button>
  </nav>;
}
