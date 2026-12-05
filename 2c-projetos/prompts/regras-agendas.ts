/** Diretrizes comuns a todos os módulos para agendas com duração inteira e turnos realistas. */
export const REGRAS_AGENDAS_GERAIS_PROMPT = `Regras gerais de agendamento (todos os módulos):
- Horários sempre em horas cheias, sem minutos quebrados e sem encontros residuais inferiores a 1 hora.
- Agendas com o cliente de até 4 horas devem ocorrer inteiramente pela manhã ou à tarde, sem cruzar o horário de almoço (12:00–13:00). Módulos com teto inferior continuam usando seu próprio limite.
- Para 4 horas, use 08:00 às 12:00 pela manhã ou 13:00 às 17:00 à tarde; nunca 09:00 às 14:00.
- Preserve atividades, esforços e responsáveis. O sistema detalha duas ou mais sessões como Agenda 1, Agenda 2 etc.
Few-shot: uma atividade de 4h com preferência pela manhã resulta em 08:00 às 12:00; uma atividade de 3h pode usar 09:00 às 12:00; uma atividade de 2h à tarde pode usar 14:00 às 16:00.`;
