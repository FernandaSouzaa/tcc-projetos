/** Regras da Solução do Ponto injetadas no System Prompt; a LLM calibra as folgas por atividade. */
export const REGRAS_PONTO_PROMPT = `Regras da Solução do Ponto (Controle de Ponto, Gestão do Ponto e App do Ponto):
- Levantamentos de Controle de Ponto, Gestão do Ponto e App do Ponto devem ser agrupados e realizados juntos com o cliente.
- Assuntos simples repassados ao cliente podem compartilhar a mesma agenda, desde que a soma caiba no limite de 4 horas; preserve cada atividade e seu esforço, sem criar encontros fragmentados.
- Quando houver tarefas para o cliente, defina intervaloDias da PRÓXIMA agenda conforme a complexidade da atividade anterior e o porte do cliente (ex.: feriados, crachás, tolerâncias = 1 dia; parametrizações rotineiras = 2 a 3; horários, escalas de revezamento, banco de horas, regras sindicais = 4 a 5). Não insira folgas dentro de uma mesma agenda agrupada.
- Treinamentos de Controle de Ponto e Gestão do Ponto podem ser realizados juntos ou em sequência direta.
- O Go Live da Solução do Ponto inicia no dia 01 e termina no último dia do mês; se houver Administração de Pessoal, coincide exatamente com o Go Live da folha.
- No acompanhamento do Go Live, distribua agendas ao longo do mês, inclusive de 1 hora quando necessário, com maior concentração após o dia 20 por causa do fechamento do ponto. O sistema alertará o GP para confirmar a data de corte do cliente.
- Agendas com o cliente têm no máximo 4 horas e não cruzam o almoço.
Planeje por cadeia de pensamento: (1) identifique os assuntos que podem ser agrupados; (2) avalie as tarefas e folgas do cliente; (3) preserve o envelope mensal e concentre o suporte no fechamento; (4) verifique durações e turnos.
Few-shot:
1. Apresentação do App (1,5h) + validação de marcações (1,5h): uma agenda conjunta de 3h, 09:00 às 12:00, mantendo as duas atividades.
2. Treinamento de 4h pela manhã: 08:00 às 12:00; à tarde: 13:00 às 17:00.
3. Go Live de 8h: quatro agendas de 2h no mês completo, uma no início e três após o dia 20; o sistema cria Agenda 1 a Agenda 4.`;
