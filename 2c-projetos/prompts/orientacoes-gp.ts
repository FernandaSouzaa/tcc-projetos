/** Orientações gerais ao gerente de projeto (fora da tabela do cronograma). */
export type OrientacoesGP = {
  visaoGeral: string;
  marcos: string[];
  dependencias: string[];
  riscos: string[];
  recomendacoes: string[];
  origem: "ia" | "regras";
};

export type AtividadeResumo = {
  atividade: string;
  modulo: string;
  responsavel: string;
  inicio: string;
  fim: string;
  observacoes: string;
};

export type EntradaOrientacoes = {
  modulos: string[];
  colaboradores: number;
  dataInicio: string;
  dataFim: string;
  complexidades: string[];
  restricoes: string[];
  atividades: AtividadeResumo[];
};

const achar = (ats: AtividadeResumo[], termo: string) =>
  ats.find((a) => a.atividade.toLowerCase().includes(termo));

const periodo = (a?: AtividadeResumo) =>
  a && (a.inicio || a.fim) ? ` (${a.inicio || "?"} a ${a.fim || "?"})` : "";

/** Orientações determinísticas usadas quando a IA não responde. */
export function orientacoesPadrao(e: EntradaOrientacoes): OrientacoesGP {
  const ats = e.atividades;
  const temAdm = e.modulos.includes("Administração de Pessoal");
  const temMig = e.modulos.includes("Migração de Dados");
  const paralelo = achar(ats, "paralelo");
  const golive = achar(ats, "go live");
  const esocial = achar(ats, "esocial");
  const marcos: string[] = [];
  const dependencias: string[] = [];
  if (temMig && temAdm)
    dependencias.push(
      "A folha de Administração de Pessoal depende da Migração de Dados. Levantamento técnico precede assinalamentos e cadastro de empresas/filiais; ambos devem terminar antes da migração, mesmo que ela apareça antes na tabela.",
    );
  if (paralelo) {
    marcos.push(`Paralelo ocupa um mês inteiro${periodo(paralelo)}.`);
    dependencias.push(
      "O Paralelo depende da segunda carga migrada e validada e dos treinamentos concluídos; atrasos empurram o marco para outro mês. Configurações eSocial/eDocs e Contábil podem ocorrer durante o Paralelo e não impedem seu início.",
    );
  }
  if (golive) {
    marcos.push(`Go Live no mês seguinte ao Paralelo${periodo(golive)}, com acompanhamento assistido espaçado no mês.`);
    dependencias.push("O Go Live depende da conclusão do Paralelo sem divergências relevantes de folha.");
  }
  if (esocial) {
    marcos.push(`Migrar eSocial após o dia 15${periodo(esocial)}, quando o cliente conclui as obrigações do mês.`);
    dependencias.push("Migrar eSocial depende da migração de dados concluída e das obrigações mensais do cliente entregues (após o dia 15).");
  }
  const riscos: string[] = [];
  if (temAdm) {
    dependencias.push("Treinamentos a partir de Estrutura Organizacional dependem das cargas de Cargos, Centro de Custos, Ficha dos funcionários, Ficha Complementar, Dependentes, Histórico Salarial e Histórico de Cargo.");
    dependencias.push("A geração de postos depende da ficha básica validada pelo cliente; não é uma atividade incluída no cronograma padrão.");
    dependencias.push("Treinamento eSocial acompanha a migração durante o Go Live, após a confirmação das obrigações do cliente.");
    riscos.push("Confirme a segunda data de corte: a partir dela o cliente registra admissões e movimentações no Senior e no sistema legado até o Go Live.");
  }
  if (e.restricoes.length) riscos.push(`Restrições do cliente informadas: ${e.restricoes.join("; ")}.`);
  const opcionais = ats.filter((a) => /retir|remov|opcional|caso o cliente/i.test(a.observacoes));
  if (opcionais.length)
    riscos.push(
      `Confirme com o cliente as atividades que podem ser retiradas: ${opcionais.slice(0, 8).map((a) => a.atividade).join(", ")}.`,
    );
  riscos.push("Atividades com participação do cliente dependem da disponibilidade dele; confirme as agendas com antecedência.");
  return {
    visaoGeral: `Projeto com ${e.modulos.join(", ")} para ${e.colaboradores} colaboradores, de ${e.dataInicio} a ${e.dataFim}.${e.complexidades.length ? ` Complexidade: ${e.complexidades.join("; ")}.` : ""}`,
    marcos,
    dependencias,
    riscos,
    recomendacoes: [
      "Realize a reunião de abertura alinhando cronograma, responsáveis e marcos com o cliente.",
      "Faça acompanhamentos semanais do status das atividades e atualize o cronograma no sistema.",
      "Valide formalmente com o cliente cada entrega antes de iniciar a etapa dependente.",
    ],
    origem: "regras",
  };
}
