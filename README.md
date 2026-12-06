# locadora_veiculos — AutoVia

Plataforma web da **AutoVia**, um software para locadoras de veículos: cada locadora cadastrada aluga e vende os veículos da própria frota pelo sistema. A empresa dona da plataforma (a operadora) não é uma locadora: ela acompanha as locadoras e mantém as categorias de veículo.

Trabalho Interdisciplinar: Aplicações para Processos de Negócio — PUC Minas, 2026.

**Site:** https://locadora-veiculos-umber.vercel.app

| Página inicial | Busca de veículos |
|:---:|:---:|
| ![Página inicial da AutoVia](.github/imagens/inicio.png) | ![Busca de veículos, antes de escolher o período](.github/imagens/veiculos.png) |
| Seminovos | Entrar |
| ![Vitrine de seminovos](.github/imagens/seminovos.png) | ![Tela de entrada](.github/imagens/entrar.png) |

| Pasta | O que é | Como começar |
|---|---|---|
| [`backend/`](backend/README.md) | API REST em ASP.NET Core (.NET 10 LTS) + EF Core + PostgreSQL | passos 3 a 5 abaixo |
| [`frontend/`](frontend/README.md) | React 18 + TypeScript + Vite + Tailwind | passo 6 abaixo |

Convenções, mapa de pastas e regras de cada lado estão nos READMEs de `backend/` e `frontend/`.

Branches: `main`, `branch_s1` a `branch_s4` (uma por semana) e `branch_sN_<nome>` (uma por pessoa em cada semana). O trabalho vai da branch da pessoa para a da semana e depois para a `main`. A `main` publica o site (Vercel) e a API (Railway).

## O que o sistema faz

**Público e cliente**

- Cadastro do cliente, com documentos e leitura da CNH enviada.
- Login com CPF e senha, login com Google e recuperação de senha.
- Busca de veículos disponíveis por período, detalhe do veículo, vitrine de seminovos e proposta de compra.
- Reserva, acompanhamento em "Minhas reservas" e "Minhas locações", e "Meus pagamentos" com geração de PIX.
- Cadastro de locadora pelo site (`/cadastro`, conta de locadora). A tela abre sempre, mas a API só aceita o cadastro de locadora com a chave `Locadoras:CadastroPublicoHabilitado` ligada; desligada, responde 404.

**Back office da locadora (funcionários)**

- Frota: cadastro e edição de veículos, troca de status e fotos.
- Categorias: a locadora só consulta; a criação e a edição são da operadora.
- Clientes: verificação de cadastro.
- Reservas, retirada, contrato com assinatura, vistorias de entrada e saída, avarias com foto e devolução.
- Cobranças extras, multas de trânsito e pagamentos (baixa, PIX e rotina de atraso).
- Vendas de seminovos, manutenção, seguros e sinistros.
- Painéis: visão geral, operação do dia e custo e resultado da frota.
- Equipe da locadora e configuração de cobranças extras: só ADMINISTRADOR.

**Equipe da plataforma (funcionários da empresa operadora com o tipo `AUTOVIA`)**

- Quem é: o funcionário da empresa operadora com o tipo `AUTOVIA`, de qualquer cargo. O tipo fica na coluna `tipo` da tabela `funcionario`, com os valores `AUTOVIA` e `LOCADORA`.
- Quem já nasce `AUTOVIA` ao ser criado: o administrador inicial (passo 7) e o funcionário que um administrador da equipe cadastra na tela Equipe.
- Quem nasce `LOCADORA`: o responsável criado pelo cadastro público de locadora e o funcionário que alguém de fora da equipe cadastra na tela Equipe.
- Promover a `AUTOVIA` alguém que já existe só se faz direto no banco, pela coluna `tipo`. A única promoção automática é a da migration `AdicionarTipoFuncionario`: ao ser aplicada, ela põe `AUTOVIA` em todo ADMINISTRADOR ativo e sem exclusão lógica da empresa operadora. Os demais funcionários ficam `LOCADORA`.
- A API guarda o tipo no cache da sessão, pelo tempo de `Autenticacao:Sessao:CacheSegundos` (padrão 60 s). Uma troca de tipo vale em até esse tempo, e quem estava logado precisa sair e entrar de novo.
- Telas padrão do back office (Clientes, Reservas, Locações, Vendas, Financeiro, Manutenção, Seguros, Frota, Visão geral e Custo e resultado): a equipe vê os dados de todas as locadoras, só para consulta. As telas têm o filtro "Locadora" (a primeira opção é "Todas as locadoras") e, nas listas, a coluna "Locadora". O cargo continua decidindo quais telas aparecem.
- Telas de operação (retirada, vistoria, contrato, devolução e detalhe do sinistro): abrem em modo leitura.
- Qualquer gravação da equipe nessas telas recebe 403, com o texto "A equipe da plataforma só pode consultar estas informações.". Na criação de reserva e na de proposta de compra, que são rotas só do cliente, a regra de perfil responde antes, com o texto geral "Seu perfil não tem permissão para acessar este recurso.".
- As listas de retiradas e devoluções do dia (telas Reservas e Locações) chegam cortadas em 200 itens, com o aviso "Mostrando os primeiros 200 itens. Use os filtros para ver o restante.".
- Nas telas padrão, as respostas para a equipe saem com `Cache-Control: no-store`, inclusive os erros 400, 404, 429 e 500. As recusas que acontecem antes (login vencido e os 403 de perfil, de cargo e de gravação) saem sem ele e não trazem dado de locadora. A consulta da equipe tem limites próprios (tabela do passo 3).

Área da plataforma (`/back-office/plataforma`), só para o cargo ADMINISTRADOR da equipe:

- Visão geral da plataforma.
- Locadoras: lista, detalhe, desativação e reativação.
- Funcionários das locadoras: busca e as ações "Desativar acesso" e "Reativar acesso".
- Clientes das locadoras: busca só por CPF completo ou e-mail completo, com as ações "Bloquear" e "Desbloquear".
- Categorias de veículo: criação, edição, desativação e reativação, e foto.
- Aluguéis e vendas das locadoras: só consulta.

**Integrações**

- Mercado Pago: cobrança por PIX (criar, consultar e cancelar), caução no cartão na retirada (pré-autorizar, capturar e cancelar) e aviso de pagamento que dá a baixa do PIX.
- Login com Google.
- Leitura da CNH (OCR), e-mails, seguradora e consulta de multas: no código, só com provedor de teste.
- Armazenamento de fotos e documentos: pasta da máquina ou S3 compatível.

## Arquitetura

```mermaid
flowchart LR
    navegador["Navegador"] -->|"abre o site"| site["Site (React, Vercel)"]
    navegador -->|"chamadas HTTP"| api["API (.NET 10, Railway)"]
    api -->|"dados"| banco["PostgreSQL"]
    api -->|"arquivos"| armazenamento["Fotos e documentos (pasta ou S3)"]
    api -->|"PIX e caução"| mp["Mercado Pago"]
    mp -->|"aviso de pagamento"| api
    navegador -->|"token do cartão (SDK)"| mp
    navegador -->|"script de login"| google["Google"]
    api -->|"chaves públicas para conferir o login"| google
```

## Equipe

- Kaio Henrique Dos Santos Ferreira
- Lucas Bonsucesso
- Maria Eduarda
- Eduardo Mendes

---

## Passo a passo (do clone ao sistema rodando)

A ordem é: pré-requisitos, banco, configuração da API, tabelas (migrations), API, front, primeiro acesso e testes. Os comandos são para a pasta raiz do repositório, salvo quando indicado.

### 1. Pré-requisitos

- **.NET SDK 10**. O `backend/global.json` fixa a versão `10.0.100` com `rollForward: latestFeature`, então qualquer SDK 10.0.x serve. Confira com `dotnet --list-sdks`.
- **PostgreSQL**, com um usuário que possa criar banco. O repositório não fixa a versão do PostgreSQL.
- **Node.js 24.x** (campo `engines` do `frontend/package.json`) e npm.
- **Python 3**: só para a conferência do esquema (`backend/tools/compare_schema.py`). Não é preciso para subir o sistema.

### 2. Criar o banco

Crie um banco vazio. O nome `autovia` é o usado no exemplo de configuração:

```bash
psql -U postgres -c "CREATE DATABASE autovia;"
```

Não crie tabelas à mão: quem cria o esquema são as migrations (passo 4).

No Windows, se o terminal não reconhecer o `psql`, pode ser preciso usar o caminho completo do `psql.exe`, que fica na pasta `bin` da instalação do PostgreSQL.

### 3. Configurar a API

Na pasta `backend/AutoVia.Api`, copie o exemplo para o arquivo local (ele não vai para o git):

```bash
cp appsettings.Local.example.json appsettings.Local.json
```

No Windows, use `copy` no lugar de `cp`. Depois, no `appsettings.Local.json`, troque:

- `ConnectionStrings:AutoViaConnection`: a string de conexão do seu PostgreSQL. O exemplo traz `Host=localhost;Port=5432;Database=autovia;Username=postgres;Password=SUA_SENHA`.
- `Jwt:Chave`: um segredo com 32 caracteres ou mais. Sem ele a API não sobe.

Também dá para usar variáveis de ambiente. Só os nomes, os valores ficam no seu ambiente:

- `ConnectionStrings__AutoViaConnection`, ou `DATABASE_URL` no formato `postgresql://usuario:senha@host:porta/banco` (é o que o Railway injeta no serviço publicado).
- `Jwt__Chave`.

> **Atenção: a `DATABASE_URL` do serviço publicado aponta para o banco publicado.** Nunca copie essa variável, nem a conexão do banco publicado, para a sua máquina. Com ela, o `database update` do passo 4 e o `dotnet run` do passo 5 passam a mexer no banco publicado, sem nenhum aviso. Na sua máquina, as migrations, a API e os testes manuais usam um banco separado, com nome próprio (como o `autovia` do passo 2).

Se nenhuma fonte de conexão existir, a API não sobe e a mensagem diz o que falta. Não commite senha nem segredo: `**/appsettings.Local.json` está no `.gitignore`.

As demais chaves são opcionais, exceto quando a coluna diz o contrário:

| Chave | Para que serve | Obrigatória? | Exemplo (sem segredo) |
|---|---|---|---|
| `Jwt:Chave` | Assina o token de login (HS256) | Sim: 32 caracteres ou mais. Sem ela a API não sobe | `<segredo com 32 caracteres ou mais>` |
| `Jwt:Emissor`, `Jwt:Audiencia`, `Jwt:ExpiracaoMinutos`, `Jwt:ExpiracaoLembrarDias` | Emissor e público do token; validade do login comum (120 min) e do "lembrar de mim" (30 dias) | Não (padrões no `appsettings.json`) | `AutoVia.Api`, `AutoVia.Web`, `120`, `30` |
| `Autenticacao:AdminInicial:Cpf`, `Nome`, `Matricula`, `Senha` | Cria o primeiro administrador ao subir a API (passo 7) | Não. Com `Cpf` vazio, nada é criado | CPF válido só com dígitos; senha com 12 caracteres ou mais; nome até 120; matrícula até 20 |
| `Armazenamento:Diretorio` | Pasta das fotos e dos documentos enviados (provedor `DISCO_LOCAL`) | No Windows fora de contêiner, não: o padrão é `%LOCALAPPDATA%\AutoVia\armazenamento`. Fora do Windows ou em contêiner, sim | Caminho absoluto de uma pasta fora do repositório git e que não seja raiz de disco |
| `Armazenamento:UrlPublicaApi` | Endereço da API usado nos links das fotos | Não quando a API é acessada em localhost. Em outro endereço, sim | `https://api.exemplo.com` |
| `Cors:Origens:0` (variável `Cors__Origens__0`) | Endereço do front liberado pela API | Não. Padrão `http://localhost:5173` | `https://site.exemplo.com`, sem barra no fim |
| `Rede:CabecalhoIpCliente` | Cabeçalho com o IP real do cliente, usado nos limites de requisição atrás de proxy | Não. Padrão `X-Real-IP`; vazio desliga a leitura | `X-Real-IP` |
| `FORWARDEDHEADERS_ENABLED` (variável `ASPNETCORE_FORWARDEDHEADERS_ENABLED`) | Não pode ser `true`: com esse valor a API não sobe | Não. Deixe ausente ou `false` | `false` |
| `Autenticacao:Recuperacao:UrlPublicaFront` | Endereço do front no link do e-mail de redefinição (`/redefinir-senha#token=...`) | Não. Padrão `http://localhost:5173`. Fora de Development precisa ser `https` e não pode ser localhost | `https://site.exemplo.com` |
| `Autenticacao:Recuperacao:ValidadeMinutos`, `LimitePorHora`, `TempoMinimoRespostaMs` | Validade do link (30 min), pedidos por hora (3) e tempo mínimo de resposta (400 ms) | Não (padrões) | padrões do `appsettings.json` |
| `Autenticacao:LimitePublicoPorMinuto`, `Clientes:*`, `Veiculos:*`, `Armazenamento:LimiteLeituraPorMinuto` | Limites de requisição das rotas públicas | Não (padrões no `appsettings.json`) | padrões do `appsettings.json` |
| `Categorias:LimiteLeituraPublicaPorMinuto`, `Categorias:LimiteEnvioFotoPorMinuto` | Limites, por minuto e por IP, das leituras públicas de categoria e do envio e da remoção da foto da categoria | Não. Sem a chave, com zero ou com valor negativo, valem os padrões: 60 e 20 | `60`, `20` |
| `Plataforma:LimiteConsultaPorMinuto`, `Plataforma:LimiteEscritaPorMinuto` | Limites, por minuto e por IP, das leituras (lista e detalhe) e da troca de situação (desativar ou reativar) das locadoras da área da plataforma | Não. Sem a chave, com zero ou com valor negativo, valem os padrões: 60 e 30 | `60`, `30` |
| `Plataforma:LimiteLeituraPessoasPorOperadorMinuto`, `Plataforma:LimiteBuscaClientesPorOperadorMinuto`, `Plataforma:LimiteBuscaClientesPorOperadorDia`, `Plataforma:LimiteLeituraLocadorasPorOperadorMinuto`, `Plataforma:LimiteEscritaPorOperadorMinuto`, `Plataforma:LimiteBuscaClientesPorEmpresaOperadoraMinuto`, `Plataforma:LimiteBuscaClientesPorEmpresaOperadoraDia`, `Plataforma:LimiteLeituraCategoriasPorOperadorMinuto` | Tetos por operador (funcionário autenticado da operadora) da área da plataforma: busca de funcionários por minuto; busca de clientes por minuto e por dia (24 horas); leitura de locadoras por minuto; escrita por minuto somada entre locadoras, funcionários, clientes e categorias; busca de clientes somada da operadora inteira, por minuto e por dia (24 horas); leitura de categorias por minuto (própria) | Não. Sem a chave, com zero ou com valor negativo, valem os padrões: 20, 5, 100, 60, 10, 5, 300 e 60 | `20`, `5`, `100`, `60`, `10`, `5`, `300`, `60` |
| `Plataforma:LimiteConsultaPadraoPorOperadorMinuto`, `Plataforma:LimiteConsultaPadraoPorOperadorDia`, `Plataforma:LimiteConsultaPadraoPorEmpresaOperadoraMinuto`, `Plataforma:LimiteConsultaPadraoPorEmpresaOperadoraDia` | Tetos da consulta da equipe da plataforma nas telas padrão do back office: por funcionário, por minuto e por dia (janela fixa de 24 horas); da operadora inteira, por minuto e por dia (24 horas). A recusa é 429, com "Muitas tentativas. Aguarde alguns instantes e tente novamente." | Não. Sem a chave, com zero ou com valor negativo, valem os padrões: 120, 3000, 300 e 10000 | `120`, `3000`, `300`, `10000` |
| `Locadoras:CadastroPublicoHabilitado` | Liga o cadastro público de locadora. Com `false`, a rota responde 404 | Não. Padrão `false` | `false` |

**Integrações no banco (login com Google e provedores).** Essas configurações não ficam no `appsettings`. Elas moram nas tabelas `integration` e `integration_setting` do banco, e a API guarda cada uma em cache por 5 minutos. Os valores `DEFINIR_NO_BANCO` fazem a chamada falhar com a mensagem da integração que falta a chave. Para o login real com Google, faça as duas trocas no mesmo passo, na integração `GOOGLE`: a chave `provedor` de `FAKE` para `GOOGLE` e a chave `client_id` com o Client ID (ele é público, sem segredo). Depois confira os dois valores no banco. O front pega o Client ID pela própria API (`GET /api/auth/google/configuracao`).

> **Atenção (segurança): em ambiente publicado, nunca preencha o `client_id` deixando `provedor = FAKE`.** O provedor `FAKE` do Google não confere prova nenhuma: aceita uma credencial de teste como identidade Google com e-mail verificado. Ele passa a responder quando três condições valem juntas: a API roda com `ASPNETCORE_ENVIRONMENT=Development`, a integração `GOOGLE` está em `SANDBOX` (é como a migration a cria) e o `client_id` deixou de ser `DEFINIR_NO_BANCO`. Numa API publicada em `Development`, preencher o `client_id` sem trocar o `provedor` deixa qualquer pessoa forjar uma identidade Google. Em ambiente publicado, rode a API fora de `Development`; se isso não for possível, troque o `provedor` para `GOOGLE` antes de preencher o `client_id`. O Swagger (passo 5) e os provedores de teste de e-mail e de seguradora (seção 10) também dependem de `Development`.

### 4. Criar as tabelas (migrations)

O `database update` altera o banco que estiver configurado, seja ele qual for (veja o aviso do passo 3). Antes de aplicar, confira o alvo. O comando abaixo não mexe no banco e mostra o servidor e o nome do banco configurados:

```bash
cd backend
dotnet tool restore
dotnet dotnet-ef dbcontext info --project AutoVia.Infrastructure --startup-project AutoVia.Api
```

Se o banco mostrado for o esperado, aplique:

```bash
cd backend
dotnet tool restore
dotnet dotnet-ef database update --project AutoVia.Infrastructure --startup-project AutoVia.Api
```

`dotnet tool restore` instala o `dotnet-ef` local (versão fixada em `backend/dotnet-tools.json`). São 29 migrations, na pasta `backend/AutoVia.Infrastructure/Migrations`. Elas criam as tabelas, inserem as integrações (seed), criam a empresa operadora inicial e deixam o armazenamento no provedor de pasta (`DISCO_LOCAL`). Migration já aplicada não é editada; uma correção vira migration nova.

> Quem configurou a API por variável de ambiente (passo 3) precisa da variável `ConnectionStrings__AutoViaConnection` definida também neste terminal. O `dotnet ef` sobe a API para ler a configuração, e só o parâmetro `--connection` não basta.

Depois das migrations, rode no mesmo banco o script de dado `backend/docs/sql/24_ConfigurarExpiracaoPix900.sql`. Com o banco `autovia` do passo 2:

```bash
psql -U postgres -d autovia -f backend/docs/sql/24_ConfigurarExpiracaoPix900.sql
```

- A migration das integrações (`AjustarIntegracoesProvedores`) grava a validade do PIX em 3600 segundos.
- O script troca para 900 segundos (15 minutos), o valor decidido para o projeto.
- O script não é migration: não entra no histórico do EF e só muda essa chave.
- No Windows, se o terminal não reconhecer o `psql`, pode ser preciso usar o caminho completo do `psql.exe`, que fica na pasta `bin` da instalação do PostgreSQL.

### 5. Subir a API

```bash
cd backend
dotnet run --project AutoVia.Api
```

- A URL da API aparece no terminal, na linha `Now listening on`. Anote-a: ela serve para o `VITE_API_URL` do front (passo 6).
- Conferência de saúde: `GET <url>/api/health` deve responder 200. Essa rota não consulta o banco.
- Swagger: `<url>/swagger`. Ele só existe com o ambiente em `Development` (`ASPNETCORE_ENVIRONMENT=Development`).

### 6. Configurar e subir o front

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

No Windows, use `copy` no lugar de `cp`.

- `VITE_API_URL` deve apontar para a URL da API do passo 5. O `.env.example` traz `http://localhost:5000` como exemplo; troque pela porta real.
- O front sobe em `http://localhost:5173` (porta do `vite.config.ts`). A API libera essa origem por padrão. Se a 5173 estiver ocupada, o Vite troca de porta e a API passa a recusar o front por CORS; nesse caso, ajuste `Cors:Origens:0`.
- Mantenha `VITE_IGNORAR_AUTENTICACAO=false`. O valor `true` libera as rotas protegidas sem API e só vale no `npm run dev`.

### 7. Primeiro acesso

1. Antes de subir a API, preencha `Autenticacao:AdminInicial` (passo 3). Ao subir, a API cria o administrador com o CPF e a senha informados. Se o CPF já existir, mesmo desativado, nada é criado de novo. Uma configuração inválida aparece no log, e a API continua no ar.
2. Abra `/entrar` no front, na opção **Equipe**, e entre com o CPF e a senha do administrador. A API recebe `POST /api/auth/login` com `perfil: "FUNCIONARIO"`, `cpf` e `senha`.
3. O administrador inicial é da empresa operadora e já nasce na equipe da plataforma (tipo `AUTOVIA`). É ele quem cadastra as categorias de veículo: só o ADMINISTRADOR da equipe da plataforma cria e edita categoria (a locadora recebe 403).
4. Para criar uma locadora, ligue a chave `Locadoras:CadastroPublicoHabilitado`, abra `/cadastro`, escolha a conta de locadora e siga as três etapas. O responsável informado vira o ADMINISTRADOR da locadora. Depois, desligue a chave de novo.
5. Com a conta do responsável, cadastre a equipe da locadora em `/back-office/equipe` (só o perfil ADMINISTRADOR vê essa tela).
6. Depois do primeiro uso, tire o `AdminInicial` da configuração: o bloco do `appsettings.Local.json` ou as variáveis `Autenticacao__AdminInicial__*`.
7. Clientes se cadastram em `/cadastro`.

> **Área da plataforma.** A área `/back-office/plataforma` é só para o ADMINISTRADOR da equipe da plataforma: o acesso exige o perfil FUNCIONARIO, a empresa operadora, o tipo `AUTOVIA` e o cargo ADMINISTRADOR (`AutorizacaoOperadoraHandler`). Quem tem outro cargo, tem o tipo `LOCADORA` ou é de outra locadora recebe 403 no servidor. As telas públicas não criam esses usuários: o cadastro público cria clientes e locadoras, a empresa cadastrada por ele nunca é a operadora e o responsável nasce com o tipo `LOCADORA` (`EmpresaService`).

### 8. Rodar os testes

Backend. A suíte `AutoVia.Tests` não usa banco: usa repositórios de mentira. A suíte `AutoVia.Tests.Postgres` roda só quando a variável `AUTOVIA_TESTE_PG_CONEXAO` existe e aponta para um PostgreSQL local descartável; sem ela, os testes dela ficam ignorados.

```bash
cd backend
dotnet build AutoVia.sln
dotnet test AutoVia.sln
```

Frontend:

```bash
cd frontend
npm test
npm run lint
npm run build
```

O `npm run build` local funciona sem `VITE_API_URL`. A exigência de uma URL `https` vale só no build do Vercel.

### 9. Conferência do esquema e documentação do banco

- [`backend/docs/CONFERENCIA_ESQUEMA.md`](backend/docs/CONFERENCIA_ESQUEMA.md): diferenças entre o esquema atual e os apêndices A e B da especificação, com a decisão de cada uma.
- [`backend/docs/especificacao/`](backend/docs/especificacao/): apêndices A e B (SQL) e `desvios_aprovados.json`.
- [`backend/tools/compare_schema.py`](backend/tools/compare_schema.py): o script da conferência. O uso está no início do arquivo.
- [`backend/docs/sql/`](backend/docs/sql/): o modelo do banco num só arquivo (`00_ModeloAtual.sql`), o SQL exportado de cada migration, para conferência, e o script de dado do passo 4 (`24_ConfigurarExpiracaoPix900.sql`).

### 10. O que é provedor de teste (FAKE) e o que depende de conta externa

| Integração | Provedor de teste (FAKE) | Conta externa para valer |
|---|---|---|
| PAGAMENTO (PIX e caução no cartão) | Padrão `FAKE` (simulação em memória, sem chamada ao Mercado Pago). O PIX e a caução de teste só respondem com a chave `Pagamentos:PermitirProvedorFake` ligada, com a API em modo de desenvolvimento (variável `ASPNETCORE_ENVIRONMENT`) e a integração em `SANDBOX` (ver abaixo) | Conta no Mercado Pago (`MERCADOPAGO`): `access_token` e `public_key`, preenchidos no banco; para o aviso de pagamento (baixa automática do PIX), também o `webhook_secret`, como descrito em [backend/README.md](backend/README.md) |
| EMAIL (recuperação de senha e avisos) | É o único provedor do código. Só funciona com a API em modo de desenvolvimento (variável `ASPNETCORE_ENVIRONMENT`) e a integração em `SANDBOX`. Os e-mails viram arquivos `.txt` em `backend/AutoVia.Api/App_Data/email-fake/`. Fora desse modo o provedor recusa o envio, nenhum e-mail é gravado e o erro vai para o log | Não há provedor de e-mail real no código |
| DOCUMENTO (OCR da CNH) | É o único provedor do código. Exige a integração em `SANDBOX` | Não há provedor real no código |
| GOOGLE (login com conta Google) | Padrão `FAKE`. Enquanto o `client_id` tiver o valor inicial do banco, a API recusa o login com Google com erro de integração. Com o `client_id` preenchido, o `FAKE` só funciona com a API em modo de desenvolvimento (variável `ASPNETCORE_ENVIRONMENT`) e a integração em `SANDBOX`. Não use o `FAKE` em ambiente publicado: veja o aviso de segurança do passo 3 | Client ID do Google (`client_id`) e `provedor = GOOGLE`, trocados no mesmo passo |
| SEGURADORA | É o único provedor do código. Só funciona com a API em modo de desenvolvimento e a integração em `SANDBOX`. Fora disso o provedor recusa a chamada, com erro de integração | Não há provedor real no código |
| MULTAS | É o único provedor do código. Exige a API em modo de desenvolvimento e a integração em `SANDBOX` | Não há provedor real no código |
| ARMAZENAMENTO (fotos e documentos) | Não há provedor de teste. O `DISCO_LOCAL` grava em pasta da máquina e é o provedor configurado no banco novo | Só para o `S3_COMPATIVEL`: bucket e chaves de uma conta de armazenamento S3 |

Por isso, com o banco novo, sem contas externas e com a API em modo de desenvolvimento, o sistema roda com e-mail, leitura da CNH, seguradora e multas de teste, e com pagamento de teste (o PIX e a caução só com a chave `Pagamentos:PermitirProvedorFake` ligada, ver abaixo). Todo provedor `FAKE` exige a integração em `SANDBOX`, e as migrations criam todas as integrações nesse ambiente. Os de EMAIL, GOOGLE, SEGURADORA, MULTAS e PAGAMENTO exigem também a API em modo de desenvolvimento; o de DOCUMENTO exige só `SANDBOX`. Fora do modo de desenvolvimento, o e-mail, a seguradora, as multas, o PIX, a caução e o login de teste com Google param de funcionar, e o Swagger deixa de existir (passo 5). Os valores reais dessas integrações ficam no banco, não no repositório.

O `FAKE` do PIX e o da caução usam a mesma chave, `Pagamentos:PermitirProvedorFake`, que nasce desligada: ligar a chave liga os dois. No seu computador, ligue-a no `appsettings.Local.json` (passo 3), assim:

```json
{
  "Pagamentos": {
    "PermitirProvedorFake": true
  }
}
```

ou pela variável de ambiente `Pagamentos__PermitirProvedorFake`.

> **Atenção (segurança):** em ambiente publicado, não deixe essa chave ligada com a API em `Development`. Com essas duas condições e a integração em `SANDBOX`, o PIX e a caução de teste passam a responder.

A caução na retirada do veículo só existe com `Pagamentos:ValorCaucao` maior que zero. Sem a chave, vazia ou com zero, a retirada segue sem caução. O valor é o mesmo para todas as locadoras. Ele usa ponto como separador decimal, sem separador de milhar e com até 2 casas; com outro formato (por exemplo com vírgula), a API não sobe e mostra a mensagem de configuração inválida. O valor é lido quando a API sobe: para trocar, reinicie a API.

Com o provedor de teste, a tela de retirada indica o modo de simulação, e nada é reservado em cartão de verdade. O `FAKE` guarda as cauções em memória: reiniciar a API apaga as cauções de teste.

O cartão real usa o provedor `MERCADOPAGO` da integração PAGAMENTO. A tela gera o token do cartão pelo SDK do Mercado Pago, e a API envia a reserva ao Mercado Pago com o `access_token` da integração (classe `MercadoPagoCaucaoProvider`).

A rotina de pagamento atrasado roda quando a API sobe e depois a cada hora: a cobrança pendente com vencimento anterior a hoje (sem caução e sem registros desativados) passa a `ATRASADO`, em todas as locadoras do banco. Para desligar (por exemplo, num banco que você não quer alterar), desligue a chave `Pagamentos:RotinaAtrasoAtiva`.

---

## Estrutura de pastas

| Pasta | O que é |
|---|---|
| [`backend/`](backend/README.md) | API, banco (migrations), integrações e testes |
| [`frontend/`](frontend/README.md) | Site: telas, rotas, componentes e testes |

## Licença

MIT. Veja o arquivo [LICENSE](LICENSE).
