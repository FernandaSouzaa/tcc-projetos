import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { orientacoesPadrao, type OrientacoesGP } from "@/lib/orientacoes-gp";
import { LLM_NOME, LLM_VERSAO } from "@/lib/agenda-ia.functions";
import { REGRAS_ADM_PROMPT } from "@/lib/dependencias-adm";
import { REGRAS_PONTO_PROMPT } from "@/lib/regras-ponto";

const Entrada = z.object({
  modulos: z.array(z.string().max(200)).max(30),
  colaboradores: z.number(),
  dataInicio: z.string().max(20),
  dataFim: z.string().max(20),
  complexidades: z.array(z.string().max(300)).max(30),
  restricoes: z.array(z.string().max(3000)).max(20),
  atividades: z
    .array(
      z.object({
        atividade: z.string().max(500),
        modulo: z.string().max(200),
        responsavel: z.string().max(200),
        inicio: z.string().max(20),
        fim: z.string().max(20),
        observacoes: z.string().max(2000),
      }),
    )
    .max(600),
});

const INSTRUCOES = `Você é um gerente de projetos sênior especialista em implantação dos módulos HCM da Senior Sistemas (2C · Projetos).
Escreva orientações gerais, em português, para o gerente de projeto (GP) conduzir o projeto a partir do cronograma já gerado.
Regras de negócio que você conhece e deve considerar:
- Toda implantação de Administração de Pessoal inclui Migração de Dados, exibida antes na tabela; a preparação de Administração de Pessoal ocorre antes da migração nas datas.
- Paralelo dura um mês inteiro e depende da segunda carga validada e dos treinamentos; configurações eSocial/Contábil não são impeditivas.
- Go Live ocorre no mês seguinte ao Paralelo, dura um mês, com acompanhamento assistido espaçado ao longo do mês.
- Migrar eSocial ocorre após o dia 15, quando o cliente conclui suas obrigações do eSocial.
- Atividades internas do consultor podem ser seguidas; atividades com o cliente dependem da disponibilidade dele.
- Transforme as observações cadastradas nas atividades padrão em riscos ou recomendações específicas ao GP, em todos os módulos; não se limite às atividades opcionais.
- Atividades cujas observações indicam que podem ser retiradas devem ser confirmadas com o cliente.
NÃO altere atividades, esforços nem datas; apenas oriente. Cite datas do cronograma quando úteis.
Use cadeia de pensamento: (1) entenda escopo e período, (2) identifique marcos, (3) identifique dependências entre atividades (formato "X só pode começar após Y" e impacto de atraso), (4) riscos, (5) recomendações. Seja objetivo: no máximo 6 itens por lista.
${REGRAS_ADM_PROMPT}
${REGRAS_PONTO_PROMPT}`;

const schema = {
  type: "object",
  additionalProperties: false,
  required: ["raciocinio", "visaoGeral", "marcos", "dependencias", "riscos", "recomendacoes"],
  properties: {
    raciocinio: { type: "string" },
    visaoGeral: { type: "string" },
    marcos: { type: "array", items: { type: "string" } },
    dependencias: { type: "array", items: { type: "string" } },
    riscos: { type: "array", items: { type: "string" } },
    recomendacoes: { type: "array", items: { type: "string" } },
  },
};

export const gerarOrientacoesGP = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => Entrada.parse(d))
  .handler(async ({ data, context }): Promise<OrientacoesGP> => {
    const iniciadoEm = new Date().toISOString();
    const fallback = orientacoesPadrao(data);
    const apiKey = process.env["LOVABLE_API_KEY"];
    if (!apiKey) return fallback;
    const entrada = `Dados do projeto (JSON):\n${JSON.stringify(data)}`;
    const registrar = async (resultado: unknown, raciocinio: string, erro: string | null) => {
      const { error } = await context.supabase.from("registros_ia_tcc").insert({
        user_id: context.userId,
        llm: LLM_NOME,
        versao: LLM_VERSAO,
        tecnica_prompt: "Cadeia de Pensamento (Chain-of-Thought) — orientações gerais ao GP",
        prompt_sistema: INSTRUCOES,
        prompt_usuario: entrada,
        raciocinio,
        resultado: (resultado ?? null) as never,
        erro,
        iniciado_em: iniciadoEm,
      });
      if (error) console.error("Falha ao registrar orientações", error.message);
    };
    try {
      const resp = await fetch("https://ai.gateway.lovable.dev/v1/responses", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "fetch" },
        body: JSON.stringify({
          model: "openai/gpt-6-astra",
          instructions: INSTRUCOES,
          input: entrada,
          store: false,
          reasoning: { effort: "low" },
          text: { format: { type: "json_schema", name: "orientacoes_gp", strict: true, schema } },
        }),
      });
      if (!resp.ok) {
        console.error("Orientações IA falhou", resp.status, (await resp.text().catch(() => "")).slice(0, 300));
        await registrar(null, "", `HTTP ${resp.status}`);
        return fallback;
      }
      const json = (await resp.json()) as {
        output_text?: string;
        output?: { type: string; content?: { type: string; text?: string }[] }[];
      };
      const texto =
        json.output_text ??
        (json.output ?? [])
          .flatMap((o) => o.content ?? [])
          .filter((c) => c.type === "output_text")
          .map((c) => c.text ?? "")
          .join("");
      const obj = JSON.parse(texto) as Omit<OrientacoesGP, "origem"> & { raciocinio: string };
      const { raciocinio, ...resto } = obj;
      await registrar(resto, raciocinio, null);
      return { ...resto, origem: "ia" };
    } catch (e) {
      console.error("Orientações IA: erro", e);
      await registrar(null, "", "Resposta inválida ou falha de rede");
      return fallback;
    }
  });
