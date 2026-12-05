# 2C · Projetos — TCC-empresa

Gerador híbrido de cronogramas para projetos HCM do Senior Sistemas: regras determinísticas combinadas com um modelo de linguagem (Lovable AI Gateway, Structured Outputs com Zod) para planejamento de agendas, ajustes e orientações ao Gerente de Projetos.

## Conteúdo
- `prompts/` — prompts de sistema e usuário, regras e esquemas de saída usados pela IA; `historico-alteracoes-prompts.diff` traz a evolução datada de cada versão.
- `dados/registros-ia/` — 68 execuções da IA (13/11/2026 a 04/12/2026): modelo, versão, técnica de prompt, prompts, entrada, raciocínio, resposta, erros e horários (CSV e JSON).
- `dados/cronogramas-experimentais/` — 13 cronogramas gerados nos testes ("Meus cronogramas"), sem identificação de usuários.
- `dados/cronogramas-padrao/` — base de referência: módulos, atividades padrão (CSV) e planilhas Excel por módulo.
- `historico-commits.txt` — 435 registros datados do desenvolvimento (desde 01/08/2026).

## Licenças
Código: MIT. Dados e prompts: CC-BY 4.0.
