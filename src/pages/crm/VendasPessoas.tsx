import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/contexts/AuthContext";
import { PessoasDuplicadas } from "@/components/crm/PessoasDuplicadas";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { MessageCircle } from "lucide-react";
import { BuscaInput } from "@/components/shared/BuscaInput";
import { crm, useCrmPeople } from "@/hooks/useCrm";
import { formatDateBR, whatsappLink } from "@/lib/crm";

export default function VendasPessoas() {
  const [params] = useSearchParams();
  const [busca, setBusca] = useState(params.get("busca") ?? "");
  const { isAdmin } = useAuth();
  const { data: pessoas = [], isLoading } = useCrmPeople(busca);
  const ids = pessoas.map((p) => p.id);
  const { data: negocios = [] } = useQuery({
    queryKey: ["crm", "people-deals", ids],
    enabled: ids.length > 0,
    queryFn: async () => (await crm.from("crm_deals").select("id, title, status, person_id").in("person_id", ids).is("deleted_at", null)).data ?? [],
  });
  return (
    <DashboardLayout title="Vendas">
      <div className="max-w-5xl space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h1 className="text-3xl font-bold tracking-tight">Pessoas</h1>
          <BuscaInput value={busca} onChange={setBusca} placeholder="Nome, telefone ou e-mail" className="w-72" />
        </div>
        <Tabs defaultValue="lista">
        {isAdmin && <TabsList><TabsTrigger value="lista">Lista</TabsTrigger><TabsTrigger value="duplicados">Duplicados</TabsTrigger></TabsList>}
        <TabsContent value="duplicados"><PessoasDuplicadas /></TabsContent>
        <TabsContent value="lista" className="space-y-2">
        <Card><CardContent className="p-0">
          <Table>
            <TableHeader><TableRow><TableHead>Nome</TableHead><TableHead>Telefone</TableHead><TableHead>E-mail</TableHead><TableHead>Negócios</TableHead><TableHead>Desde</TableHead></TableRow></TableHeader>
            <TableBody>
              {pessoas.map((p) => {
                const ds = (negocios as { id: number; title: string; status: string; person_id: number }[]).filter((d) => d.person_id === p.id);
                const wa = whatsappLink(p.phone);
                return (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium"><Link to={`/vendas/pessoa/${p.id}`} className="hover:text-primary hover:underline">{p.name}</Link></TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1">{p.phone}{wa && <Button size="icon" variant="ghost" className="h-6 w-6 text-emerald-600" asChild><a href={wa} target="_blank" rel="noreferrer"><MessageCircle className="h-3.5 w-3.5" /></a></Button>}</span>
                    </TableCell>
                    <TableCell>{p.email}</TableCell>
                    <TableCell className="space-x-2">{ds.map((d) => <Link key={d.id} to={`/vendas/negocio/${d.id}`} className="text-primary hover:underline">{d.title}{d.status !== "open" ? ` (${d.status === "won" ? "ganho" : "perdido"})` : ""}</Link>)}</TableCell>
                    <TableCell className="text-muted-foreground">{formatDateBR(p.created_at)}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          {!isLoading && !pessoas.length && <p className="p-4 text-muted-foreground">Ninguém encontrado.</p>}
        </CardContent></Card>
        <p className="text-xs text-muted-foreground">Mostra as 200 mais recentes. Use a busca para achar as demais.</p>
        </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
