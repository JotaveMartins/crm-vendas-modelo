import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { toast } from "sonner";
import { crm } from "@/hooks/useCrm";

type Grupo = { dup_key: string; ids: number[]; names: string[]; phones: string[]; emails: string[]; deals: number[] };

/** Pessoas repetidas (mesmo telefone ou e-mail) e junção em uma só. Só admin. */
export function PessoasDuplicadas() {
  const qc = useQueryClient();
  const { data: grupos = [], isLoading } = useQuery({
    queryKey: ["crm", "duplicadas"],
    queryFn: async () => {
      const { data, error } = await crm.rpc("crm_duplicate_people", { _limit: 200 });
      if (error) throw error;
      return (data ?? []) as Grupo[];
    },
  });
  const [escolha, setEscolha] = useState<Record<string, string>>({});
  const [juntando, setJuntando] = useState<string | null>(null);

  const juntar = async (g: Grupo) => {
    // Padrão: fica quem tem mais negócios; no empate, a mais antiga.
    const padrao = g.ids[g.deals.indexOf(Math.max(...g.deals))];
    const keep = Number(escolha[g.dup_key] ?? padrao);
    setJuntando(g.dup_key);
    const { error } = await crm.rpc("crm_merge_people", { _keep: keep, _drop: g.ids.filter((i) => Number(i) !== keep) });
    setJuntando(null);
    if (error) return toast.error(error.message);
    toast.success("Pessoas juntadas");
    qc.invalidateQueries({ queryKey: ["crm"] });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Pessoas repetidas</CardTitle>
        <CardDescription>Mesmo telefone (DDD e 8 últimos dígitos) ou mesmo e-mail. Ao juntar, negócios, atividades e anotações vão para a pessoa escolhida e as outras são arquivadas. Faça isso depois da última importação do Pipedrive, senão a importação pode trazer a repetida de volta.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading && <p className="text-sm text-muted-foreground">Procurando...</p>}
        {!isLoading && !grupos.length && <p className="text-sm text-muted-foreground">Nenhuma pessoa repetida.</p>}
        {grupos.map((g) => {
          const padrao = String(g.ids[g.deals.indexOf(Math.max(...g.deals))]);
          return (
            <div key={g.dup_key} className="rounded-md border p-3">
              <div className="mb-2 text-xs text-muted-foreground">{g.dup_key.startsWith("tel:") ? "Mesmo telefone" : "Mesmo e-mail"}</div>
              <RadioGroup value={escolha[g.dup_key] ?? padrao} onValueChange={(v) => setEscolha({ ...escolha, [g.dup_key]: v })} className="gap-1">
                {g.ids.map((id, i) => (
                  <label key={id} className="flex items-center gap-2 text-sm">
                    <RadioGroupItem value={String(id)} />
                    <span className="font-medium">{g.names[i]}</span>
                    <span className="text-muted-foreground">{[g.phones[i], g.emails[i]].filter(Boolean).join(" · ")}</span>
                    <span className="text-xs text-muted-foreground">{g.deals[i]} negócio(s)</span>
                  </label>
                ))}
              </RadioGroup>
              <Button size="sm" variant="outline" className="mt-2" disabled={juntando === g.dup_key} onClick={() => juntar(g)}>
                {juntando === g.dup_key ? "Juntando..." : "Juntar na pessoa marcada"}
              </Button>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
