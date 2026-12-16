import { describe, expect, it } from "vitest";
import { chavesDosCampos, codigosDasEtapas, planejarEstrutura, resumoDoPlano, tipoDoCampo } from "../../supabase/functions/_shared/crm-estrutura";

const H = (n: number) => n.toString(16).padStart(40, "a");

describe("configurador: estrutura do Pipedrive", () => {
  it("códigos das etapas pelas iniciais, sem repetir", () => {
    expect(codigosDasEtapas(["Entrada", "Cadência", "Reunião Agendada", "Reunião Realizada", "Proposta Apresentada", "Contrato Enviado"]))
      .toEqual(["E", "C", "RA", "RR", "PA", "CE"]);
    expect(codigosDasEtapas(["Novo lead", "Novo Lead", "Negociação de contrato", ""])).toEqual(["NL", "NL2", "NC", "ET"]);
  });

  it("chaves dos campos em snake_case, únicas e sem colidir com colunas do negócio", () => {
    expect(chavesDosCampos(["Data da reunião", "Data da Reunião", "Valor", "123 teste", "Entrou em E"], ["valor_x"]))
      .toEqual(["data_reuniao", "data_reuniao_2", "valor", "c_123_teste", "entrou"]);
    expect(chavesDosCampos(["Status", "Title"])).toEqual(["status_2", "title_2"]);
  });

  it("tipos do Pipedrive", () => {
    expect(tipoDoCampo("enum")).toBe("select");
    expect(tipoDoCampo("set")).toBe("multiselect");
    expect(tipoDoCampo("monetary")).toBe("money");
    expect(tipoDoCampo("visible_to")).toBeNull();
  });

  it("monta o plano completo e reaproveita chaves já criadas", () => {
    const plano = planejarEstrutura({
      pipelines: [{ id: 7, name: "Outbound", order_nr: 2 }, { id: 3, name: "Inbound", order_nr: 1 }],
      stages: [
        { id: 30, pipeline_id: 3, name: "Reunião Agendada", order_nr: 2, deal_probability: 50, rotten_flag: true, rotten_days: 5 },
        { id: 29, pipeline_id: 3, name: "Entrada", order_nr: 1 },
        { id: 70, pipeline_id: 7, name: "Prospecção", order_nr: 1 },
        { id: 99, pipeline_id: 42, name: "Funil apagado", order_nr: 1 },
      ],
      dealFields: [
        { key: "title", name: "Título", field_type: "varchar" },
        { key: "label", name: "Etiqueta", field_type: "set", options: [{ id: 1, label: "Quente", color: "red" }, { id: 2, label: "Frio", color: "azul" }] },
        { key: "lost_reason", name: "Motivo", field_type: "varchar_options", options: [{ id: 1, label: "Sem verba" }] },
        { key: H(1), name: "Segmento", field_type: "enum", options: [{ id: 5, label: "Varejo" }, { id: 6, label: "Serviços" }] },
        { key: H(2), name: "Responsável técnico", field_type: "user" },
        { key: H(3), name: "Data da reunião", field_type: "date" },
        { key: H(4), name: "Visibilidade", field_type: "visible_to" },
      ],
      users: [{ id: 1, name: "José", active_flag: true }, { id: 2, name: "Ex", active_flag: false }],
    }, [{ key: "data_reuniao", pipedrive_key: H(3) }]);

    expect(plano.pipelines.map((p) => p.name)).toEqual(["Inbound", "Outbound"]);
    expect(plano.stages.map((s) => [s.name, s.code, s.pipeline_pipedrive_id])).toEqual([
      ["Entrada", "E", 3], ["Reunião Agendada", "RA", 3], ["Prospecção", "P", 7],
    ]);
    expect(plano.stages[1]).toMatchObject({ probability: 50, rotten_days: 5 });
    expect(plano.fields.map((f) => [f.key, f.type])).toEqual([["segmento", "select"], ["responsavel_tecnico", "select"], ["data_reuniao", "date"]]);
    expect(plano.fields[0].options).toEqual(["Varejo", "Serviços"]);
    expect(plano.fields[1].options).toEqual(["José"]);
    expect(plano.labels).toEqual([
      { name: "Quente", color: "red", position: 1, pipedrive_id: 1 },
      { name: "Frio", color: "gray", position: 2, pipedrive_id: 2 },
    ]);
    expect(plano.lost_reasons).toEqual(["Sem verba"]);
    expect(plano.ignorados).toEqual([{ campo: "Visibilidade", motivo: "tipo visible_to não existe no CRM" }]);
    const resumo = resumoDoPlano(plano);
    expect(resumo[1]).toBe("  Inbound: Entrada (E) > Reunião Agendada (RA)");
    expect(resumo.at(-1)).toBe("Fica de fora: Visibilidade (tipo visible_to não existe no CRM)");
  });

  it("leva a organização do negócio para o campo Empresa, sem repetir na segunda rodada", () => {
    const base = { pipelines: [], stages: [], dealFields: [{ key: "org_id", name: "Organização", field_type: "org" }, { key: H(1), name: "CNPJ", field_type: "varchar" }] };
    const p1 = planejarEstrutura(base);
    expect(p1.fields.map((f) => [f.key, f.label, f.pipedrive_key])).toEqual([["empresa", "Empresa", "org_id"], ["cnpj", "CNPJ", H(1)]]);
    const p2 = planejarEstrutura(base, [{ key: "empresa", pipedrive_key: "org_id" }, { key: "cnpj", pipedrive_key: H(1) }]);
    expect(p2.fields.map((f) => f.key)).toEqual(["empresa", "cnpj"]);
    expect(planejarEstrutura({ ...base, dealFields: base.dealFields.slice(1) }).fields.map((f) => f.key)).toEqual(["cnpj"]);
  });
});
