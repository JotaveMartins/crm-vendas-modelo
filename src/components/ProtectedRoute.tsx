import { Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { ErrorBoundary } from "@/components/ErrorBoundary";

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredDashboard?: string;
}

function Spinner() {
  return (
    <div className="flex h-screen items-center justify-center bg-background">
      <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
    </div>
  );
}

export function ProtectedRoute({ children, requiredDashboard }: ProtectedRouteProps) {
  const { user, loading, isAdmin, permissions, permissionsLoaded, mustChangePassword } = useAuth();

  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" replace />;
  if (mustChangePassword) return <Navigate to="/trocar-senha" replace />;

  // Wait for permissions to finish loading before deciding on access
  if (!permissionsLoaded) return <Spinner />;

  if (requiredDashboard && !isAdmin && !permissions.includes(requiredDashboard)) {
    return (
      <div className="flex h-screen items-center justify-center bg-background p-6">
        <div className="max-w-md text-center space-y-3">
          <h2 className="text-lg font-semibold text-foreground">Sem permissão de acesso</h2>
          <p className="text-sm text-muted-foreground">
            Sua conta ainda não tem acesso ao CRM. Solicite ao administrador a liberação no menu Usuários.
          </p>
        </div>
      </div>
    );
  }

  return <ErrorBoundary>{children}</ErrorBoundary>;
}
