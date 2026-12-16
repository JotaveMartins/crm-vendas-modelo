import { Component, ReactNode } from "react";
import { Button } from "@/components/ui/button";

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: unknown) {
    console.error("[ErrorBoundary] render error:", error, info);
  }

  handleReload = () => {
    this.setState({ error: null });
    window.location.reload();
  };

  handleHome = () => {
    this.setState({ error: null });
    window.location.href = "/";
  };

  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-background p-6">
          <div className="max-w-md w-full space-y-4 rounded-xl border border-border bg-card p-6 text-center">
            <h2 className="text-lg font-semibold text-foreground">Algo deu errado neste painel</h2>
            <p className="text-sm text-muted-foreground">
              Ocorreu um erro ao carregar a tela. Tente recarregar ou voltar para o início.
            </p>
            <pre className="text-[11px] text-left text-muted-foreground bg-muted/40 rounded-md p-2 overflow-auto max-h-32">
              {this.state.error.message}
            </pre>
            <div className="flex gap-2 justify-center">
              <Button variant="outline" onClick={this.handleHome}>Início</Button>
              <Button onClick={this.handleReload}>Recarregar</Button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
