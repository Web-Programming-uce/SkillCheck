
import { Component } from "react";
import type { ReactNode } from "react";
import { Button, Card } from "@skillcheck/ui";
import { PageHeader } from "./PageElements";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export function ErrorFallback({
  onRetry,
}: {
  onRetry: () => void;
}) {
  return (
    <section className="mx-auto my-ui-xl max-w-lg px-ui-md">
      <Card role="alert" className="grid gap-ui-lg">
        <PageHeader title="Algo salió mal" description="Ocurrió un error inesperado. Inténtalo nuevamente." />
        <Button className="justify-self-start" onClick={onRetry}>Reintentar</Button>
      </Card>
    </section>
  );
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
  };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return {
      hasError: true,
    };
  }

  private retry = () => {
    this.setState({
      hasError: false,
    });
  };

  render() {
    if (this.state.hasError) {
      return <ErrorFallback onRetry={this.retry} />;
    }

    return this.props.children;
  }
}
