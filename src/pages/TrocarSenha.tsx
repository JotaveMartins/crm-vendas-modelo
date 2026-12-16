import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import logo from "@/assets/logo.png";
import { MARCA } from "@/config/marca";
import { SENHA_MINIMA, validarNovaSenha } from "../../supabase/functions/_shared/password";

// Usada no primeiro acesso com senha provisória e no link de "Esqueci minha senha".
export default function TrocarSenha() {
  const { user, loading, mustChangePassword, passwordChanged, signOut } = useAuth();
  const navigate = useNavigate();
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [salvando, setSalvando] = useState(false);

  // O link do e-mail traz a sessão na URL; o carregamento só termina depois de lê-la.
  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <Card className="w-full max-w-sm">
          <CardHeader className="text-center">
            <CardTitle className="text-xl">Link inválido ou expirado</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-center">
            <p className="text-sm text-muted-foreground">Peça um novo link em "Esqueci minha senha" na tela de login.</p>
            <Button className="w-full" onClick={() => navigate("/login", { replace: true })}>Ir para o login</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const problema = validarNovaSenha(senha);
    if (problema) {
      toast.error(problema);
      return;
    }
    if (senha !== confirmacao) {
      toast.error("As senhas não conferem");
      return;
    }
    setSalvando(true);
    const { data, error } = await supabase.functions.invoke("complete-password-change", {
      body: { password: senha },
    });
    if (error || data?.error) {
      setSalvando(false);
      toast.error("Não foi possível trocar a senha", { description: data?.error || error?.message });
      return;
    }
    await passwordChanged();
    toast.success("Senha alterada");
    navigate("/", { replace: true });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
          <img src={logo} alt={MARCA.nome} className="mx-auto mb-2 h-12 w-12 rounded-lg object-cover" />
          <CardTitle className="text-xl">Crie sua nova senha</CardTitle>
          <p className="text-sm text-muted-foreground">
            {mustChangePassword
              ? "Para continuar, defina uma senha só sua."
              : "Defina uma nova senha para a sua conta."}
          </p>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="nova-senha">Nova senha</Label>
              <Input
                id="nova-senha"
                type="password"
                autoComplete="new-password"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                placeholder={`Mínimo ${SENHA_MINIMA} caracteres, com letras e números`}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirmar-senha">Confirmar nova senha</Label>
              <Input
                id="confirmar-senha"
                type="password"
                autoComplete="new-password"
                value={confirmacao}
                onChange={(e) => setConfirmacao(e.target.value)}
                required
              />
            </div>
            <Button type="submit" className="w-full" disabled={salvando}>
              {salvando ? "Salvando..." : "Salvar nova senha"}
            </Button>
            <button
              type="button"
              onClick={async () => { await signOut(); navigate("/login", { replace: true }); }}
              className="block w-full text-center text-sm text-muted-foreground hover:text-foreground"
            >
              Sair
            </button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
