import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ORIENTACOES_IA } from "@/lib/config-ia";
import { REGRAS_ADM_PROMPT } from "@/lib/dependencias-adm";
import { REGRAS_BENEFICIOS_PROMPT } from "@/lib/dependencias-beneficios";
import { REGRAS_PAINEL_PROMPT } from "@/lib/dependencias-painel";
import { REGRAS_PONTO_PROMPT } from "@/lib/regras-ponto";
import { REGRAS_AGENDAS_GERAIS_PROMPT } from "@/lib/regras-agendas";

const Entrada = z.object({
  dataInicio: z.string(),
  dataFim: z.string(),
  colaboradores: z.number(),
  pontuacaoAdm: z.number().optional(),
  pontuacaoBeneficios: z.number().optional(),
  observacoesCliente: z.string().max(3000).optional(),
  atividades: z
    .array(
      z.object({
        indice: z.number(),
        modulo: z.string(),
        atividade: z.string().max(500),
        responsavel: z.string().max(200),
        esforco: z.number(),
        observacoes: z.string().max(2000),
      }),
    )
    .max(600),
});

export type PlanoAtividade = {
  indice: number;
  tipo: "cliente" | "interno";
  horasPorDia: number;
  horario: string;
  intervaloDias: number;
  orientacao: string;
};

const schema = {
  type: "object",
  additionalProperties: false,
  required: ["raciocinio", "atividades"],
  properties: {
    raciocinio: {
      type: "object",
      additionalProperties: false,
      required: ["passo1_dependencias", "passo2_classificacao", "passo3_distribuicao", "passo4_consolidacao"],
      properties: {
        passo1_dependencias: { type: "string" },
        passo2_classificacao: { type: "string" },
        passo3_distribuicao: { type: "string" },
        passo4_consolidacao: { type: "string" },
      },
    },
    atividades: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["indice", "tipo", "horasPorDia", "horario", "intervaloDias", "orientacao"],
        properties: {
          indice: { type: "integer" },
          tipo: { type: "string", enum: ["cliente", "interno"] },
          horasPorDia: { type: "number" },
          horario: { type: "string" },
          intervaloDias: { type: "integer" },
          orientacao: { type: "string" },
        },
      },
    },
  },
};

const INSTRUCOES = `Você é um gerente de projetos sênior de implantação de soluções HCM da Senior Sistemas.
Receberá as atividades (folhas) de um cronograma, com esforço em horas, e o período do projeto.
Para CADA atividade, devolva:
- tipo: "cliente" se exige agenda com o cliente (reuniões, levantamentos, treinamentos, validações, homologações, acompanhamentos, kickoff); senão "interno" (parametrização, configuração, cargas feitas pelo consultor).
- horasPorDia: horas por dia de agenda. Cliente: priorize blocos de 3 a 4 horas (máx. 4h/dia), concentrando o esforço em menos encontros (3h → 1×3h; 4h → 1×4h; 6h → 2×3h; 8h → 2×4h; 9h → 3×3h); nunca crie agenda inferior a 1 hora nem um novo encontro só para um saldo menor que 1 hora. Interno: 4 a 8.
- horario: faixa de horário coerente com horasPorDia, ex.: "09:00 às 12:00", "14:00 às 17:00", "08:00 às 12:00", "08:00 às 17:00". Varie manhã/tarde de forma realista.
- intervaloDias: dias úteis de folga antes da atividade (0 a 5; SEMPRE 0 para atividades "interno"), para o cliente executar as tarefas deixadas pela agenda anterior. NÃO use um valor fixo: avalie, atividade a atividade, a densidade do que o cliente precisa cadastrar/validar (nome, observações e esforço da atividade anterior) e pondere pelo porte (colaboradores) e pela complexidade do projeto. Tarefas leves: 1; rotineiras: 2 a 3; estruturantes/complexas: 4 a 5. Use 0 para atividades encadeadas diretamente ou do mesmo assunto.
- orientacao: ${ORIENTACOES_IA
  ? `orientação curta e prática (máx. 200 caracteres) ao gerente de projeto, em português, considerando o nome da atividade e as observações existentes (ex.: quem convocar, pré-requisitos, riscos). Se as observações já trouxerem uma instrução, reforce-a de forma acionável.`
  : "devolva sempre string vazia."}
Devolva todas as atividades recebidas, com o mesmo indice. Não invente atividades.

TÉCNICA: Cadeia de Pensamento (Chain-of-Thought). Antes de preencher "atividades", raciocine passo a passo e registre cada etapa no campo "raciocinio" (português, objetivo, máx. ~600 caracteres por passo):
- passo1_dependencias: identifique dependências entre atividades e marcos críticos (ex.: Paralelo ocupa um mês inteiro, Go Live no mês seguinte, Migrar eSocial após o dia 15, homologações após configurações).
- passo2_classificacao: classifique as atividades em agenda com cliente ou trabalho interno e justifique as horas por dia escolhidas.
- passo3_distribuicao: explique como distribuiu as atividades no período, considerando dias úteis e feriados, e justifique os intervaloDias escolhidos por atividade segundo a complexidade do que o cliente precisa executar e o porte do projeto.
- passo4_consolidacao: verifique se o plano cabe no período e resuma as decisões finais.
Só depois, com base nesse raciocínio, preencha "atividades".
${REGRAS_AGENDAS_GERAIS_PROMPT}
${REGRAS_ADM_PROMPT}
${REGRAS_BENEFICIOS_PROMPT}
${REGRAS_PAINEL_PROMPT}
${REGRAS_PONTO_PROMPT}
Para treinamentos de assuntos diferentes, calibre as folgas por atividade conforme sua complexidade e a pontuação do projeto; preserve as folgas mínimas das regras dos módulos. O sistema verificará precedências nas datas após esta proposta de sessões.`;

export const LLM_NOME = "OpenAI GPT-6 Astra (via Lovable AI Gateway)";
export const LLM_VERSAO = "openai/gpt-6-astra · Responses API · reasoning effort low";
export const TECNICA_PROMPT = "Cadeia de Pensamento (Chain-of-Thought) estruturada em 4 passos + Few-shot em Benefícios v2";

export type RaciocinioCoT = {
  passo1_dependencias: string;
  passo2_classificacao: string;
  passo3_distribuicao: string;
  passo4_consolidacao: string;
};

export const planejarAgendaIA = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => Entrada.parse(d))
  .handler(async ({ data, context }): Promise<{ plano: PlanoAtividade[]; erro?: string; registroId?: string | undefined }> => {
    const iniciadoEm = new Date().toISOString();
    const apiKey = process.env["LOVABLE_API_KEY"];
    if (!apiKey) return { plano: [], erro: "IA não configurada." };
    if (data.atividades.length === 0) return { plano: [] };

    const registrar = async (resultado: unknown, raciocinio: string, erro: string | null) => {
      const { data: reg, error } = await context.supabase
        .from("registros_ia_tcc")
        .insert({
          user_id: context.userId,
          llm: LLM_NOME,
          versao: LLM_VERSAO,
          tecnica_prompt: TECNICA_PROMPT,
          prompt_sistema: INSTRUCOES,
          prompt_usuario: entrada,
          raciocinio,
          resultado: (resultado ?? null) as never,
          erro,
          iniciado_em: iniciadoEm,
        })
        .select("id")
        .single();
      if (error) console.error("Falha ao registrar execução da IA", error.message);
      return reg?.id;
    };

    const entrada = `Período do projeto: ${data.dataInicio} a ${data.dataFim}. Colaboradores: ${data.colaboradores}.${data.observacoesCliente?.trim() ? `\nObservações do processo do cliente (respeite obrigatoriamente; ex.: não marque agendas em períodos de recesso): ${data.observacoesCliente.trim()}` : ""}
Complexidade de Administração de Pessoal: ${data.pontuacaoAdm ?? "não informada"} pontos (máximo 400).
Complexidade de Benefícios: ${data.pontuacaoBeneficios ?? "não informada"} pontos (máximo 385).
Atividades (JSON):
${JSON.stringify(data.atividades)}`;

    const resp = await fetch("https://ai.gateway.lovable.dev/v1/responses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Lovable-API-Key": apiKey,
        "X-Lovable-AIG-SDK": "fetch",
      },
      body: JSON.stringify({
        model: "openai/gpt-6-astra",
        instructions: INSTRUCOES,
        input: entrada,
        stream: true,
        store: false,
        reasoning: { effort: "low", summary: "auto" },
        include: ["reasoning.encrypted_content"],
        text: { format: { type: "json_schema", name: "plano_agenda", strict: true, schema } },
      }),
    });

    if (!resp.ok || !resp.body) {
      const corpo = await resp.text().catch(() => "");
      console.error("IA agenda falhou", resp.status, corpo.slice(0, 500));
      const msg =
        resp.status === 402
          ? "Créditos de IA esgotados."
          : resp.status === 429
            ? "IA sobrecarregada, tente novamente em instantes."
            : "Não foi possível consultar a IA.";
      const registroId = await registrar(null, "", `HTTP ${resp.status}: ${msg}`);
      return { plano: [], erro: msg, registroId };
    }

    const leitor = resp.body.getReader();
    const dec = new TextDecoder();
    let buffer = "";
    let texto = "";
    let resumoRaciocinio = "";
    for (;;) {
      const { done, value } = await leitor.read();
      if (done) break;
      buffer += dec.decode(value, { stream: true });
      const linhas = buffer.split("\n");
      buffer = linhas.pop() ?? "";
      for (const l of linhas) {
        if (!l.startsWith("data:")) continue;
        const p = l.slice(5).trim();
        if (!p || p === "[DONE]") continue;
        try {
          const ev = JSON.parse(p) as { type?: string; delta?: string };
          if (ev.type === "response.output_text.delta" && ev.delta) texto += ev.delta;
          if (ev.type === "response.reasoning_summary_text.delta" && ev.delta) resumoRaciocinio += ev.delta;
        } catch {
          /* ignora */
        }
      }
    }

    try {
      const obj = JSON.parse(texto) as { raciocinio: RaciocinioCoT; atividades: PlanoAtividade[] };
      const r = obj.raciocinio;
      const cot = [
        `Passo 1 — Dependências e marcos críticos:\n${r.passo1_dependencias}`,
        `Passo 2 — Classificação de esforço e disponibilidade:\n${r.passo2_classificacao}`,
        `Passo 3 — Distribuição temporal:\n${r.passo3_distribuicao}`,
        `Passo 4 — Consolidação:\n${r.passo4_consolidacao}`,
        resumoRaciocinio.trim() ? `Resumo interno do raciocínio do modelo:\n${resumoRaciocinio.trim()}` : "",
      ]
        .filter(Boolean)
        .join("\n\n");
      const registroId = await registrar(obj.atividades, cot, null);
      return { plano: obj.atividades, registroId };
    } catch {
      console.error("IA agenda: resposta inválida", texto.slice(0, 300));
      const registroId = await registrar(texto.slice(0, 20000), resumoRaciocinio, "Resposta inválida (JSON não interpretável)");
      return { plano: [], erro: "A IA devolveu uma resposta inválida.", registroId };
    }
  });

export type RegistroIA = {
  id: string;
  llm: string;
  versao: string;
  tecnica_prompt: string;
  prompt_sistema: string;
  prompt_usuario: string;
  raciocinio: string;
  resultado: string;
  erro: string | null;
  iniciado_em: string;
  concluido_em: string;
};

export const obterRegistroIA = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<RegistroIA | null> => {
    const { data: reg, error } = await context.supabase
      .from("registros_ia_tcc")
      .select("id, llm, versao, tecnica_prompt, prompt_sistema, prompt_usuario, raciocinio, resultado, erro, iniciado_em, concluido_em")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw new Error("Não foi possível carregar o registro.");
    if (!reg) return null;
    return {
      ...reg,
      resultado: typeof reg.resultado === "string" ? reg.resultado : JSON.stringify(reg.resultado, null, 2),
    };
  });

// ===================== Assistente de ajustes do cronograma =====================

const EntradaAjuste = z.object({
  pedido: z.string().min(3).max(3000),
  restricoesAnteriores: z.array(z.string().max(3000)).max(50),
  dataInicio: z.string().max(20),
  dataFim: z.string().max(20),
  atividades: z
    .array(
      z.object({
        indice: z.number(),
        atividade: z.string().max(500),
        modulo: z.string().max(200).optional(),
        nivel: z.number().optional(),
        observacoes: z.string().max(2000).optional(),
        responsavel: z.string().max(200),
        esforco: z.number().nullable(),
        inicio: z.string().max(20),
        fim: z.string().max(20),
        horario: z.string().max(40),
      }),
    )
    .max(800),
});

export type AlteracaoIA = { indice: number; inicio: string; fim: string; horario: string; motivo: string };

const schemaAjuste = {
  type: "object",
  additionalProperties: false,
  required: ["raciocinio", "alteracoes", "avisos"],
  properties: {
    raciocinio: {
      type: "object",
      additionalProperties: false,
      required: ["passo1_interpretacao", "passo2_impacto", "passo3_reorganizacao", "passo4_verificacao"],
      properties: {
        passo1_interpretacao: { type: "string" },
        passo2_impacto: { type: "string" },
        passo3_reorganizacao: { type: "string" },
        passo4_verificacao: { type: "string" },
      },
    },
    alteracoes: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["indice", "inicio", "fim", "horario", "motivo"],
        properties: {
          indice: { type: "integer" },
          inicio: { type: "string" },
          fim: { type: "string" },
          horario: { type: "string" },
          motivo: { type: "string" },
        },
      },
    },
    avisos: { type: "array", items: { type: "string" } },
  },
};

const INSTRUCOES_AJUSTE = `Você é um assistente de gerente de projetos sênior de implantação do Senior HCM.
Recebe um cronograma já planejado (atividades com índice, responsável, esforço, início, fim e horário), o período do projeto, restrições já registradas e um NOVO pedido do gerente de projeto sobre o processo do cliente (ex.: recesso, férias coletivas, dias sem agenda, preferência de turno).
Regras obrigatórias:
- Não invente, exclua nem renomeie atividades; não altere esforços.
- Altere apenas início, fim (DD/MM/AAAA) e horário (ex.: "09:00 às 12:00"), somente das atividades afetadas.
- Respeite finais de semana, feriados nacionais brasileiros, a ordem/dependências das atividades e todas as restrições (anteriores e nova).
- Preserve as fases fixas: Paralelo (mês inteiro), Go Live (mês seguinte inteiro) e Migrar eSocial após o dia 15. Se a restrição conflitar com elas, NÃO as altere: descreva o conflito em "avisos".
- Mantenha o fim do projeto; se não couber no período, registre em "avisos" em vez de forçar.
- Ao deslocar uma atividade, desloque também as seguintes que dependem dela, quando necessário.
- "motivo": frase curta em português explicando a mudança.
TÉCNICA: Cadeia de Pensamento. Antes de "alteracoes", registre em "raciocinio": passo1_interpretacao (o que o GP pediu e períodos/regras extraídos), passo2_impacto (atividades afetadas), passo3_reorganizacao (como reorganizou), passo4_verificacao (confira se nenhuma agenda ficou no período restrito e se o fim do projeto foi mantido).
${REGRAS_AGENDAS_GERAIS_PROMPT}
${REGRAS_ADM_PROMPT}
${REGRAS_BENEFICIOS_PROMPT}
${REGRAS_PONTO_PROMPT}`;

export const ajustarCronogramaIA = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => EntradaAjuste.parse(d))
  .handler(
    async ({
      data,
      context,
    }): Promise<{ alteracoes: AlteracaoIA[]; avisos: string[]; erro?: string; registroId?: string | undefined }> => {
      const iniciadoEm = new Date().toISOString();
      const apiKey = process.env["LOVABLE_API_KEY"];
      if (!apiKey) return { alteracoes: [], avisos: [], erro: "IA não configurada." };

      const entrada = `Período do projeto: ${data.dataInicio || "não informado"} a ${data.dataFim || "não informado"}.
Restrições já registradas: ${data.restricoesAnteriores.length ? data.restricoesAnteriores.map((r) => `- ${r}`).join("\n") : "nenhuma"}
NOVO pedido do gerente de projeto: ${data.pedido}
Cronograma atual (JSON):
${JSON.stringify(data.atividades)}`;

      const registrar = async (resultado: unknown, raciocinio: string, erro: string | null) => {
        const { data: reg, error } = await context.supabase
          .from("registros_ia_tcc")
          .insert({
            user_id: context.userId,
            llm: LLM_NOME,
            versao: LLM_VERSAO,
            tecnica_prompt: "Cadeia de Pensamento (Chain-of-Thought) em 4 passos — assistente de ajustes do GP",
            prompt_sistema: INSTRUCOES_AJUSTE,
            prompt_usuario: entrada,
            raciocinio,
            resultado: (resultado ?? null) as never,
            erro,
            iniciado_em: iniciadoEm,
          })
          .select("id")
          .single();
        if (error) console.error("Falha ao registrar execução da IA", error.message);
        return reg?.id;
      };

      const resp = await fetch("https://ai.gateway.lovable.dev/v1/responses", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "fetch" },
        body: JSON.stringify({
          model: "openai/gpt-6-astra",
          instructions: INSTRUCOES_AJUSTE,
          input: entrada,
          stream: true,
          store: false,
          reasoning: { effort: "low", summary: "auto" },
          include: ["reasoning.encrypted_content"],
          text: { format: { type: "json_schema", name: "ajuste_cronograma", strict: true, schema: schemaAjuste } },
        }),
      });
      if (!resp.ok || !resp.body) {
        const corpo = await resp.text().catch(() => "");
        console.error("IA ajuste falhou", resp.status, corpo.slice(0, 500));
        const msg =
          resp.status === 402
            ? "Créditos de IA esgotados."
            : resp.status === 429
              ? "IA sobrecarregada, tente novamente em instantes."
              : "Não foi possível consultar a IA.";
        const registroId = await registrar(null, "", `HTTP ${resp.status}: ${msg}`);
        return { alteracoes: [], avisos: [], erro: msg, registroId };
      }

      const leitor = resp.body.getReader();
      const dec = new TextDecoder();
      let buffer = "";
      let texto = "";
      let resumo = "";
      for (;;) {
        const { done, value } = await leitor.read();
        if (done) break;
        buffer += dec.decode(value, { stream: true });
        const linhas = buffer.split("\n");
        buffer = linhas.pop() ?? "";
        for (const l of linhas) {
          if (!l.startsWith("data:")) continue;
          const p = l.slice(5).trim();
          if (!p || p === "[DONE]") continue;
          try {
            const ev = JSON.parse(p) as { type?: string; delta?: string };
            if (ev.type === "response.output_text.delta" && ev.delta) texto += ev.delta;
            if (ev.type === "response.reasoning_summary_text.delta" && ev.delta) resumo += ev.delta;
          } catch {
            /* ignora */
          }
        }
      }
      try {
        const obj = JSON.parse(texto) as {
          raciocinio: Record<string, string>;
          alteracoes: AlteracaoIA[];
          avisos: string[];
        };
        const r = obj.raciocinio;
        const cot = [
          `Passo 1 — Interpretação do pedido:\n${r["passo1_interpretacao"]}`,
          `Passo 2 — Impacto no cronograma:\n${r["passo2_impacto"]}`,
          `Passo 3 — Reorganização:\n${r["passo3_reorganizacao"]}`,
          `Passo 4 — Verificação:\n${r["passo4_verificacao"]}`,
          resumo.trim() ? `Resumo interno do raciocínio do modelo:\n${resumo.trim()}` : "",
        ]
          .filter(Boolean)
          .join("\n\n");
        const registroId = await registrar(obj, cot, null);
        return { alteracoes: obj.alteracoes, avisos: obj.avisos, registroId };
      } catch {
        const registroId = await registrar(texto.slice(0, 20000), resumo, "Resposta inválida (JSON não interpretável)");
        return { alteracoes: [], avisos: [], erro: "A IA devolveu uma resposta inválida.", registroId };
      }
    },
  );
