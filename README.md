# Resgatiticos — Gestão de adoções

Painel web para acompanhar a adoção de cães e gatos, da chegada do formulário ao contato com a família após a adoção. O número do formulário liga a candidatura à triagem e ao termo. Quando uma família adota mais de um animal, a equipe pode usar um único termo e manter um histórico de acompanhamento para cada animal.

## Executar a demonstração

Use **Node.js 24** e npm. Na pasta do projeto, execute

```sh
npm ci
npm run dev
```

Abra o endereço local indicado pelo Vite. A demonstração usa registros fictícios e salva as alterações no navegador. Funciona sem conta na nuvem e sem acesso à planilha da organização.

Para conhecer o fluxo, abra a fila de triagem e consulte uma candidatura. Em seguida, veja os animais vinculados às adoções concluídas. Na seção de pós-adoção, filtre os contatos pendentes e abra o histórico de um animal.

## Organização do código

| Pasta | Responsabilidade |
| --- | --- |
| [src/interface](src/interface) | Telas em React e TypeScript para triagens, animais, lares temporários, adoções, relatórios e equipe. |
| [src/dominio](src/dominio) | Regras de negócio, validações, indicadores e prazos de acompanhamento. |
| [src/aplicacao](src/aplicacao) e [src/infraestrutura](src/infraestrutura) | Operações de cadastro, persistência local, autenticação, importação e exportação. |
| [pages/functions](pages/functions) | Encaminhamento das requisições de API do Cloudflare Pages para o Worker. |
| [nuvem](nuvem) | API em Cloudflare Workers, autenticação, permissões, auditoria, termos e sincronização. |
| [integracoes/google](integracoes/google) | Comunicação com o Google Sheets por meio do Apps Script. |
| [migrations](migrations) e [integracoes](integracoes) | Estrutura dos bancos D1 e scripts SQL de apoio. |
| [testes](testes) | Testes locais com dados fictícios e serviços simulados. |

## Como o painel se comunica com a planilha

O navegador envia a requisição à API. O Worker verifica a sessão e a permissão da pessoa, prepara a operação em [apps-script.ts](nuvem/apps-script.ts) e assina a mensagem. O Apps Script confere a assinatura e a validade da requisição antes de acessar a planilha. A conversão das linhas em registros do painel fica em [planilha-operacional.ts](nuvem/planilha-operacional.ts).

Os dois arquivos de Apps Script correspondem a projetos separados. Use [Code.gs](integracoes/google/Code.gs) para o modelo de leitura e atualização de células. O arquivo [PonteOficial.gs](integracoes/google/PonteOficial.gs) trata as operações por etapa e usa o serviço avançado do Google Sheets, descrito no [manifesto](integracoes/google/appsscript.ponte-oficial.json).

### Configuração opcional em ambiente próprio

O modo integrado exige serviços e bancos próprios. Os arquivos do Wrangler contêm identificadores de exemplo. Para experimentar a integração, use uma planilha de teste com as abas e colunas definidas no script escolhido.

- **Apps Script** — defina `PAINEL_PLANILHA_ID` e `PAINEL_SHARED_SECRET` nas propriedades do projeto.
- **Worker** — configure `SHEETS_MODE`, `SHEETS_BRIDGE_URL` e `SHEETS_SHARED_SECRET`. O segredo compartilhado deve ter o mesmo valor nos dois serviços. As operações específicas dos animais usam `ANIMAIS_PONTE_URL`. A escrita de animais vem desativada.
- **Autenticação** — use um projeto próprio do Supabase. Apenas a URL e a chave publicável podem ir para o navegador, pelas variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_CHAVE_PUBLICA`. Mantenha a chave administrativa exclusivamente no Worker.
- **Armazenamento** — configure o banco principal em `BANCO` e os bancos de termos em `TERMOS_01` e `TERMOS_02`. Use as migrações no banco principal e o [esquema de termos](integracoes/termos-d1.sql) nos bancos de arquivos.

Guarde credenciais nos recursos de segredos de cada serviço. Não adicione planilhas, fichas de pessoas, termos assinados ou arquivos de ambiente ao repositório.

## Verificar o projeto

| Comando | O que verifica |
| --- | --- |
| `npm test` | Fluxos de adoção, planilhas simuladas, vínculos, permissões e armazenamento de termos. |
| `npm run verificar` | Tipos do painel, do Worker e das funções do Pages. |
| `npm run build` | Compilação da demonstração local. |
| `npm run build:pages` | Compilação da interface para Cloudflare Pages. |

As compilações geram arquivos locais. Elas não publicam o sistema nem alteram dados externos.
