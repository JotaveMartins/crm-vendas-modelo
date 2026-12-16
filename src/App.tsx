import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { RouteOriginTracker } from "@/components/RouteOriginTracker";
import AdminUsers from "./pages/AdminUsers";
import VendasFunil from "./pages/crm/VendasFunil";
import VendasNegocio from "./pages/crm/VendasNegocio";
import VendasAtividades from "./pages/crm/VendasAtividades";
import VendasPessoas from "./pages/crm/VendasPessoas";
import VendasPessoa from "./pages/crm/VendasPessoa";
import VendasAutomacoes from "./pages/crm/VendasAutomacoes";
import VendasConfig from "./pages/crm/VendasConfig";
import VendasVirada from "./pages/crm/VendasVirada";
import VendasRelatorio from "./pages/crm/VendasRelatorio";
import Login from "./pages/Login";
import TrocarSenha from "./pages/TrocarSenha";
import Agendar from "./pages/Agendar";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      staleTime: 5 * 60 * 1000,
    },
  },
});

const vendas = (el: JSX.Element) => <ProtectedRoute requiredDashboard="vendas">{el}</ProtectedRoute>;

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <RouteOriginTracker />
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/trocar-senha" element={<TrocarSenha />} />
            {/* Público: agendador de reuniões. */}
            <Route path="/agendar/:slug" element={<Agendar />} />
            <Route path="/" element={<Navigate to="/vendas" replace />} />
            <Route path="/vendas" element={vendas(<VendasFunil />)} />
            <Route path="/vendas/negocio/:id" element={vendas(<VendasNegocio />)} />
            <Route path="/vendas/atividades" element={vendas(<VendasAtividades />)} />
            <Route path="/vendas/pessoa/:id" element={vendas(<VendasPessoa />)} />
            <Route path="/vendas/pessoas" element={vendas(<VendasPessoas />)} />
            <Route path="/vendas/automacoes" element={vendas(<VendasAutomacoes />)} />
            <Route path="/vendas/configuracoes" element={vendas(<VendasConfig />)} />
            <Route path="/vendas/relatorio" element={vendas(<VendasRelatorio />)} />
            <Route path="/vendas/virada" element={vendas(<VendasVirada />)} />
            <Route path="/admin/users" element={<ProtectedRoute><AdminUsers /></ProtectedRoute>} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
