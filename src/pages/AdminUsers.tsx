import { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Copy, KeyRound, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Navigate } from "react-router-dom";
import { invokeFn } from "@/hooks/useCrmIntegracoes";

/** Traduz as mensagens mais comuns do cadastro de usuário. */
function motivoErro(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes("already") && m.includes("registered")) return "Já existe um usuário com esse e-mail.";
  if (m.includes("pwned") || m.includes("leaked") || m.includes("known to be weak") || m.includes("weak")) return "Senha fraca ou já vazada na internet. Use outra senha, com letras, números e pelo menos 8 caracteres.";
  if (m.includes("password") && m.includes("at least")) return "A senha é curta demais. Use pelo menos 8 caracteres.";
  if (m.includes("email") && m.includes("invalid")) return "E-mail inválido.";
  return msg;
}

interface UserWithPermissions {
  id: string;
  email: string;
  full_name: string;
  role: string;
  permissions: string[];
  equipe_projetos: boolean;
}

// Acessos por seção do menu. As chaves antigas continuam valendo para não perder o que já foi liberado.
const DASHBOARDS = [
  { key: "vendas", label: "Funil e atividades", secao: "Vendas" },
];
const SECOES = ["Dashboards", "CRM", "Projetos", "Consultorias"];

export default function AdminUsers() {
  const { isAdmin, user: eu } = useAuth();
  const [users, setUsers] = useState<UserWithPermissions[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);

  // New user form
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newName, setNewName] = useState("");
  const [newPerms, setNewPerms] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const [newAdmin, setNewAdmin] = useState(false);

  // Nova senha: confirmação e exibição única da senha provisória (nunca salva em lugar nenhum).
  const [resetAlvo, setResetAlvo] = useState<UserWithPermissions | null>(null);
  const [gerando, setGerando] = useState(false);
  const [senhaGerada, setSenhaGerada] = useState<{ nome: string; email: string; senha: string } | null>(null);

  const fetchUsers = async () => {
    setLoading(true);
    const { data: profiles } = await supabase.from("profiles").select("*");
    const { data: roles } = await supabase.from("user_roles").select("*");
    const { data: perms } = await supabase.from("dashboard_permissions").select("*");

    const userList: UserWithPermissions[] = (profiles ?? []).map((p) => {
      const userRole = roles?.find((r) => r.user_id === p.id)?.role ?? "user";
      const userPerms = perms?.filter((perm) => perm.user_id === p.id).map((perm) => perm.dashboard_key) ?? [];
      return {
        id: p.id,
        email: p.email ?? "",
        full_name: p.full_name ?? "",
        role: userRole,
        permissions: userRole === "admin" ? DASHBOARDS.map((d) => d.key) : userPerms,
        equipe_projetos: (p as { equipe_projetos?: boolean }).equipe_projetos === true,
      };
    });

    setUsers(userList);
    setLoading(false);
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  if (!isAdmin) {
    return <Navigate to="/vendas" replace />;
  }

  const handleCreateUser = async () => {
    if (!newEmail || !newPassword) {
      toast.error("Preencha e-mail e senha");
      return;
    }
    setCreating(true);

    let data: { user_id?: string } | null = null;
    let erro: string | null = null;
    try {
      data = await invokeFn<{ user_id?: string }>("admin-create-user", {
        email: newEmail.trim(),
        password: newPassword,
        full_name: newName || newEmail,
        permissions: newPerms,
      });
    } catch (e) {
      erro = motivoErro(e instanceof Error ? e.message : String(e));
    }

    if (erro) {
      toast.error("Erro ao criar usuário", { description: erro });
    } else {
      if (newAdmin && data?.user_id) await definirAdmin(data.user_id, true, false);
      toast.success(newAdmin ? "Administrador criado com sucesso" : "Usuário criado com sucesso");
      setDialogOpen(false);
      setNewEmail("");
      setNewPassword("");
      setNewName("");
      setNewPerms([]);
      setNewAdmin(false);
      fetchUsers();
    }
    setCreating(false);
  };

  // Admin vê e configura tudo. A pessoa logada não muda o próprio tipo, então sempre sobra pelo menos um admin.
  const definirAdmin = async (userId: string, admin: boolean, recarregar = true) => {
    const { error } = admin
      ? await supabase.from("user_roles").delete().eq("user_id", userId).eq("role", "user")
          .then(() => supabase.from("user_roles").upsert({ user_id: userId, role: "admin" }, { onConflict: "user_id,role" }))
      : await supabase.from("user_roles").delete().eq("user_id", userId).eq("role", "admin")
          .then(() => supabase.from("user_roles").upsert({ user_id: userId, role: "user" }, { onConflict: "user_id,role" }));
    if (error) toast.error("Não foi possível mudar o tipo: " + error.message);
    else if (recarregar) toast.success(admin ? "Agora é administrador" : "Agora é usuário comum");
    if (recarregar) fetchUsers();
  };

  const handleTogglePermission = async (userId: string, dashboardKey: string, currentlyHas: boolean) => {
    if (currentlyHas) {
      await supabase
        .from("dashboard_permissions")
        .delete()
        .eq("user_id", userId)
        .eq("dashboard_key", dashboardKey);
    } else {
      await supabase
        .from("dashboard_permissions")
        .insert({ user_id: userId, dashboard_key: dashboardKey });
    }
    fetchUsers();
  };

  const handleToggleEquipe = async (userId: string, on: boolean) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase as any).rpc("set_equipe_projetos", { _user_id: userId, _on: on });
    if (error) toast.error("Não foi possível salvar: " + error.message);
    fetchUsers();
  };

  const handleGerarSenha = async () => {
    if (!resetAlvo) return;
    setGerando(true);
    const { data, error } = await supabase.functions.invoke("admin-reset-password", {
      body: { user_id: resetAlvo.id },
    });
    setGerando(false);
    if (error || data?.error || !data?.password) {
      toast.error("Não foi possível gerar a senha", { description: data?.error || error?.message });
      return;
    }
    setSenhaGerada({ nome: resetAlvo.full_name || resetAlvo.email, email: resetAlvo.email, senha: data.password });
    setResetAlvo(null);
  };

  const copiarSenha = async () => {
    if (!senhaGerada) return;
    try {
      await navigator.clipboard.writeText(senhaGerada.senha);
      toast.success("Senha copiada");
    } catch {
      toast.error("Não foi possível copiar. Selecione e copie manualmente.");
    }
  };

  const handleDeleteUser = async (userId: string) => {
    const { error } = await supabase.functions.invoke("admin-delete-user", {
      body: { user_id: userId },
    });
    if (error) {
      toast.error("Erro ao remover usuário");
    } else {
      toast.success("Usuário removido");
      fetchUsers();
    }
  };

  return (
    <DashboardLayout title="Gerenciar Usuários">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg">Usuários</CardTitle>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="mr-1 h-4 w-4" /> Novo Usuário
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Criar Novo Usuário</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-2">
                <div className="space-y-2">
                  <Label>Nome</Label>
                  <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Nome do colaborador" />
                </div>
                <div className="space-y-2">
                  <Label>E-mail</Label>
                  <Input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="email@exemplo.com" required />
                </div>
                <div className="space-y-2">
                  <Label>Senha</Label>
                  <Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Mínimo 8 caracteres, com letras e números" required />
                </div>
                <div className="space-y-2">
                  <Label>Seções com acesso</Label>
                  <div className="flex flex-col gap-2">
                    {DASHBOARDS.map((d) => (
                      <label key={d.key} className="flex items-center gap-2 cursor-pointer">
                        <Checkbox
                          checked={newPerms.includes(d.key)}
                          onCheckedChange={(checked) => {
                            setNewPerms((prev) =>
                              checked ? [...prev, d.key] : prev.filter((p) => p !== d.key)
                            );
                          }}
                        />
                        <span className="text-sm">{d.secao}: {d.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
                <label className="flex items-start gap-2 cursor-pointer rounded-md border p-3">
                  <Checkbox checked={newAdmin} onCheckedChange={(v) => setNewAdmin(v === true)} className="mt-0.5" />
                  <span className="text-sm">
                    <span className="font-medium">Administrador</span>
                    <span className="block text-muted-foreground">Vê e configura tudo, inclusive usuários, integrações e automações.</span>
                  </span>
                </label>
                <Button onClick={handleCreateUser} disabled={creating} className="w-full">
                  {creating ? "Criando..." : "Criar Usuário"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Carregando...</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead colSpan={3}></TableHead>
                  {SECOES.map((sec) => (
                    <TableHead key={sec} colSpan={DASHBOARDS.filter((d) => d.secao === sec).length} className="border-l text-center text-xs uppercase tracking-wider">{sec}</TableHead>
                  ))}
                  <TableHead className="border-l"></TableHead>
                  <TableHead></TableHead>
                </TableRow>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>E-mail</TableHead>
                  <TableHead>Tipo</TableHead>
                  {DASHBOARDS.map((d) => (
                    <TableHead key={d.key}>{d.label}</TableHead>
                  ))}
                  <TableHead className="border-l" title="Aparece nos seletores de responsável e gestor dos projetos">Equipe de projetos</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell className="font-medium">{u.full_name}</TableCell>
                    <TableCell>{u.email}</TableCell>
                    <TableCell>
                      {u.id === eu?.id ? (
                        <Badge variant={u.role === "admin" ? "default" : "secondary"}>
                          {u.role === "admin" ? "Admin" : "Usuário"}
                        </Badge>
                      ) : (
                        <Select value={u.role === "admin" ? "admin" : "user"} onValueChange={(v) => definirAdmin(u.id, v === "admin")}>
                          <SelectTrigger className="h-8 w-[110px]"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="user">Usuário</SelectItem>
                            <SelectItem value="admin">Admin</SelectItem>
                          </SelectContent>
                        </Select>
                      )}
                    </TableCell>
                    {DASHBOARDS.map((d) => (
                      <TableCell key={d.key}>
                        <Checkbox
                          checked={u.permissions.includes(d.key)}
                          disabled={u.role === "admin"}
                          onCheckedChange={(checked) => handleTogglePermission(u.id, d.key, !checked)}
                        />
                      </TableCell>
                    ))}
                    <TableCell className="border-l">
                      <Checkbox checked={u.equipe_projetos} onCheckedChange={(v) => handleToggleEquipe(u.id, v === true)} />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        {u.id !== eu?.id && (
                          <Button variant="ghost" size="icon" title="Gerar nova senha" onClick={() => setResetAlvo(u)}>
                            <KeyRound className="h-4 w-4" />
                          </Button>
                        )}
                        {u.role !== "admin" && (
                          <Button variant="ghost" size="icon" title="Remover usuário" onClick={() => handleDeleteUser(u.id)}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <AlertDialog open={!!resetAlvo} onOpenChange={(open) => { if (!open && !gerando) setResetAlvo(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Gerar nova senha?</AlertDialogTitle>
            <AlertDialogDescription>
              A senha atual de <strong>{resetAlvo?.full_name || resetAlvo?.email}</strong> deixa de funcionar. Você vai receber uma senha provisória para enviar à pessoa, e ela precisa criar uma senha própria no próximo acesso.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={gerando}>Cancelar</AlertDialogCancel>
            <AlertDialogAction disabled={gerando} onClick={(e) => { e.preventDefault(); handleGerarSenha(); }}>
              {gerando ? "Gerando..." : "Gerar nova senha"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={!!senhaGerada} onOpenChange={(open) => { if (!open) setSenhaGerada(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Senha provisória de {senhaGerada?.nome}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <p className="text-sm text-muted-foreground">
              Copie e envie para a pessoa. Esta senha aparece só agora e não fica guardada. No próximo acesso, a pessoa entra com o e-mail <strong className="text-foreground">{senhaGerada?.email}</strong> e esta senha, e o sistema pede para criar uma nova.
            </p>
            <div className="flex items-center gap-2">
              <Input readOnly value={senhaGerada?.senha ?? ""} className="font-mono text-base" onFocus={(e) => e.currentTarget.select()} />
              <Button variant="outline" onClick={copiarSenha}>
                <Copy className="mr-1 h-4 w-4" /> Copiar
              </Button>
            </div>
            <Button className="w-full" onClick={() => setSenhaGerada(null)}>Pronto</Button>
          </div>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
