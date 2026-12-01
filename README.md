# CareerOS

Projeto pessoal de Carlos Eduardo Fontes Camacho para organizar a busca de oportunidades de trabalho. Reúne consulta de feeds públicos, triagem inicial, filtros, acompanhamento de candidaturas, anotações e histórico local. Foi desenvolvido para uma rotina pessoal e revisado para apresentação no portfólio.

**Não envia candidaturas, mensagens ou convites automaticamente.** O usuário revisa cada oportunidade e registra suas decisões. O painel não autentica contas do Gmail ou do Google Calendar.

[Abrir demonstração com dados fictícios](https://kahfontess.github.io/careeros/) · [Verificação da publicação](docs/DEMO.md).

## Aplicação local e demonstração pública

| Versão | Dados | O que executa |
| --- | --- | --- |
| Aplicação Node.js local | Base JSON e documentos guardados no computador do usuário | Consulta de feeds configurados, triagem, pipeline, revisão e registros |
| Demonstração estática | Quatro vagas fictícias e um perfil de exemplo, salvos no navegador | Filtros, detalhes, notas, mudança de status, perfil e exportação do exemplo |

A demonstração não consulta empresas nem usa currículos, mensagens, eventos ou candidaturas da instalação pessoal. Seus anúncios não existem e não têm link de candidatura. Aprovar, enviar ou registrar entrevista não são operações disponíveis nessa versão de apresentação. O botão de atualização apenas atualiza o histórico dos exemplos locais.

## Funcionalidades do MVP local

- Consulta de feeds públicos configurados no código, com relato de falha por fonte.
- Normalização de links para reduzir duplicidades sem sobrescrever notas ou rascunhos do candidato.
- Classificação inicial por nível, área, modalidade e elegibilidade geográfica. Trabalho remoto, isoladamente, não comprova aceitação de pessoas no Brasil.
- Filtros por texto, nível, status e seleção inicial.
- Painel de acompanhamento com detalhes, requisitos, pontos de atenção, notas e referência de envio.
- Aprovação condicionada a perfil revisado, anúncio disponível e rascunho/documento existentes; mudança no anúncio ou no rascunho invalida aprovações anteriores.
- Exigência de referência/comprovante antes de marcar como enviada. A marcação é um registro local, não um envio realizado pelo sistema.
- Exportação da base e histórico de atividades.

A triagem é baseada em regras de texto, não em um modelo de IA treinado. Um anúncio ainda precisa de revisão humana, inclusive de idioma, contrato, moeda e data da consulta. A aplicação não garante vaga disponível, elegibilidade ou contratação.

## Tecnologias e arquitetura

| Arquivo/pasta | Responsabilidade |
| --- | --- |
| `server.mjs` | Servidor HTTP local, API e entrega da interface |
| `lib.mjs` | Deduplicação, triagem, atualização de anúncios e persistência |
| `cli.mjs` | Operações de manutenção pela linha de comando |
| `public/` | Interface em HTML, CSS e JavaScript, sem framework |
| `data/` | Base JSON, eventos e arquivos operacionais locais; ignorada pelo Git |
| `resumes/` | Documentos pessoais da instalação; ignorados pelo Git |
| `pipeline.example.json` | Estrutura vazia para uma instalação nova |
| `demo/` | Perfil e vagas fictícios, com armazenamento do navegador |
| `scripts/build-demo.mjs` | Geração da página pública por lista explícita de arquivos |
| `tests/` | Regras do MVP e comportamento isolado da demonstração |

Node.js e sua biblioteca padrão atendem o servidor e os testes. A aplicação não exige pacotes npm externos. A gravação local usa um arquivo de lock e um arquivo temporário antes de substituir a base; falha de atualização de uma fonte não deve apagar o trabalho anterior do candidato.

## Executar no VS Code

Requisito: **Node.js 20 ou superior**. Abra a pasta deste repositório no VS Code e execute:

```sh
npm run setup
npm start
```

Abra **http://127.0.0.1:4317/**. A inicialização cria uma base vazia e nunca substitui uma base existente. `CAREEROS_DATA_DIR` permite escolher outra pasta de dados; `PORT` permite alterar a porta. O servidor aceita somente acesso local em `localhost` ou `127.0.0.1`.

```sh
npm run refresh
node cli.mjs summary
npm test
```

`refresh` consulta os feeds públicos configurados em `FEEDS`, dentro de `lib.mjs`. Não adicione candidatos, contas de e-mail ou credenciais aos feeds. Anúncios mudam ou expiram; a data de observação deve acompanhar qualquer análise de uma oportunidade.

## Gerar a demonstração

```sh
npm run build:demo
```

O comando gera `dist/` com somente cinco arquivos: HTML, CSS, interface e os dois módulos do exemplo. O gerador não lê `data/` nem `resumes/`. Use um servidor estático para conferir o resultado; abrir `index.html` diretamente como arquivo não oferece o mesmo suporte a módulos JavaScript.

O workflow verifica os testes, gera a demonstração e publica `dist/` pelo GitHub Pages. Settings → Pages → Source deve estar em **GitHub Actions**. A versão pública só deve ser anunciada como disponível depois de a publicação terminar e a página ser conferida. O servidor Node.js e as contas pessoais não são publicados por esse workflow.

## Integrações e automações

Gmail, Calendar e agendamentos da rotina pessoal dependem de acompanhamento externo e autorização própria. Um registro de consulta no JSON não comprova que uma conta continua conectada. A interface distingue essas informações do acesso efetivo do servidor, que não autentica tais serviços.

Clonar este repositório não conecta contas nem cria uma busca diária. O comando de atualização é manual. Rotinas recorrentes podem ser configuradas separadamente, sem atribuir ao painel um agendamento que ele não executa.

A integração visual com Pixel Office continua **planejada**, sem agentes autônomos ou animações apresentadas como trabalho real. A referência externa mantém sua própria autoria e licença.

## Privacidade e limites

`data/`, `resumes/`, backups, logs, arquivos de ambiente e documentos operacionais personalizados da instalação original ficam fora do Git. O exemplo incluído não contém candidaturas, mensagens, eventos ou currículos reais. A atualização desta revisão não substituiu a base pessoal existente.

O token temporário do servidor protege alterações contra requisições de outra origem; o servidor também confere o host e a origem. Ele não é um sistema de login para vários usuários. Não exponha o painel pessoal na internet como se fosse um serviço multiusuário. O arquivo JSON e os currículos locais não têm criptografia ou backup externo automático.

Na demonstração, notas e alterações ficam na chave `careeros-public-demo-v1` do navegador. Limpar os dados do navegador remove esses exemplos. Não informe dados pessoais nessa página. Falhas de armazenamento não confirmam alterações; um conteúdo inválido não é apagado silenciosamente.

## Verificação

São **13 testes**: cinco verificam deduplicação, elegibilidade e condições de aprovação do MVP; oito verificam os dados fictícios, isolamento das respostas, persistência das notas, bloqueio de envio/aprovação, validação, erro de armazenamento, preservação de conteúdo inválido e atualização sem conexões externas.

```sh
npm test
```

Testes não enviam candidaturas nem usam a base pessoal. O setup também foi conferido com uma pasta temporária, inclusive para não sobrescrever arquivos existentes. O estado atual de feeds reais é uma verificação operacional separada, não um resultado garantido pelos testes de código.

Projeto **pessoal**, distinto dos projetos acadêmicos em equipe do portfólio. A publicação do código e da demonstração não representa hospedagem da instalação pessoal nem autorização para envio de mensagens ou candidaturas.
