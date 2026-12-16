import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import logo from "@/assets/logo.png";
import { MARCA } from "@/config/marca";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [esqueci, setEsqueci] = useState(false);
  const [linkEnviado, setLinkEnviado] = useState(false);
  const { signIn } = useAuth();
  const navigate = useNavigate();
  // Projeto novo, sem nenhum administrador: a tela vira "criar primeiro administrador".
  const [primeiroAcesso, setPrimeiroAcesso] = useState(false);
  const [nome, setNome] = useState("");
  useEffect(() => {
    supabase.rpc("precisa_primeiro_admin" as never).then(({ data }) => setPrimeiroAcesso(data === true));
  }, []);

  const criarAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    const { data, error } = await supabase.functions.invoke("setup-first-admin", { body: { nome, email, senha: password } });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const detalhe = error ? await (error as any).context?.json?.().catch(() => null) : null;
    const msg = (data as { error?: string } | null)?.error ?? detalhe?.error ?? (error ? "Não foi possível criar o administrador" : null);
    if (msg) {
      setIsLoading(false);
      toast.error(msg);
      return;
    }
    const r = await signIn(email, password);
    setIsLoading(false);
    if (r.error) toast.error("Administrador criado. Entre com e-mail e senha.");
    else navigate("/vendas/configuracoes", { replace: true });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    const { error } = await signIn(email, password);

    if (error) {
      toast.error("Erro ao fazer login", { description: error });
    } else {
      navigate("/vendas", { replace: true });
    }
    setIsLoading(false);
  };

  const handleEsqueci = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/trocar-senha`,
    });
    setIsLoading(false);
    // Muitos pedidos seguidos são bloqueados pelo servidor; o resto mostra a mesma
    // mensagem, para não revelar quais e-mails têm conta.
    if (error && /rate|seconds|too many/i.test(error.message)) {
      toast.error("Aguarde um pouco antes de pedir outro link");
      return;
    }
    setLinkEnviado(true);
  };

  const trocarModo = (valor: boolean) => {
    setEsqueci(valor);
    setLinkEnviado(false);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
          <img src={logo} alt={MARCA.nome} className="mx-auto mb-2 h-12 w-12 rounded-lg object-cover" />
          <CardTitle className="text-xl">{MARCA.nome}</CardTitle>
          <p className="text-sm text-muted-foreground">
            {primeiroAcesso ? "Primeiro acesso: crie o administrador do CRM" : esqueci ? "Informe seu e-mail para receber o link de redefinição" : "Faça login para acessar o CRM"}
          </p>
        </CardHeader>
        <CardContent>
          {primeiroAcesso ? (
            <form onSubmit={criarAdmin} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="nome-admin">Nome</Label>
                <Input id="nome-admin" value={nome} onChange={(e) => setNome(e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email-admin">E-mail</Label>
                <Input id="email-admin" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="seu@email.com" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="senha-admin">Senha</Label>
                <Input id="senha-admin" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
                <p className="text-xs text-muted-foreground">Pelo menos 8 caracteres, com letras e números.</p>
              </div>
              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading ? "Criando..." : "Criar administrador"}
              </Button>
            </form>
          ) : esqueci ? (
            linkEnviado ? (
              <div className="space-y-4 text-center">
                <p className="text-sm text-muted-foreground">
                  Se houver uma conta com o e-mail <strong className="text-foreground">{email}</strong>, você vai receber um link para criar uma nova senha. Confira também a caixa de spam.
                </p>
                <Button variant="outline" className="w-full" onClick={() => trocarModo(false)}>
                  Voltar para o login
                </Button>
              </div>
            ) : (
              <form onSubmit={handleEsqueci} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email-recuperacao">E-mail</Label>
                  <Input
                    id="email-recuperacao"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="seu@email.com"
                    required
                  />
                </div>
                <Button type="submit" className="w-full" disabled={isLoading}>
                  {isLoading ? "Enviando..." : "Enviar link"}
                </Button>
                <button type="button" onClick={() => trocarModo(false)} className="block w-full text-center text-sm text-muted-foreground hover:text-foreground">
                  Voltar para o login
                </button>
              </form>
            )
          ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">E-mail</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Senha</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
            </div>
            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading ? "Entrando..." : "Entrar"}
            </Button>
            <button type="button" onClick={() => trocarModo(true)} className="block w-full text-center text-sm text-muted-foreground hover:text-foreground">
              Esqueci minha senha
            </button>
          </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
