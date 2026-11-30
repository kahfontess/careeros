# CareerOS

MVP local de organizacao de oportunidades de trabalho, feito com Node.js e JavaScript. Oferece busca, filtros, deduplicacao de anuncios, acompanhamento de candidaturas, notas e registro de atividades. Nao envia candidaturas nem mensagens automaticamente.

## Executar

Use Node.js 20 ou superior. Nao e necessario instalar dependencias.

```sh
node scripts/init-data.mjs
npm start
```

Abra http://127.0.0.1:4317/. A inicializacao cria uma base vazia e nunca substitui uma base existente. `CAREEROS_DATA_DIR` permite escolher outra pasta de dados. `PORT` permite alterar a porta.

```sh
npm test
npm run refresh
node cli.mjs summary
```

`refresh` consulta os feeds publicos configurados no codigo. A classificacao inicial precisa de revisao humana; os anuncios podem mudar ou expirar.

## Dados locais

`data/`, `resumes/`, backups, logs e arquivos de ambiente ficam fora do Git. O exemplo incluido nao contem candidaturas, mensagens, eventos ou curriculos reais. Os documentos operacionais personalizados da instalacao original tambem ficam fora do repositorio.

Este MVP foi criado para uma rotina pessoal. Alguns textos da interface descrevem esse contexto original. Gmail, Calendar e agendamentos dependem de acompanhamento externo pelo assistente; clonar este repositorio nao conecta contas nem cria rotinas. A integracao visual com Pixel Office e apenas planejada.

O servidor atende somente no computador local. A publicacao deste codigo nao representa a publicacao do painel na internet.
