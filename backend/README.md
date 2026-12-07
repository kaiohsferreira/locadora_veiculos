# AutoVia — Backend

API REST da plataforma AutoVia. A plataforma é um software para terceiros: cada locadora cadastrada aluga e vende os veículos da própria frota. A empresa dona da plataforma (a operadora) não aparece como locadora.

Stack: **ASP.NET Core** (projeto `AutoVia.Api`, SDK Web), **.NET 10** (`net10.0`, em `Directory.Build.props`), **EF Core 10.0.14** com **Npgsql 10.0.3** para PostgreSQL, **AutoMapper 16.3.0**, **FluentValidation 12.2.0**, **RestSharp 114.1.0** (integrações), **Swashbuckle 10.3.1** e **xUnit 2.9.3** (testes). A solução tem oito projetos (seção Estrutura).

A base veio do primeiro passo do guia da equipe (tarefa **T-BE-01**). Os controllers de negócio estão em `AutoVia.Api/Controllers`.

> **Versão do .NET:** a solução usa o **.NET 10 (LTS)**. O guia pedia o .NET 8; a troca está explicada no comentário de `Directory.Build.props`. O `global.json` fixa o SDK em `10.0.100`. Todos precisam do **SDK do .NET 10** instalado (`dotnet --list-sdks`).

## Pré-requisitos

- SDK do .NET 10
- PostgreSQL (o repositório não fixa a versão)
- Python 3: obrigatório para quem gera migration, porque o script de conferência do esquema tem de rodar antes do commit (ver [`docs/CONFERENCIA_ESQUEMA.md`](docs/CONFERENCIA_ESQUEMA.md))

## Como rodar

```bash
cd backend
dotnet tool restore          # instala o dotnet-ef local (dotnet-tools.json)
dotnet build AutoVia.sln
dotnet test AutoVia.sln
dotnet run --project AutoVia.Api --launch-profile http
```

- Swagger: <http://localhost:5000/swagger>
- Saúde da API: <http://localhost:5000/api/health>

### Conexão com o banco

O `appsettings.json` não traz conexão: `ConnectionStrings:AutoViaConnection` fica vazia, para que nenhuma senha vá para o git. Para configurar a **sua** máquina, sem alterar arquivo versionado:

1. Copie `AutoVia.Api/appsettings.Local.example.json` para `AutoVia.Api/appsettings.Local.json`. Esse arquivo está no `.gitignore`.
2. Ajuste a `AutoViaConnection`.

Também funcionam a variável `ConnectionStrings__AutoViaConnection` e a `DATABASE_URL` (`postgresql://usuario:senha@host:5432/banco`). Sem nenhuma dessas fontes, a API não sobe e a mensagem diz o que falta.

### Banco: criado pelas migrations

O banco **não** é criado rodando SQL à mão. Quem cria o esquema são as migrations.

Hoje são **29 migrations** (scripts 01 a 08, 11 a 23 e 25 a 32 em `backend/docs/sql`; os números 09 e 10 não existem; o script 24 é de dado, não é migration). A lista completa e a conferência estão em [`docs/CONFERENCIA_ESQUEMA.md`](docs/CONFERENCIA_ESQUEMA.md). A tabela abaixo mostra só as duas primeiras:

| Migration | O que faz |
|---|---|
| `Inicial` | Cria as 16 tabelas (14 de negócio + `integration` e `integration_setting`), com todas as restrições e índices da especificação |
| `SeedIntegracoes` | Insere as 6 integrações e as chaves de cada uma, via **SQL explícito** (`migrationBuilder.Sql`). Não usa `HasData`, porque id fixo em `SERIAL` não avança a sequência |

```bash
# aplicar no banco local (cada um no seu ambiente)
dotnet dotnet-ef database update --project AutoVia.Infrastructure --startup-project AutoVia.Api

# gerar uma migration nova depois de alterar entidade/configuração
dotnet dotnet-ef migrations add NomeDaMudanca --project AutoVia.Infrastructure --startup-project AutoVia.Api --output-dir Migrations

# exportar o SQL para conferência
dotnet dotnet-ef migrations script 0 Inicial --project AutoVia.Infrastructure --startup-project AutoVia.Api -o docs/sql/01_Inicial.sql
```

Depois do `database update`, rode também o script de dado `docs/sql/24_ConfigurarExpiracaoPix900.sql` (ele não é migration). Veja o passo 4 do [README da raiz](../README.md#4-criar-as-tabelas-migrations).

Regras:
- Migration já aplicada **nunca** é editada. Uma correção vira migration nova.
- Depois de gerar, procure e remova qualquer `.Annotation("Npgsql:IdentitySequenceOptions", ...)`. Com `UseSerialColumns()`, normalmente não aparece nenhuma.
- Conferência contra a especificação: [`docs/CONFERENCIA_ESQUEMA.md`](docs/CONFERENCIA_ESQUEMA.md). A primeira migration é igual ao Apêndice A (0 diferenças). O esquema atual é o Apêndice A mais as diferenças aprovadas e registradas; o comando de conferência acusa erro se aparecer diferença sem decisão registrada. Nada disso é prova em banco de verdade. Medido em 01/12/2026 no modo com decisões: 104 diferenças registradas, 0 sem decisão, código 0. A 26ª migration (foto da categoria) acrescenta uma coluna que o código lê e grava. A 27ª (`AdicionarAtivoCliente`, coluna `cliente.ativo`) e a 28ª (`AdicionarVersaoSessaoCliente`, coluna `cliente.versao_sessao`) também acrescentam colunas que o código lê e grava: sem as duas no banco, o login de todos os clientes quebra. A 29ª (`AdicionarTipoFuncionario`, coluna `funcionario.tipo`) acrescenta outra coluna que o código lê e grava: sem ela no banco, o login de todos os funcionários quebra. Aplique as quatro, nesta ordem (26, 27, 28 e depois 29), em cada banco antes de publicar esta versão.
- Regra das próximas migrations: toda migration nova que muda o esquema entra, no mesmo commit, em `docs/especificacao/desvios_aprovados.json` (com os campos `migration` e `cobre`) e no quadro de `docs/CONFERENCIA_ESQUEMA.md`. Rode o comando de conferência antes de commitar: ele tem de terminar sem diferença não registrada.

## Estrutura

```text
backend/
├─ AutoVia.sln · Directory.Build.props · global.json · dotnet-tools.json
├─ AutoVia.Helpers/          constantes, mensagens em PT-BR, StaticMethods (data, moeda, CPF, placa)
├─ AutoVia.Communication/    VOs por módulo, validadores FluentValidation, exceções de negócio
│  ├─ ViewObjects/<Modulo>/  VOs de entrada ({X}VO) e de saída (Return{X}VO)
│  ├─ Validators/<Modulo>/   um AbstractValidator por VO de entrada
│  └─ CustomExceptions/      seis classes de exceção (status na seção Convenções obrigatórias)
├─ AutoVia.Core/             centro da solução, SEM EF Core
│  ├─ Entities/PgSql/        as 24 entidades de negócio (todas herdam BaseEntities: auditoria e exclusão lógica)
│  ├─ Enums/                 valores fixos (status, tipo...), gravados como texto
│  ├─ RepositoriesInterface/ contratos dos repositórios
│  ├─ ServicesInterface/     contratos dos serviços (+ ILogService)
│  └─ Profiles/              profiles do AutoMapper
├─ AutoVia.Integrations/     biblioteca ÚNICA de integrações externas
│  ├─ Entities/              Integration, IntegrationSetting
│  ├─ Communication/Base/    RequestInfo, Headers, RequestResponse<T>, ConfiguracaoIntegracao
│  ├─ Communication/<Prov>/  VOs de cada provedor
│  ├─ Interfaces/            IIntegrationResolver, IComunicacaoService, IIntegrationRepository
│  ├─ Requests/              cliente HTTP de cada provedor
│  ├─ Services/              IntegrationResolver (cache), ComunicacaoService (RestSharp)
│  ├─ Helpers/               códigos, serialização, máscara, HMAC
│  └─ Extensions/            AddIntegrationsStartup.cs (registro de TODOS os provedores)
├─ AutoVia.Infrastructure/   acesso a dados
│  ├─ Persistence/           AutoViaDbContext + Configurations/ (uma por entidade)
│  ├─ Repositories/          implementação dos repositórios
│  ├─ Services/              implementação dos serviços
│  └─ Migrations/            29 migrations (lista em docs/CONFERENCIA_ESQUEMA.md)
├─ AutoVia.Api/              controllers, Extensions/Add*Startup.cs, Filters/, Middleware/
├─ AutoVia.Tests/            xUnit (sem PostgreSQL real)
├─ AutoVia.Tests.Postgres/   xUnit em PostgreSQL local descartável (só com a variável da suíte)
├─ docs/                     especificação, SQL exportado e conferência
└─ tools/compare_schema.py   conferência automática do esquema
```

Dependências (sempre para dentro): `Api → Infrastructure → Integrations → Core → Communication → Helpers`. O Core nunca referencia o EF Core, e nenhum controller acessa o DbContext.

> A primeira versão do guia dizia "Communication depende apenas de Core". Isso criaria uma referência circular, porque o Core guarda os Profiles e as interfaces de serviço, que usam os VOs. Por isso a seta é `Core → Communication`.

## Onde fica cada peça de um módulo

Os módulos já estão feitos. Para um módulo novo, cada peça fica nestes lugares (nomes reais desta solução; o guia antigo citava `AutoVia.Application`, que não existe):

| Peça | Onde fica |
|---|---|
| VOs de entrada (`{X}VO`) e de saída (`Return{X}VO`) | `AutoVia.Communication/ViewObjects/<Modulo>` |
| Validadores FluentValidation | `AutoVia.Communication/Validators/<Modulo>` (modelo: `Validators/Utils/FiltroPaginacaoVOValidator.cs`) |
| Interface de repositório | `AutoVia.Core/RepositoriesInterface` |
| Interface de serviço e `ILogService` | `AutoVia.Core/ServicesInterface` |
| Implementação de repositório | `AutoVia.Infrastructure/Repositories` |
| Implementação de serviço | `AutoVia.Infrastructure/Services` |
| Profile do AutoMapper | `AutoVia.Core/Profiles` |
| Controller | `AutoVia.Api/Controllers` |
| Registro de DI | `AutoVia.Api/Extensions/AddRepositoriesStartup.cs` e `AddServicesStartup.cs` |
| Testes (sem banco) | `AutoVia.Tests/<Modulo>`, com fakes em `AutoVia.Tests/Fakes` |
| Provedor externo | `AutoVia.Integrations`; o registro fica em `Extensions/AddIntegrationsStartup.cs` |

## Convenções obrigatórias

- **Tipagem explícita, nunca `var`.**
- **`try/catch` com log** (`_logService.Write(...)`) em repositório, serviço e controller.
- **Nenhuma string mágica:** toda mensagem vem de `AutoVia.Helpers/ConstantsMessage*.cs`.
- **Controller nunca devolve entidade:** devolve sempre um VO de saída.
- **Leitura com `AsNoTracking()`.** Operação que altera mais de uma tabela roda em transação.
- **Toda entidade herda `BaseEntities`** (`created_at`, `updated_at`, `disabled_at`). Exceção só com justificativa registrada.
- **Exclusão é sempre lógica:** `entidade.Disable()` e `SaveChanges`. Nunca `Remove()` nem `DELETE`.
- **Toda busca do repositório filtra `DisabledAt == null`.** Buscas que incluem desativados só quando o caso pedir, com o sufixo `WithDisableds` no nome (ex.: `FindByIdWithDisabledsAsync`).
- **Unicidade é regra de código, não do banco.** Placa, chassi, renavam, CPF, CNH, matrícula, nome da categoria, apólice, nota fiscal, "uma locação ativa por reserva" e "uma venda ativa por veículo" são validados no serviço, consultando o repositório (só registros ativos), com mensagem do `ConstantsMessage`. Não crie índice único: com exclusão lógica, um registro desativado e invisível faria o banco recusar o cadastro.
- **Formato de erro:** ProblemDetails (RFC 7807) em português, montado pelo `ErrorHandlingMiddleware` (`AutoVia.Api/Middleware/ErrorHandlingMiddleware.cs`, método `WriteProblemAsync`):
  - `NotFoundException` → 404
  - `BusinessException` → 409
  - `UnauthorizedException` → 401, com `WWW-Authenticate: Bearer`
  - `LimiteExcedidoException` → 429, sem log de erro (teto de uso)
  - `IntegrationException` → 502
  - erro de validação do FluentValidation (`ValidationException`) → 400
  - corpo recusado pelo framework (`BadHttpRequestException`) → 400
  - `DbUpdateException` com código do PostgreSQL de valor único (23505), chave estrangeira (23503), check (23514) ou not null (23502) → 409
  - outro `DbUpdateException` → 500, sem detalhe técnico
  - qualquer outro → 500, sem detalhe técnico
- **`AvariaUploadException`:** o `AvariaController.Criar` a trata e responde 502 com a rota de nova tentativa (`AvariaController.cs`).
- **Códigos HTTP:** 200 leitura · 201 + Location criação · 204 atualização · 400 · 404 · 409.
- **Listagem paginada:** `?pagina=1&tamanhoPagina=20` (máximo 100). Herde `FiltroPaginacaoVO` e devolva `PaginaVO<T>` (`itens`, `total`, `pagina`, `tamanhoPagina`).
- **Enums** trafegam como texto (`"DISPONIVEL"`), igual ao banco. Não reordene os membros: o primeiro é o DEFAULT da coluna.
- **Datas:** colunas `TIMESTAMP` usam `DateTime.Now` (o Npgsql recusa `DateTime` UTC nessas colunas); colunas `DATE` usam `DateOnly`.
- **Swagger:** todo endpoint tem `/// <summary>`.

## Integrações: configuração no banco

URL, timeout e credenciais **nunca** vêm de appsettings, de variável de ambiente ou de constante. Vêm das tabelas `integration` e `integration_setting`, lidas pelo `IIntegrationResolver`, que guarda a configuração em cache por 5 minutos.

- O seed cria as 6 integrações em `SANDBOX`, com as chaves protegidas valendo `DEFINIR_NO_BANCO`. Preencha os valores reais **direto no banco** de cada ambiente.
- Enquanto uma chave estiver com `DEFINIR_NO_BANCO`, `GetRequired("chave")` lança uma `IntegrationException` dizendo qual integração e qual chave falta.
- Valor com `protegido = true` nunca vai para log nem para resposta da API. Use `ConfiguracaoIntegracao.ProtectedValues` em `RequestInfo.SensitiveValues`.
- Toda chamada externa passa pelo `IComunicacaoService`. Ele aplica o timeout da tabela e só tenta de novo em falha de rede ou erro 5xx (no máximo 3 vezes, com espera progressiva). POST e PATCH só são repetidos com `IdempotencyKey`.

### Escopo da P7-INT-01 (pagamento)

P7-INT-01 (integração PAGAMENTO): entregue pelo RF-20, com PIX e pré-autorização de caução. Boleto pertence ao RF-32 (P7-BE-02) e webhook ao RF-33 (P7-BE-03, feito; a seção abaixo descreve a rota). Decisão de escopo de 30/11/2026: boleto e cartão como meio de pagamento da cobrança ficam fora desta entrega (a caução da retirada usa cartão; veja abaixo). O RF-32 diz "PIX, boleto ou cartão", e a comprovação pedida nesta entrega é a do PIX; não há data prevista para os outros meios. O registro da caução em pagamento é feito pela P4-BE-04.

A P4-BE-04 foi feita pela equipe. Ao iniciar a locação (`POST /api/locacoes`), o servidor pré-autoriza a caução no cartão do cliente e grava a linha `CAUCAO` em `pagamento` junto com a locação, na mesma gravação: `id_locacao` preenchido, `id_venda` nulo, forma `CARTAO`, status `PENDENTE` e o identificador do provedor em `id_transacao`. Só há caução com `Pagamentos:ValorCaucao` maior que 0, escrito com ponto (por exemplo `1200.00`); com `0`, que é o padrão, a retirada fica como antes. Capturar ou cancelar a caução na devolução é feito pela P5-BE-04: o `CaucaoDevolucaoService`, no encerramento da locação, captura ou cancela no provedor usando o `id_transacao` gravado.

#### Provedores da caução

O provedor vem da chave `provedor` da integração PAGAMENTO, lida em `CaucaoGateway.SelecionarProvedor`. Os valores aceitos são `MERCADOPAGO` e `FAKE` (`ConstantsCaucao.ProvedorMercadoPago` e `ConstantsCaucao.ProvedorFake`). Outro valor gera `IntegrationException`, que responde 502.

- **`FAKE`:** só simula. Responde apenas com a trava, feita em `FakeCaucaoProvider.ConferirTravaDupla`: chave `Pagamentos:PermitirProvedorFake` ligada, ambiente de desenvolvimento da API e integração em SANDBOX. Fora disso, responde 502.
- **`MERCADOPAGO`:** a integração precisa das chaves `ConstantsCaucao.ChaveAccessToken` e `ConstantsCaucao.ChavePublica`, lidas em `CaucaoGateway.ObterConfiguracaoCartaoAsync`. A `public_key` não pode ser igual a nenhum valor protegido da integração (`CaucaoGateway.ChavePublicaIgualAValorProtegido`).
- **Cartão no navegador:** `frontend/src/features/locacoes/retirada/mercadoPagoCartao.ts` carrega o SDK oficial (`URL_SDK_CARTAO`); `CartaoSeguroRetirada.tsx` (pasta `frontend/src/features/locacoes/retirada/componentes`) gera o token do cartão com `createCardToken`. A política de conteúdo de `frontend/vercel.json` libera as origens do Mercado Pago.

A chave `caucao_validade_dias` é opcional. Valor fora da faixa aceita é erro de configuração (`CaucaoGateway.ObterValidadeDias`).

### Aviso de pagamento (webhook do Mercado Pago)

Quando o cliente paga o PIX, o Mercado Pago avisa a API, e a API dá a baixa da cobrança sozinha (RF-33, P7-BE-03).

- **Rota:** `POST /api/pagamentos/webhook/mercadopago`. É anônima, sem login e sem token, porque quem chama é o provedor. Tem limite de 120 avisos por minuto e por IP (acima disso, 429) e aceita corpo de até 16 KB (acima disso, 400).
- **O que a rota confere:** o cabeçalho `x-signature` traz `ts` e `v1`. A API monta o manifesto com `id:{data.id};`, `request-id:{x-request-id};` (quando o cabeçalho vem) e `ts:{ts};`, e confere o `v1` como HMAC-SHA256 com o `webhook_secret`. Isso acontece antes de consultar o provedor e antes de gravar qualquer coisa: assinatura ausente, malformada ou errada responde 401. O `data.id` da query também precisa ser só dígitos (de 1 a 20), e essa conferência vem antes do segredo.
- **O que a rota faz:** com a assinatura válida e o `type` igual a `payment` (ou sem `type`), a API consulta o pagamento no provedor pelo `data.id`. A baixa só acontece quando o provedor confirma o pagamento como aprovado, a referência é a da cobrança PIX da API, em uma de três formas: `PAG-{id}` (cobrança sem validade anterior), `PAG-{id}-{14 dígitos}` (repetição depois de PIX expirado, com a validade anterior) ou `PAG-{id}-C{identificador}` (PIX recuperado depois de cancelado em corrida), e o valor e o identificador conferem com a cobrança. A baixa é feita uma vez só: entrega repetida do mesmo aviso não baixa de novo, e fica só no log. Se algo não conferir (valor, identificador ou estado da cobrança), a cobrança não é baixada e o caso vai para o log de erro, para tratar à mão. Aviso de caução ou de outro sistema é ignorado sem consulta ao banco. Nos casos tratados (processado, repetido ou ignorado), a resposta é 200 com `{ "recebido": true }`.
- **Chaves de configuração (só os nomes):**
  - `webhook_secret`: chave protegida da integração `PAGAMENTO`, na tabela `integration_setting` do banco (não fica no `appsettings`). O seed deixa o valor como `DEFINIR_NO_BANCO`; preencha o segredo de assinatura direto no banco de cada ambiente. Sem a chave preenchida, o aviso responde 502 com texto fixo, e o log registra o nome da chave, nunca o valor.
  - `Pagamentos:LimiteWebhookPorMinuto`: limite de avisos por minuto e por IP. É opcional: sem a chave, valor zero ou negativo, vale o padrão de 120. Pode ficar no `appsettings` ou na variável de ambiente `Pagamentos__LimiteWebhookPorMinuto`.
- **No painel do Mercado Pago:** cadastre a URL pública da API seguida de `/api/pagamentos/webhook/mercadopago` (exemplo fictício: `https://api.exemplo.com/api/pagamentos/webhook/mercadopago`), marque o tipo de aviso de pagamento (`payment`) e copie para o `webhook_secret`, no banco, o segredo de assinatura que o painel mostra para a aplicação. O segredo copiado tem de ser o da mesma aplicação que recebe o aviso.

### E-mail com Resend

A integração `EMAIL` tem dois provedores: `FAKE` (grava a mensagem em arquivo, só em desenvolvimento) e `RESEND` (envia de verdade pela API do Resend). Quem escolhe é a chave `provedor`, no banco. Enquanto ela valer `FAKE`, nada muda. Não há migration, `appsettings`, variável de ambiente nem pacote novo: tudo é `UPDATE` nas linhas que o seed já criou.

- **Onde cada valor fica** (integração `EMAIL`):

  | Valor | Onde | O que colocar |
  |---|---|---|
  | `base_url` | coluna `integration.base_url` | `https://api.resend.com` (qualquer outro valor é recusado antes da rede) |
  | `timeout_ms` | coluna `integration.timeout_ms` | cerca de `10000` (o seed deixa `30000`; com `30000` uma mensagem que falha pode segurar a fila por cerca de 90 segundos) |
  | `ambiente` | coluna `integration.ambiente` | `SANDBOX` ou `PRODUCAO`. `HOMOLOGACAO`: com o `RESEND`, só envia para `resend.dev` (como `SANDBOX`); com o `FAKE`, o envio é recusado (o `FAKE` só funciona em `SANDBOX`) |
  | `api_key` | `integration_setting`, `protegido = true` | chave "só envio" do Resend, presa ao domínio |
  | `remetente_email` | `integration_setting` | endereço do domínio verificado, por exemplo `nao-responda@seu-dominio.exemplo` |
  | `remetente_nome` | `integration_setting` | nome simples, por exemplo `AutoVia` (sem `< > " , ; @ \`) |
  | `provedor` | `integration_setting` | `FAKE` ou `RESEND` |

- **No Resend (antes do banco):** crie a conta, adicione o domínio (o Resend recomenda um **subdomínio** de envio, para separar a reputação do e-mail do sistema do seu domínio principal), crie no DNS os registros que o painel mostrar e espere "verificado". Deixe **desligado** o rastreamento de abertura e de clique: ele pode reescrever o link de redefinição de senha. Crie uma chave do tipo "só envio", presa ao domínio. Ela aparece uma vez só.
- **Ordem dos `UPDATE`s** (com o ambiente ainda em `SANDBOX` e o provedor ainda em `FAKE`). Confira "1 linha afetada" em cada um: 0 linhas = a chave não existe; mais de 1 = chave repetida (vale a de maior `id_setting`).

  ```sql
  -- Conferência (só leitura; não mostra valor protegido)
  SELECT codigo, ambiente, base_url, timeout_ms, ativo FROM integration WHERE codigo = 'EMAIL';
  SELECT s.id_setting, s.chave, s.protegido, s.disabled_at,
         CASE WHEN s.protegido THEN '(protegida)' ELSE s.valor END AS valor
  FROM integration_setting s
  JOIN integration i ON i.id_integration = s.id_integration
  WHERE i.codigo = 'EMAIL'
  ORDER BY s.chave, s.id_setting;

  -- 1. endereço base
  UPDATE integration SET base_url = 'https://api.resend.com' WHERE codigo = 'EMAIL';

  -- 2. remetente (do domínio verificado no Resend)
  UPDATE integration_setting SET valor = 'nao-responda@seu-dominio.exemplo'
  WHERE chave = 'remetente_email' AND disabled_at IS NULL
    AND id_integration = (SELECT id_integration FROM integration WHERE codigo = 'EMAIL');

  -- 3. tempo limite
  UPDATE integration SET timeout_ms = 10000 WHERE codigo = 'EMAIL';

  -- 4. chave (mantenha protegido = true)
  UPDATE integration_setting SET valor = '<chave mostrada uma vez pelo painel do Resend>', protegido = true
  WHERE chave = 'api_key' AND disabled_at IS NULL
    AND id_integration = (SELECT id_integration FROM integration WHERE codigo = 'EMAIL');

  -- 5. por último: liga o Resend
  UPDATE integration_setting SET valor = 'RESEND'
  WHERE chave = 'provedor' AND disabled_at IS NULL
    AND id_integration = (SELECT id_integration FROM integration WHERE codigo = 'EMAIL');
  ```

  No `psql`, a chave não precisa ficar no histórico: rode `\prompt 'Chave: ' chave` antes do passo 4 e, no `UPDATE` do passo 4, use `:'chave'` no lugar do valor. Depois do passo 4, rode `\unset chave`. O `\prompt` mostra na tela o que é digitado ou colado: limpe ou feche o terminal depois. Em outra ferramenta, apague o comando do histórico depois de rodar.

  A configuração fica em cache por 5 minutos: depois de cada `UPDATE`, espere esse prazo ou reinicie a API. Nunca cole a chave em commit, issue, chat ou log.

- **Estado depois de cada passo:**

  | Depois de | `provedor` | `ambiente` | O que acontece com o e-mail |
  |---|---|---|---|
  | Seed (início) | `FAKE` | `SANDBOX` | Grava em arquivo, só em desenvolvimento. Nada é enviado |
  | Passos 1 a 4 | `FAKE` | `SANDBOX` | Igual a antes: os valores novos ainda não são usados |
  | Passo 5 | `RESEND` | `SANDBOX` | Envia **só** para endereços de teste do Resend (domínio `resend.dev`, como `delivered@resend.dev`). Qualquer outro destinatário é recusado e registrado no log |
  | `ambiente = 'PRODUCAO'` | `RESEND` | `PRODUCAO` | Envia para qualquer endereço. Vale para **toda** API que use este banco, inclusive a rodando na sua máquina |
  | Erro comum: `PRODUCAO` com `FAKE` | `FAKE` | `PRODUCAO` | Todo envio falha: o `FAKE` só funciona em `SANDBOX` |

- **Primeiro teste de verdade:** em `SANDBOX`, use um endereço de teste do Resend (por exemplo, uma conta de cliente criada com um e-mail `delivered+teste@resend.dev` e um pedido de recuperação de senha). Só depois passe para `PRODUCAO` e teste com um e-mail seu.
- **Voltar ao `FAKE`:** os dois juntos, na mesma transação (o `FAKE` não funciona fora de `SANDBOX`):

  ```sql
  BEGIN;
  UPDATE integration SET ambiente = 'SANDBOX' WHERE codigo = 'EMAIL';
  UPDATE integration_setting SET valor = 'FAKE'
  WHERE chave = 'provedor' AND disabled_at IS NULL
    AND id_integration = (SELECT id_integration FROM integration WHERE codigo = 'EMAIL');
  COMMIT;
  ```

  Em emergência, revogar a chave no painel do Resend vale na hora.
- **O que o código confere antes de chamar a rede** (cada recusa vira uma mensagem no log, sem repetir o valor): endereço base igual ao oficial; chave presente, marcada como protegida e com prefixo `re_`; remetente com um único endereço válido; destinatário de `resend.dev` quando o ambiente não é `PRODUCAO`.
- **Limites:** o e-mail que falha se perde (não há nova tentativa pela fila, e a fila some quando a API reinicia). Quem não recebeu a recuperação de senha pede de novo. O Resend guarda o corpo dos e-mails enviados, inclusive o link de redefinição. Recibo da devolução, aviso de cobrança, anexos e avisos de entrega do Resend não fazem parte desta entrega.
- **"Protegida" não é criptografia.** `protegido = true` só esconde o valor dos logs e das respostas da API. A chave fica em **texto** na coluna `valor`, visível a quem lê o banco ou uma cópia dele. Por isso: chave só de envio, presa ao domínio, e revogada no painel se vazar.

## Suíte de prova em PostgreSQL (`AutoVia.Tests.Postgres`)

Para que serve: prova no PostgreSQL de verdade o que os testes sem banco só conferem pelo texto ou por repositórios de mentira (esquema, vendas, manutenção, atraso, PIX, webhook, cargos e isolamento por locadora).

- **Só roda com a variável `AUTOVIA_TESTE_PG_CONEXAO`.** Sem ela, os testes dessa suíte ficam ignorados (aparecem como "ignorados") e a suíte normal (`AutoVia.Tests`) continua sem banco.
- **Travas:** a suíte só aceita endereço local (`127.0.0.1`, `localhost` ou `::1`) e confere, depois de conectar, que o servidor responde a partir de loopback. Só cria e apaga bancos com os prefixos `autovia_t_` (teste) e `autovia_modelo_` (modelo). Nunca lê a conexão da API (`ConnectionStrings__AutoViaConnection`) nem o `appsettings`.
- **Migrations:** a suíte aplica as migrations só no banco modelo descartável dela, uma vez por execução. Cada teste roda em um banco próprio copiado desse modelo e apagado no fim. Cada execução põe a data e a hora de início no nome dos bancos que cria; ao fim, ela apaga o modelo e os bancos de teste que criou, e a falha nessa limpeza aparece como falha. No início, a suíte só apaga bancos órfãos de outra execução com mais de duas horas e sem conexão ativa; os outros bancos com o prefixo da suíte são só avisados na saída, porque podem ser de uma execução em andamento.
- **Idioma do banco (busca por nome):** as buscas por nome ignoram maiúsculas e acentuadas (por exemplo "JOSÉ" acha "josé") só quando o banco foi criado com um idioma que converte UTF-8, como `en_US.UTF-8` ou `pt_BR.UTF-8`. Com idioma C, a maiúscula acentuada não é convertida e "JOSÉ" não casa com "josé". Vale para o banco de produção e para o servidor usado por esta suíte. Os testes de acento conferem isso antes e falham, com a mensagem, se o banco de teste estiver com idioma C.
- **Como rodar** (endereço local e porta de exemplo, sem senha):

  ```
  AUTOVIA_TESTE_PG_CONEXAO="Host=127.0.0.1;Port=5432;Username=postgres;Database=postgres;Pooling=false" dotnet test backend/AutoVia.Tests.Postgres
  ```

- **O que ela prova:**
  - banco vazio: as 29 migrations aplicam e o esquema bate com a conferência (26 tabelas, 341 colunas);
  - venda de seminovo: corrida pela mesma proposta e por propostas diferentes, RP-11, nota fiscal, token de outra locadora, trava do veículo e espera máxima de 5 s;
  - manutenção: encerramento, período (CHECK), alertas e corrida de encerramento;
  - cobrança: atraso pela origem ativa, indicadores do painel, PIX (validade, cancelamento em corrida e baixa) e webhook (assinatura e baixa uma vez);
  - cargos por grupo e isolamento por locadora nas rotas de venda, manutenção, pagamento, sinistro, apólice, reserva e cliente.

## Plataforma: consulta de aluguéis, vendas e visão geral

Área do administrador geral (fatia 3). Só leitura: as rotas são GET e não há nenhuma ação de escrita. A política `Operadora` exige a equipe da plataforma (empresa operadora e tipo `AUTOVIA`) e o cargo ADMINISTRADOR (`AutorizacaoOperadoraHandler`). Os controllers de aluguéis, vendas e visão geral têm essa política na classe: sem token 401; cliente, outro cargo ou funcionário fora da equipe 403. As opções de locadoras (`PlataformaLocadoraOpcoesController`) têm a política `EquipePlataforma`, que aceita a equipe de qualquer cargo, porque o filtro "Locadora" das telas padrão também usa essa rota.

Rotas (10):

- `GET /api/plataforma/alugueis/reservas` e `GET /api/plataforma/alugueis/reservas/{id}`
- `GET /api/plataforma/alugueis/locacoes` e `GET /api/plataforma/alugueis/locacoes/{id}`
- `GET /api/plataforma/vendas` e `GET /api/plataforma/vendas/{id}`
- `GET /api/plataforma/vendas/propostas` e `GET /api/plataforma/vendas/propostas/{id}`
- `GET /api/plataforma/visao-geral`
- `GET /api/plataforma/locadoras/opcoes`

Regras comuns:

- Nenhum dado de pessoa (cliente, funcionário, vendedor) em linha, detalhe ou filtro, e nenhum pagamento, contrato ou documento. Placa e quilometragem só existem no detalhe.
- Valor por linha; nenhuma soma em reais, em lugar nenhum.
- Período: `de` e `ate` vêm juntos, com `de` até `ate` e no máximo 12 meses (`MesesPeriodoMaximoPlataforma`). Sem datas valem os últimos 30 dias, exceto quando o filtro é uma situação em aberto (reserva ATIVA ou CONFIRMADA, locação EM_ANDAMENTO ou ATRASADA, proposta ENVIADA), que vem sem limite de data. A resposta traz o período aplicado.
- Listas: 20 por página (`TamanhoPaginaPadrao`), no máximo 5 páginas (`PaginasMaximasCompras`), com `total` e `limiteAtingido` quando há mais linhas do que as páginas permitidas.
- Filtro de situação só pelo nome exato do valor (por exemplo `EM_ANDAMENTO`).
- Respostas com `Cache-Control: no-store`.
- Códigos: 200; 400 (filtro ou período inválido); 401; 403; 404 (registro inexistente ou desativado, nos detalhes); 429 (limite de uso).
- Mensagens de erro vêm de constantes fixas e nunca repetem o que foi digitado.
- Visão geral (`/visao-geral`): só quantidades, em dois blocos. `agora` usa um único instante lido por requisição; `noPeriodo` usa o período aplicado. As locações têm `emAndamento` (inclui as atrasadas), `dasQuaisAtrasadas` (parte dela) e `total = emAndamento + finalizadas + canceladas`. Cada número é igual ao total da lista que ele abre. As contagens são consultas separadas, feitas uma depois da outra, sem um instantâneo comum. Por isso uma gravação no meio do pedido pode deixar dois números da mesma resposta momentaneamente incoerentes.
- Opções de locadoras (`/locadoras/opcoes`): cada item traz `idLocadora`, `nomeFantasia`, `cidade`, `uf` e `desativada`. A operadora e a locadora com exclusão lógica nunca aparecem; ordem por nome fantasia, na ordenação de texto do banco, e depois por id; teto de 200 itens com `truncado`.

Chaves de configuração (o padrão vale quando a chave está ausente, zero ou negativa; um valor que não é número inteiro, inclusive vazio, é erro de configuração e a leitura do limite falha; podem ficar no `appsettings` ou na variável de ambiente, com `__` no lugar de `:`):

- `Plataforma:LimiteComprasPorOperadorMinuto` (padrão 20), `Plataforma:LimiteComprasPorOperadorDia` (300), `Plataforma:LimiteComprasPorEmpresaOperadoraMinuto` (40) e `Plataforma:LimiteComprasPorEmpresaOperadoraDia` (900): valem para aluguéis, vendas e visão geral (listas, detalhes e visão), pelo filtro `TetoPlataformaComprasLeituraFilter`, por administrador e para a operadora inteira.
- `Plataforma:LimiteLeituraLocadorasPorOperadorMinuto` (60): vale para as opções de locadoras (`TetoPlataformaLocadorasLeituraFilter`).
- Além das cotas, as rotas de leitura desta fatia têm limite por endereço de rede, com a política `AutoViaConsultaPlataforma`.

Desvios de escopo (bases privadas com `SemEscopoEmpresa`, cada uma nomeada e guardada): aluguéis 2 (`PlataformaAluguelRepository`), vendas 2 (`PlataformaVendaRepository`), visão geral 1 (`PlataformaVisaoGeralRepository`, só contagem por situação, sem operadora nem locadora com exclusão lógica). Opções de locadoras 0: reaproveita a listagem de locadoras da fatia 2, sem bypass novo.

### Demais áreas da plataforma: categorias, locadoras e usuários

Os controllers `Plataforma*Controller` têm a política `Operadora` na classe, menos o `PlataformaLocadoraOpcoesController` (política `EquipePlataforma`, descrita acima). Cada rota tem o filtro de teto da sua área (`TetoPlataforma...Filter`).

- **Categorias** (`PlataformaCategoriaController.cs`): lista em `GET /api/plataforma/categorias`; situação em `PATCH /api/plataforma/categorias/{id}/situacao`; foto em `PUT` e `DELETE /api/plataforma/categorias/{id}/foto`. Desativar categoria com veículos ativos responde 409 (`CategoriaService.AlterarSituacaoAsync`). O envio de foto tem limite de tamanho do corpo (`PlataformaCategoriaController.EnviarFoto`, atributo `[RequestSizeLimit]`).
- **Locadoras** (`PlataformaLocadoraController.cs`): lista em `GET /api/plataforma/locadoras`, detalhe em `GET /api/plataforma/locadoras/{id}` e situação em `PATCH /api/plataforma/locadoras/{id}/situacao`. As opções (descritas acima) ficam em `PlataformaLocadoraOpcoesController.cs`.
- **Clientes** (`PlataformaClienteController.cs` e `PlataformaClienteController.Situacao.cs`): busca em `POST /api/plataforma/clientes/busca`, que aceita só CPF completo ou e-mail completo (`PlataformaUsuarioService.BuscarClientesAsync`). Situação em `PATCH /api/plataforma/clientes/{id}/situacao`.
- **Funcionários** (`PlataformaFuncionarioController.cs`): busca paginada em `POST /api/plataforma/funcionarios/busca`. Sem termo, lista os funcionários. Com termo, aceita só CPF completo, e-mail completo ou nome com pelo menos três letras (`RegrasBuscaPessoa.Classificar`, com `ConstantsValues.MinimoLetrasNomeBusca`); termo fora desses tipos é recusado com 400 (`PlataformaUsuarioService.BuscarFuncionariosAsync` lança `ValidationException`, do FluentValidation, que o `ErrorHandlingMiddleware` responde como 400). Situação em `PATCH /api/plataforma/funcionarios/{id}/situacao`.
- **Limites:** as chaves de configuração dos tetos são as constantes `ConstantsValues.ChaveLimite...` (por exemplo `ChaveLimiteBuscaClientesPorOperadorMinuto`), com padrões no arquivo `ConstantsValues.PlataformaUsuario.cs`. O teto de escrita (`ConstantsValues.ChaveLimiteEscritaPorOperadorMinuto`, filtro `TetoPlataformaEscritaFilter`) é um só para oito rotas de escrita do operador, que somam no mesmo teto: `POST /api/categorias` e `PUT /api/categorias/{id}` (`CategoriaController`); `PATCH` de situação de categoria, locadora, funcionário e cliente; e `PUT` e `DELETE` da foto da categoria.

## Publicação

- A API vai para o Railway a partir da branch `main`. O serviço usa a pasta `backend` como raiz, e a imagem sai de `backend/Dockerfile`.
- O Dockerfile tem dois estágios: a etapa de compilação usa o SDK 10.0 para compilar e publicar, e a imagem final leva só o runtime ASP.NET 10.0. A API escuta na porta que a plataforma injeta e, na falta dela, na 8080.
- A API não aplica migrations ao subir. Nenhum arquivo de `AutoVia.Api` chama `Migrate`. Por isso, **aplique as migrations em cada banco antes de publicar o código**. Como aplicar: seção "Banco: criado pelas migrations".
- A conexão com o banco e as chaves de integração não vêm do código: a conexão está em "Conexão com o banco" e as chaves de integração ficam no banco, em "Integrações: configuração no banco".
- O front (pasta `frontend`) é publicado no Vercel a partir da branch `main`.

## Observações

- **AutoMapper 16:** a partir da versão 15, o AutoMapper exige uma chave de licença; sem ela, só registra um aviso no log e continua funcionando. A licença *Community* é gratuita para uso educacional (luckypennysoftware.com). Ficamos na 16 porque a 14, a última gratuita sem chave, tem uma vulnerabilidade alta (GHSA-rvv3-g6hj-g44x) sem correção. A versão em uso é a 16.3.0; a 16.2.0 tinha dois avisos altos (NU1903), corrigidos na 16.3.0.
- **Autenticação** (JWT, perfis de cliente e de funcionário) foi feita na **P2-BE-01** e fica em `AutoVia.Api/Extensions/AddAuthenticationStartup.cs`, registrada no `Program.cs` por `AddAuthenticationJwt`.
- **Cargo, tipo do funcionário e sessão:** o cargo e o tipo (`AUTOVIA` ou `LOCADORA`) ficam guardados por sessão, pelo tempo de `Autenticacao:Sessao:CacheSegundos` (padrão 60 s; o máximo aceito é 300 s). Trocar o cargo ou desativar o funcionário pela API vale na chamada seguinte; uma troca feita direto no banco só vale quando esse tempo passa. O tipo só muda direto no banco, pela coluna `tipo`. O front só vê a troca de tipo depois que a pessoa sai e entra de novo, porque o campo `equipeSuporteAutovia` vem da resposta do login.
