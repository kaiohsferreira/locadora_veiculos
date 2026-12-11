# AutoVia: frontend

Front da plataforma AutoVia: o sistema em que cada locadora cadastrada aluga e vende os
veículos da própria frota. O código tem design system, componentes de base, layouts e
rotas, e três áreas:

- **Pública e do cliente**: início, busca de veículos, seminovos, reservas e área do cliente
  (`/`, `/veiculos`, `/minhas-reservas`...).
- **Back office da locadora**: para os funcionários de cada locadora (`/back-office`). A equipe da
  plataforma também usa essas telas, só para consulta. Veja a seção "Equipe da plataforma nas telas do back office".
- **Plataforma**: a área da equipe da plataforma, só para o cargo ADMINISTRADOR da equipe (empresa
  operadora e tipo AUTOVIA) (`/back-office/plataforma`). Veja a seção "Área da plataforma".

As rotas ficam em `src/routes/rotas.tsx` e os caminhos em `src/routes/caminhos.ts`.

## Stack

React 18 + TypeScript (strict) · Vite · React Router v6 · TanStack Query v5 ·
Axios · React Hook Form + Zod · Tailwind CSS v3.4. Sem biblioteca de componentes
pronta: os componentes de base são próprios, em `src/components/ui/`.
Fonte Inter e ícones Material Symbols (os mesmos dos protótipos), via Google Fonts.

## Como rodar

Pré-requisito: Node 24.x, o mesmo fixado em `engines` no `package.json` e usado no Vercel (testado com Node 24 e npm 11).

```bash
cd frontend
npm install
cp .env.example .env      # no Windows: copy .env.example .env
npm run dev               # http://localhost:5173
```

| Script            | O que faz                                        |
| ----------------- | ------------------------------------------------ |
| `npm run dev`     | Servidor de desenvolvimento                      |
| `npm run build`   | Checagem de tipos (`tsc -b`) + build de produção |
| `npm run lint`    | Lint (oxlint, o padrão do template do Vite)      |
| `npm run preview` | Serve o build de produção localmente             |
| `npm test`        | Testes unitários (Vitest, `*.test.ts` ao lado do arquivo) |

Os testes de clique (`*.clique.test.tsx`, ao lado da tela) começam com `// @vitest-environment jsdom`. Só trocam a rede: a
API de mentira (`src/test/apiDeMentira.ts`) entra por `vi.mock('@/api/client')`, e os auxiliares ficam em `src/test/`
(`clique.tsx`, `SondaRota.tsx`). Dependências só de desenvolvimento para isso: `jsdom`, `@testing-library/react`,
`@testing-library/dom` e `@testing-library/user-event`.

### Variáveis de ambiente (`.env`)

| Variável                    | Exemplo                 | Uso                                                                                                                                  |
| --------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `VITE_API_URL`              | `http://localhost:5000` | URL base da API (ASP.NET Core). Se a variável faltar, o código usa **vazio** (não `localhost:5000`): as chamadas vão para a própria origem do site e a API não é alcançada. O `.env.example` traz `http://localhost:5000` só para o desenvolvimento local. Em produção (Vercel) é **obrigatória**: URL `https`, sem barra no fim; sem ela o build do Vercel falha de propósito. |
| `VITE_IGNORAR_AUTENTICACAO` | `false`                 | `true` libera as rotas protegidas sem passar pela API de login, só para navegar no `npm run dev` com o backend parado. **Só vale no `npm run dev`**: no build a proteção sempre é aplicada. |

## Publicar no Vercel

O front vai para o Vercel; a API continua no Railway. Configuração do projeto no Vercel:

- **Root Directory:** `frontend` (a pasta do front dentro do repositório).
- **Framework:** Vite (o Vercel deve detectar sozinho; confira na tela de configuração).
- **Install Command:** `npm install` (padrão; usa o `package-lock.json`).
- **Build Command:** `npm run build` (checagem de tipos e build de produção).
- **Output Directory:** `dist`.
- **Production Branch:** `main` (Project Settings > Git). Só a `main` publica; as demais branches não geram deploy (regra `**` no `vercel.json`).
- **Versão do Node:** 24.x, definida em `engines.node` no `package.json`.
- **Variável de ambiente:** `VITE_API_URL`, em Production, com a URL `https` da API no Railway, sem barra no fim. Não defina `VITE_IGNORAR_AUTENTICACAO` no Vercel. Lembre que tudo que começa com `VITE_` vai para o navegador: nunca coloque segredo nelas.

Se `VITE_API_URL` faltar ou não for uma URL `https` válida, o build no Vercel para com uma mensagem dizendo o que definir. Na sua máquina nada muda: o build local funciona sem a variável.

Depois de alterar `VITE_API_URL` no Vercel, faça **Redeploy**: a variável entra no build, não em tempo de execução.

### O que o `vercel.json` faz

- **Rotas:** todo endereço abre o `index.html`, para que links diretos e o F5 em telas como `/back-office/frota` funcionem. As exceções são os caminhos que começam com `/api/` e com `/assets/`: se a URL da API estiver errada, a chamada cai em 404 em vez de receber a página do site, e um arquivo de `/assets/` que não existe também dá 404 (não recebe a página do site com cache longo).
- **Cabeçalhos de segurança:** `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: DENY`, `Permissions-Policy` (câmera, microfone e geolocalização desligados, pois o front não usa esses recursos) e `Content-Security-Policy`, que só deixa carregar scripts do próprio site, do login do Google e do SDK oficial `https://sdk.mercadopago.com/js/v2`; os campos seguros usam iframes de `https://secure-fields.mercadopago.com` e o fallback restrito a `https://api-static.mercadopago.com/secure-fields`. O SDK é iniciado com `advancedFraudPrevention: false`: o sinal antifraude avançado depende de nonce dinâmico para o widget e fica fora deste escopo de hospedagem estática; a CSP permanece sem scripts inline. O identificador de dispositivo é opcional e só é enviado se já existir um identificador válido. As imagens podem vir do próprio site, embutidas (`data:`, usadas no QR code do PIX e na assinatura gravada do contrato), de pré-visualização (`blob:`) e de endereços `https`.
- **Cache:** os arquivos de `/assets/` têm nome com hash, então recebem cache longo.
- **Branches:** só a `main` publica (Production Branch). Todas as outras branches, inclusive as `branch_*`, não geram deploy.

### O que ajustar na API e no Google

- **Railway (API):** os nomes das chaves são `Cors__Origens__0` (endereço do site, sem barra no fim) e `Autenticacao__Recuperacao__UrlPublicaFront` (endereço do site, em `https`). Os valores ficam só no painel do Railway.
- **Google (login):** adicione a origem do site em "Authorized JavaScript origins" do Client ID.

### Como conferir depois de publicar

1. Abra uma rota funda direto na barra de endereço (por exemplo, `/back-office/frota`). A página deve abrir, sem "página não encontrada".
2. Recarregue (F5) nessa mesma página. Deve continuar funcionando.
3. Entre com uma conta de teste. O login deve chegar à API sem erro de rede.
4. Abra o console do navegador (F12). Não deve haver erro de "Content Security Policy" nem erro de CORS nas telas testadas.

Esta seção descreve o que está no repositório. O front está publicado no Vercel a partir da branch `main`: https://locadora-veiculos-umber.vercel.app. Login, login com Google e pagamento no site também dependem da configuração da API e do Google descrita acima.

## Estrutura de pastas

```
frontend/
├── index.html               fontes (Inter e Material Symbols) e ponto de entrada
├── tailwind.config.js       design system (tokens de cor, tipografia, raio, sombra)
├── vite.config.ts           atalho "@/" → src/ e trava do build no Vercel (VITE_API_URL)
└── src/
    ├── main.tsx             QueryClientProvider → AvisoProvider → AutenticacaoProvider → RouterProvider
    ├── index.css            Tailwind + estilos base
    ├── api/                 um arquivo por módulo da API, com as funções tipadas (ex.: veiculos.ts, plataformaCompras.ts)
    │   ├── client.ts        instância única do Axios + interceptadores (token e ProblemDetails → ErroApi)
    │   └── README.md        regras de uso da API e das consultas
    ├── assets/              imagens da interface (ex.: foto de fundo da tela de acesso)
    ├── components/
    │   ├── ui/              componentes de base (lista em "Componentes de base") + index.ts
    │   │   └── aviso/       notificações: AvisoProvider e useAviso()
    │   ├── PaginaEsqueleto.tsx (componente sem uso nas rotas), CarregandoPagina.tsx, Logotipo.tsx, AvisoModoDesenvolvimento.tsx, TrilhaBackOffice.tsx (trilha do back office; prop `tom`: `acao` ou `oficina`)
    ├── features/            uma pasta por processo, com pages/ e hooks/ (algumas telas têm subpastas próprias)
    │   ├── clientes/        acesso/ (login), cadastro/, google/ (login com Google e vínculo), recuperacao/ (recuperação de senha), hooks/, pages/
    │   ├── locadoras/       cadastro/ (cadastro da locadora, telas 35 a 38), hooks/, pages/
    │   ├── frota/ reservas/ locacoes/ devolucao/
    │   ├── vendas/ financeiro/ manutencao/ seguros/
    │   ├── area-cliente/    telas "Minhas ..." do cliente
    │   ├── equipe/          tela Equipe (só ADMINISTRADOR)
    │   ├── configuracoes-cobrancas/  tela de cobranças extras (só ADMINISTRADOR)
    │   ├── visao-geral/     visão geral do back office
    │   └── plataforma/      área da equipe da plataforma: categorias/, locadoras/, usuarios/, alugueis/, vendas/, visao-geral/, compartilhado/
    ├── hooks/               useDebounce, useTituloDocumento
    ├── layouts/             LayoutPublico, LayoutBackOffice, LayoutAcesso (tela cheia do login)
    ├── lib/                 formatters.ts (formatação), validadores.ts, erros.ts, sessao.ts, ambiente.ts, queryClient.ts e um arquivo de mensagens por tela ou processo (mensagens.ts reexporta todos)
    ├── routes/              rotas.tsx, caminhos.ts, paginas.ts (lazy), RotaProtegida, RotaPorCargo, RotaPlataforma, PaginaNaoEncontrada, ErroInesperado, AcessoNegado
    │   └── autenticacao/    contexto de autenticação e permissões (useAutenticacao, usePermissoes)
    └── types/               api.ts (ProblemDetails, ErroApi, Pagina<T>), enums.ts, autenticacao.ts e um arquivo por módulo (ex.: reservas.ts, plataformaUsuarios.ts)
```

## Regras do projeto

- **Cores só por token** (`bg-preto`, `text-texto-secundario`, `bg-situacao-disponivel-fundo`...). A paleta
  padrão do Tailwind foi substituída: só existem os tokens do `tailwind.config.js`.
- **Espaçamento em grade de 8px**: prefira as classes pares (`2`, `4`, `6`, `8`...).
- **Formatação só por `@/lib/formatters`**: moeda, número, km, data, data e hora, CPF, placa
  (Mercosul e antiga), telefone e CEP. Nunca formate dentro do componente.
- **Mensagens fixas em `@/lib/mensagens`**, incluindo `MENSAGEM_ERRO_API_PADRAO`.
  Nunca mostre a mensagem técnica do backend.
- **API**: nenhum endpoint inventado. Cada módulo tem o seu `src/api/<modulo>.ts`, só com as rotas
  do contrato; as telas acessam a API **somente por hooks do TanStack Query**, nunca pelo Axios direto.
- **Erros da API** sempre chegam como `ErroApi { status, mensagem, erros? }`. A mensagem vem de
  `detail`, senão do primeiro item de `errors`, senão de `title`, senão de uma mensagem padrão
  (mensagens técnicas ou em inglês são descartadas; erro 500 sempre usa a genérica). Sem resposta =
  mensagem de falha de conexão, exceto tempo esgotado (mensagem própria) e cancelamento (mensagem
  própria). Exiba com `obterMensagemErro(erro)` (`@/lib/erros`).
- **Tipos**: toda prop, payload, estado e resposta tem `interface`/`type`. Proibido `any`
  (o lint acusa erro).
- **Textos** visíveis sempre em português do Brasil.

## Rotas

Versões mobile usam a **mesma rota** da versão desktop (layout responsivo).

| Caminho                                         | Página                        | Tarefa                | Acesso      |
| ----------------------------------------------- | ----------------------------- | --------------------- | ----------- |
| `/`                                             | InicioPagina                  | P3-FE-01              | pública     |
| `/entrar`                                       | AcessoPortalPagina            | P2-FE-01              | pública     |
| `/entrar/vincular-google`                       | VincularGooglePagina          | N3 (RF-51)            | pública     |
| `/recuperar-senha`                              | RecuperarSenhaPagina          | N1 (RF-49)            | pública     |
| `/redefinir-senha`                              | RedefinirSenhaPagina          | N1 (RF-49)            | pública     |
| `/cadastro`                                     | TipoContaPagina (escolha do tipo de conta, tela 35): cliente segue para `/cadastro/dados-pessoais`; locadora para `/cadastro/locadora/empresa` | P10-FE-01 e P10-FE-02 (telas 35 a 38) | pública     |
| `/cadastro/dados-pessoais`                      | CadastroDadosPessoaisPagina (etapa 1; dados só em memória no `ProvedorCadastro`) | P2-FE-02 | pública |
| `/cadastro/documentos`                          | CadastroDocumentosPagina (etapa 2, tela 21: CNH, endereço, senha e envio dos dois arquivos de documento) | P2-FE-02 e P2-FE-03 | pública |
| `/cadastro/locadora/empresa`                    | CadastroLocadoraEmpresaPagina (etapa 1 do cadastro de locadora; dados só em memória no `ProvedorCadastroLocadora`) | P10-FE-01 e P10-FE-02 (telas 35 a 38) | pública |
| `/cadastro/locadora/responsavel`                | CadastroLocadoraResponsavelPagina (etapa 2; só abre com os dados da etapa 1) | P10-FE-01 e P10-FE-02 (telas 35 a 38) | pública |
| `/cadastro/locadora/confirmacao`                | CadastroLocadoraConfirmacaoPagina (só abre com a conta criada na etapa 2) | P10-FE-01 e P10-FE-02 (telas 35 a 38) | pública |
| `/veiculos`                                     | ResultadosBuscaPagina         | P3-FE-02 (+ P3-FE-07) | pública     |
| `/veiculos/:veiculoId`                          | DetalheVeiculoPagina          | P3-FE-03              | pública     |
| `/seminovos`                                    | CatalogoSeminovosPagina       | P6-FE-01 (+ P6-FE-04) | pública     |
| `/seminovos/:veiculoId/proposta`                | PropostaCompraPagina          | P6-FE-02              | pública     |
| `/reservas/checkout/:veiculoId`                 | CheckoutReservaPagina         | P3-FE-04 (+ P3-FE-08) | cliente     |
| `/reservas/:reservaId/confirmacao`              | ConfirmacaoReservaPagina      | P3-FE-05              | cliente     |
| `/minhas-reservas`                              | MinhasReservasPagina          | T-FE-03 (+ T-FE-04)   | cliente     |
| `/minhas-locacoes`                              | MinhasLocacoesPagina          | T-FE-02               | cliente     |
| `/meus-pagamentos`                              | PagamentosFaturasPagina       | P7-FE-02              | cliente     |
| `/back-office`                                  | redireciona para `/back-office/visao-geral` | –             | funcionário |
| `/back-office/visao-geral`                      | VisaoGeralPagina              | P11-FE-01 (telas 39 e 40) | funcionário |
| `/back-office/frota`                            | PainelFrotaPagina             | P1-FE-01              | funcionário |
| `/back-office/frota/veiculos`                   | ListagemFrotaPagina           | P1-FE-02              | funcionário |
| `/back-office/frota/veiculos/novo`              | CadastroVeiculoPagina         | P1-FE-03              | GESTOR_FROTA ou ADMINISTRADOR (Z8) |
| `/back-office/frota/veiculos/:idVeiculo/editar` | CadastroVeiculoPagina (mesma página da criação) | P1-FE-03       | A edição do veículo é só para GESTOR_FROTA e ADMINISTRADOR. Os demais cargos abrem o mesmo cadastro em modo leitura, sem campos editáveis e sem envio; o servidor confere as gravações de novo. |
| `/back-office/clientes`                         | redireciona para `/back-office/clientes/verificacao` | – | funcionário |
| `/back-office/clientes/verificacao`             | VerificacaoCadastrosPagina    | P2-FE-04              | ATENDENTE ou ADMINISTRADOR |
| `/back-office/reservas`                         | PainelReservasPagina          | P3-FE-06              | funcionário |
| `/back-office/locacoes`                         | redireciona para `/back-office/locacoes/retirada` | –             | funcionário |
| `/back-office/locacoes/retirada`                | EntradaRetiradaPagina         | –                     | funcionário |
| `/back-office/locacoes/retirada/:reservaId`     | RetiradaVeiculoPagina         | P4-FE-01              | funcionário |
| `/back-office/locacoes/:locacaoId/vistoria`     | VistoriaAvariasPagina         | P4-FE-02              | funcionário |
| `/back-office/locacoes/:locacaoId/contrato`     | ContratoDigitalPagina         | P4-FE-03              | ATENDENTE ou ADMINISTRADOR |
| `/back-office/locacoes/:locacaoId/devolucao`    | CheckoutDevolucaoPagina       | P5-FE-01              | funcionário |
| `/back-office/vendas`                           | GestaoVendasPagina            | P6-FE-03              | VENDEDOR, ADMINISTRADOR e FINANCEIRO (operar: só VENDEDOR e ADMINISTRADOR) |
| `/back-office/financeiro`                       | PainelFinanceiroPagina        | P7-FE-01              | FINANCEIRO ou ADMINISTRADOR |
| `/back-office/manutencao`                       | ManutencaoFrotaPagina         | P8-FE-01              | GESTOR_FROTA ou ADMINISTRADOR |
| `/back-office/manutencao/custos-e-resultado`    | CustoResultadoFrotaPagina     | P8-FE-02              | GESTOR_FROTA ou ADMINISTRADOR |
| `/back-office/seguros`                          | GestaoSegurosPagina (com a lista de sinistros, tela 13) | P9-FE-01 | ADMINISTRATIVO, GESTOR_FROTA ou ADMINISTRADOR (Z7); criar e alterar apólice: GESTOR_FROTA ou ADMINISTRADOR |
| `/back-office/seguros/sinistros/:sinistroId`    | DetalheSinistroPagina         | P9-FE-02              | ADMINISTRATIVO, GESTOR_FROTA ou ADMINISTRADOR (Z7) |
| `/back-office/equipe`                           | EquipePagina                  | P10-FE-03             | ADMINISTRADOR |
| `/back-office/configuracoes/cobrancas-extras`   | ConfiguracoesCobrancasPagina  | P10-FE-03             | ADMINISTRADOR |
| `/back-office/plataforma`                       | redireciona para `/back-office/plataforma/categorias` | – | ADMINISTRADOR da equipe da plataforma (operadora e tipo AUTOVIA) (`RotaPlataforma`) |
| `/back-office/plataforma/visao-geral`           | VisaoGeralPlataformaPagina ("Visão da plataforma", só consulta) | – | ADMINISTRADOR da equipe da plataforma (operadora e tipo AUTOVIA) |
| `/back-office/plataforma/categorias`            | CategoriasPlataformaPagina (criar, editar, desativar, reativar e foto) | – | ADMINISTRADOR da equipe da plataforma (operadora e tipo AUTOVIA) |
| `/back-office/plataforma/locadoras`             | LocadorasPlataformaPagina (lista, detalhe, desativar e reativar) | – | ADMINISTRADOR da equipe da plataforma (operadora e tipo AUTOVIA) |
| `/back-office/plataforma/usuarios`              | redireciona para `/back-office/plataforma/usuarios/funcionarios` | – | ADMINISTRADOR da equipe da plataforma (operadora e tipo AUTOVIA) |
| `/back-office/plataforma/usuarios/funcionarios` | FuncionariosPlataformaPagina (lista aberta e busca por nome (3 letras ou mais), CPF completo ou e-mail completo; desativar e reativar acesso) | – | ADMINISTRADOR da equipe da plataforma (operadora e tipo AUTOVIA) |
| `/back-office/plataforma/usuarios/clientes`     | ClientesPlataformaPagina (só busca, por CPF completo ou e-mail completo; bloquear e desbloquear) | – | ADMINISTRADOR da equipe da plataforma (operadora e tipo AUTOVIA) |
| `/back-office/plataforma/alugueis`              | redireciona para `/back-office/plataforma/alugueis/reservas` | – | ADMINISTRADOR da equipe da plataforma (operadora e tipo AUTOVIA) |
| `/back-office/plataforma/alugueis/reservas`     | ReservasPlataformaPagina (só consulta) | – | ADMINISTRADOR da equipe da plataforma (operadora e tipo AUTOVIA) |
| `/back-office/plataforma/alugueis/locacoes`     | LocacoesPlataformaPagina (só consulta) | – | ADMINISTRADOR da equipe da plataforma (operadora e tipo AUTOVIA) |
| `/back-office/plataforma/vendas`                | redireciona para `/back-office/plataforma/vendas/seminovos` | – | ADMINISTRADOR da equipe da plataforma (operadora e tipo AUTOVIA) |
| `/back-office/plataforma/vendas/seminovos`      | VendasPlataformaPagina (só consulta) | – | ADMINISTRADOR da equipe da plataforma (operadora e tipo AUTOVIA) |
| `/back-office/plataforma/vendas/propostas`      | PropostasPlataformaPagina (só consulta) | – | ADMINISTRADOR da equipe da plataforma (operadora e tipo AUTOVIA) |
| qualquer outro                                  | PaginaNaoEncontrada (404)     | –                     | –           |

Os caminhos ficam em `src/routes/caminhos.ts` (`CAMINHOS`). Para montar um link com parâmetro:
`generatePath(CAMINHOS.detalheVeiculo, { veiculoId: String(id) })`.

## Equipe da plataforma nas telas do back office

A equipe da plataforma é o funcionário da empresa operadora com o tipo AUTOVIA, de qualquer cargo. O front sabe disso pelo
campo `equipeSuporteAutovia` da resposta do login, guardado na sessão: `usePermissoes` devolve `ehEquipeSuporte` e
`somenteConsulta`. Nas telas padrão (Clientes, Reservas, Locações, Vendas, Financeiro, Manutenção, Seguros, Frota, Visão
geral e Custo e resultado), a equipe vê os dados de todas as locadoras, só para consulta, com o filtro "Locadora" (a
primeira opção é "Todas as locadoras") e, nas listas, a coluna "Locadora" (`src/features/consulta-plataforma/`). O cargo
continua decidindo quais telas aparecem. As telas de operação (retirada, vistoria, contrato, devolução e detalhe do
sinistro) abrem em modo leitura. As listas de retiradas e devoluções do dia (Reservas e Locações) chegam cortadas em 200
itens, com o aviso "Mostrando os primeiros 200 itens. Use os filtros para ver o restante.". O servidor recusa qualquer
gravação da equipe com 403.

## Área da plataforma

**Quem vê:** só o funcionário com cargo ADMINISTRADOR da equipe da plataforma (empresa operadora e tipo AUTOVIA). A regra
fica em `podeVerPlataforma` (`src/features/plataforma/permissoes.ts`), que usa o `ehEquipeSuporte` e o cargo de
`usePermissoes` (`src/routes/autenticacao/usePermissoes.ts`). O menu mostra o grupo "Plataforma" só para ele
(`src/layouts/LayoutBackOffice.tsx`, `MODULOS_PLATAFORMA`). As rotas `/back-office/plataforma/...` passam pela guarda
`RotaPlataforma` (`src/routes/RotaPlataforma.tsx`), que mostra a tela de acesso negado para os outros. O servidor confere de
novo. Uma troca de tipo feita no banco só chega à tela depois que a pessoa sai e entra de novo.

**O que tem** (nomes do menu):

- **Visão da plataforma** (só consulta): indicadores das locadoras (locadoras, veículos, reservas,
  locações, vendas e propostas). Rótulos em `src/lib/mensagensPlataformaCompras.ts`.
- **Categorias**: cria, edita, desativa e reativa as categorias de veículo, e envia a foto da
  categoria (`src/features/plataforma/categorias/hooks/useCategoriasPlataforma.ts`,
  `useFotoCategoria.ts`).
- **Locadoras**: lista e detalhe de cada locadora, com desativar e reativar. A área não cria
  locadora: `src/api/plataformaLocadoras.ts` só lista, busca e muda a situação.
- **Usuários**: dois grupos (`src/api/plataformaUsuarios.ts`).
  - Funcionários das locadoras: lista aberta, com busca por nome (3 letras ou mais), CPF completo ou e-mail completo.
    Ação: desativar e reativar o acesso.
  - Clientes: só busca, por CPF completo ou e-mail completo (o servidor aceita só esses dois tipos em
    `PlataformaUsuarioService.cs`, no método `BuscarClientesAsync`). Ações: bloquear e desbloquear.
- **Aluguéis das locadoras**: reservas e locações (só consulta).
- **Vendas das locadoras**: vendas de seminovos e propostas de compra (só consulta).

**Só consulta:** todas as chamadas de `src/api/plataformaCompras.ts` são GET, e as telas de visão,
aluguéis e vendas não têm mutação.

## Componentes de base

Importe de `@/components/ui`. Todos aceitam `className` quando indicado.

| Componente | Props |
| --- | --- |
| **Botao** | `variante?: 'primario' \| 'secundario' \| 'contorno' \| 'fantasma' \| 'perigo'` (padrão `primario`), `tamanho?: 'pequeno' \| 'medio' \| 'grande'`, `carregando?`, `larguraTotal?`, `icone?` e `iconeDireita?` (nome Material Symbols), e todas as props de `<button>` (`type` padrão `button`). `forwardRef`. |
| **BotaoLink** | Mesmas props visuais do Botao + props de `Link` do React Router (`to`, `replace`, `state`...). |
| **Campo** | `rotulo: string`, `erro?`, `dica?`, `obrigatorio?` (mostra `*` e `aria-required`), `ocultarRotulo?`, `mascara?: (valor) => string` (ex.: `formatarCpf`), `variante?: 'padrao' \| 'portal' \| 'cadastro' \| 'cartao'` (visual; padrão `padrao`), `iconeInicial?` (ícone Material Symbols à esquerda, dentro do campo), `ocultarAsterisco?` (esconde só o `*` visual), `apoioRotulo?` (texto à direita do rótulo; abaixo de `sm` vai para a linha de baixo), `valido?` (ícone de conferido à direita; some se houver `erro`), `dicaIcone?` (ícone antes da `dica`), e todas as props de `<input>`. `forwardRef`, compatível com `register()`. |
| **CampoSenha** | Como o Campo (inclui `variante`), sem `type`, `mascara`, `apoioRotulo`, `valido` e `dicaIcone`: botão mostrar/ocultar a senha (`aria-pressed`, não envia o formulário). Use `autoComplete="current-password"` (login) ou `"new-password"` (cadastro). `acaoRotulo?` (ReactNode, opcional): ação na linha do rótulo, à direita, antes do campo no Tab (ex.: "Esqueci minha senha"); sem ela, o componente não muda. `forwardRef`, compatível com `register()`. |
| **Select** | `rotulo: string`, `opcoes: OpcaoSelect[]` (`{ valor, rotulo, desabilitada? }`), `erro?`, `dica?`, `obrigatorio?`, `ocultarRotulo?`, `opcaoVazia?: string \| false` (padrão "Selecione"), `variante?: 'padrao' \| 'cartao'` (visual; padrão `padrao`), e todas as props de `<select>`. `forwardRef`, compatível com `register()`. |
| **Tabela\<T\>** | `colunas: ColunaTabela<T>[]` (`{ chave, titulo, renderizar(item), alinhamento?, classe?, ocultarTitulo? }`), `dados: T[]`, `obterChave(item)`, `legenda: string` (para leitores de tela), `carregando?` (linhas de esqueleto), `linhasEsqueleto?` (padrão 5), `vazio?: ReactNode` (padrão `<EstadoVazio />`). |
| **Etiqueta** | `status: StatusDominio` (define texto e tom), `rotulo?`, `tom?`; ou etiqueta livre com `rotulo` + `tom: 'sucesso' \| 'pendente' \| 'perigo' \| 'neutro'`. Sempre exibe texto. |
| **Modal** | `aberto`, `aoFechar()`, `titulo`, `descricao?`, `children`, `rodape?`, `tamanho?: 'pequeno' \| 'medio' \| 'grande'`, `fecharAoClicarFora?` (padrão `true`), `fechamentoBloqueado?` (trava X, Esc e clique no fundo enquanto a ação roda; o fechamento nativo reabre o diálogo). `<dialog>` nativo: foco preso, Esc fecha, foco volta ao gatilho. |
| **Paginacao** | `pagina`, `tamanhoPagina`, `total` (do `Pagina<T>`), `aoMudarPagina(pagina)`, `desabilitada?`, `rotuloItens?` (padrão "registros"), `centro?` (ReactNode, no meio do rodapé, entre o resumo e os botões). Página começa em 1. |
| **EstadoVazio** | `titulo?` (padrão "Nenhum registro encontrado."), `descricao?`, `icone?`, `acao?: ReactNode`. |
| **EstadoErro** | `titulo?`, `mensagem?`, `aoTentarNovamente?()` (mostra "Tentar novamente"), `tentando?`. |
| **Esqueleto** | `className?` (tamanho e forma, ex.: `"h-4 w-32"`). |
| **Cartao** | `titulo?`, `descricao?`, `acoes?: ReactNode`, `children`, `semEspacamento?`, `className?`. |
| **Icone** | `nome` (Material Symbols), `tamanho?` (px, padrão 20), `preenchido?`, `rotulo?` (sem rótulo é decorativo), `className?`. |
| **AvisoProvider / useAviso()** | `useAviso()` devolve `sucesso(mensagem)` e `erro(mensagem)`. Erros com `role="alert"`; somem sozinhos (5 s sucesso, 8 s erro). |

Também disponíveis: `useAutenticacao()` (`usuario`, `autenticado`, `autenticacaoIgnorada`,
`entrar(token, usuario)`, `sair()`, `possuiPerfil(perfis)`), `useDebounce(valor, atrasoMs?)`
e `useTituloDocumento(titulo)`.

### Padrão para as telas

```tsx
const aviso = useAviso();
const consulta = useAlgo();                       // hook do TanStack Query em features/<processo>/hooks
if (consulta.isPending) return <Tabela carregando ... />;
if (consulta.isError) return <EstadoErro mensagem={obterMensagemErro(consulta.error)} aoTentarNovamente={() => consulta.refetch()} />;
// mutação: onSuccess → aviso.sucesso(...) + invalidateQueries; onError → aviso.erro(obterMensagemErro(erro))
```
