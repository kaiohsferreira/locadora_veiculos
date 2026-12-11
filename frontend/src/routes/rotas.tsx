import { createBrowserRouter, Navigate, type RouteObject } from 'react-router-dom';
import { LayoutAcesso } from '@/layouts/LayoutAcesso';
import { LayoutBackOffice } from '@/layouts/LayoutBackOffice';
import { LayoutPublico } from '@/layouts/LayoutPublico';
import { ProvedorCadastro } from '@/features/clientes/cadastro/ProvedorCadastro';
import { ExigirCadastroConcluido } from '@/features/locadoras/cadastro/ExigirCadastroConcluido';
import { ExigirDadosEmpresa } from '@/features/locadoras/cadastro/ExigirDadosEmpresa';
import { ProvedorCadastroLocadora } from '@/features/locadoras/cadastro/ProvedorCadastroLocadora';
import { ProvedorFiltrosFrota } from '@/features/frota/listagem/ProvedorFiltrosFrota';
import LayoutUsuariosPlataforma from '@/features/plataforma/usuarios/pages/LayoutUsuariosPlataforma';
import LayoutAlugueisPlataforma from '@/features/plataforma/alugueis/pages/LayoutAlugueisPlataforma';
import LayoutVendasPlataforma from '@/features/plataforma/vendas/pages/LayoutVendasPlataforma';
import { CARGOS_OPERAR_MANUTENCAO } from '@/features/manutencao/permissoes';
import { CARGOS_VER_PAINEL_FINANCEIRO } from '@/features/financeiro/permissoes';
import { CARGOS_VER_VENDAS } from '@/features/vendas/permissoes';
import { CARGOS_CADASTRAR_E_EDITAR_VEICULO } from '@/features/frota/permissoes';
import { CARGOS_CONTRATO_LOCACAO } from '@/features/locacoes/contrato/permissoesContrato';
import { CARGOS_VER_SEGUROS } from '@/features/seguros/permissoes';
import { CAMINHOS } from './caminhos';
import { ErroInesperado } from './ErroInesperado';
import { PaginaNaoEncontrada } from './PaginaNaoEncontrada';
import {
  AcessoPortalPagina,
  CadastroDadosPessoaisPagina,
  CadastroDocumentosPagina,
  CadastroVeiculoPagina,
  CatalogoSeminovosPagina,
  CategoriasPlataformaPagina,
  VisaoGeralPlataformaPagina,
  CheckoutDevolucaoPagina,
  CadastroLocadoraConfirmacaoPagina,
  CadastroLocadoraEmpresaPagina,
  CadastroLocadoraResponsavelPagina,
  CheckoutReservaPagina,
  ConfirmacaoReservaPagina,
  ContratoDigitalPagina,
  CustoResultadoFrotaPagina,
  DetalheSinistroPagina,
  DetalheVeiculoPagina,
  EquipePagina,
  ConfiguracoesCobrancasPagina,
  GestaoSegurosPagina,
  GestaoVendasPagina,
  InicioPagina,
  ListagemFrotaPagina,
  ClientesPlataformaPagina,
  FuncionariosPlataformaPagina,
  LocacoesPlataformaPagina,
  PropostasPlataformaPagina,
  VendasPlataformaPagina,
  LocadorasPlataformaPagina,
  ReservasPlataformaPagina,
  ManutencaoFrotaPagina,
  MinhasLocacoesPagina,
  MinhasReservasPagina,
  PagamentosFaturasPagina,
  PainelFinanceiroPagina,
  PainelFrotaPagina,
  PainelReservasPagina,
  PropostaCompraPagina,
  RecuperarSenhaPagina,
  RedefinirSenhaPagina,
  ResultadosBuscaPagina,
  EntradaRetiradaPagina,
  RetiradaVeiculoPagina,
  TipoContaPagina,
  VerificacaoCadastrosPagina,
  VincularGooglePagina,
  VisaoGeralPagina,
  VistoriaAvariasPagina,
} from './paginas';
import { RotaPlataforma } from './RotaPlataforma';
import { RotaPorCargo } from './RotaPorCargo';
import { RotaProtegida } from './RotaProtegida';
import { RotaSomenteLocadora } from './RotaSomenteLocadora';

/** Todas as rotas da aplicação. Os caminhos vêm de `CAMINHOS` (fonte única). */
export const rotas: RouteObject[] = [
  {
    // Telas sobre a garagem (acesso, recuperação de senha e vínculo com o Google): tela cheia, sem menu do topo nem
    // rodapé do site (layout próprio). Movidas para cá em 11/12/2026 (antes estavam no LayoutPublico).
    element: <LayoutAcesso />,
    errorElement: <ErroInesperado />,
    children: [
      { path: CAMINHOS.entrar, element: <AcessoPortalPagina /> },
      { path: CAMINHOS.vincularGoogle, element: <VincularGooglePagina /> },
      { path: CAMINHOS.recuperarSenha, element: <RecuperarSenhaPagina /> },
      { path: CAMINHOS.redefinirSenha, element: <RedefinirSenhaPagina /> },
    ],
  },
  {
    path: CAMINHOS.inicio,
    element: <LayoutPublico />,
    errorElement: <ErroInesperado />,
    children: [
      // Públicas
      { index: true, element: <InicioPagina /> },
      // Escolha do tipo de conta (tela 35): cliente segue para o cadastro do cliente; locadora para a etapa 1.
      { path: CAMINHOS.cadastro, element: <TipoContaPagina /> },
      {
        // Rota-pai sem caminho: guarda em memória os dados das duas telas do cadastro do cliente (sem a senha).
        element: <ProvedorCadastro />,
        children: [
          { path: CAMINHOS.cadastroDadosPessoais, element: <CadastroDadosPessoaisPagina /> },
          { path: CAMINHOS.cadastroDocumentos, element: <CadastroDocumentosPagina /> },
        ],
      },
      {
        // Rota-pai sem caminho: guarda em memória os dados da empresa entre as etapas (sem a senha).
        // As etapas 2 e 3 exigem os dados da etapa 1 (sem eles, voltam para a 1); a 3 exige também a conta criada.
        element: <ProvedorCadastroLocadora />,
        children: [
          { path: CAMINHOS.cadastroLocadoraEmpresa, element: <CadastroLocadoraEmpresaPagina /> },
          {
            element: <ExigirDadosEmpresa />,
            children: [
              { path: CAMINHOS.cadastroLocadoraResponsavel, element: <CadastroLocadoraResponsavelPagina /> },
              {
                // A confirmação só abre com a conta criada no envio da etapa 2 em memória.
                element: <ExigirCadastroConcluido />,
                children: [{ path: CAMINHOS.cadastroLocadoraConfirmacao, element: <CadastroLocadoraConfirmacaoPagina /> }],
              },
            ],
          },
        ],
      },
      { path: CAMINHOS.resultadosBusca, element: <ResultadosBuscaPagina /> },
      { path: CAMINHOS.detalheVeiculo, element: <DetalheVeiculoPagina /> },
      { path: CAMINHOS.seminovos, element: <CatalogoSeminovosPagina /> },
      { path: CAMINHOS.propostaCompra, element: <PropostaCompraPagina /> },

      // Área do cliente (perfil cliente)
      {
        element: <RotaProtegida perfisPermitidos={['cliente']} />,
        children: [
          { path: CAMINHOS.checkoutReserva, element: <CheckoutReservaPagina /> },
          { path: CAMINHOS.confirmacaoReserva, element: <ConfirmacaoReservaPagina /> },
          { path: CAMINHOS.minhasReservas, element: <MinhasReservasPagina /> },
          { path: CAMINHOS.minhasLocacoes, element: <MinhasLocacoesPagina /> },
          { path: CAMINHOS.meusPagamentos, element: <PagamentosFaturasPagina /> },
        ],
      },

      { path: '*', element: <PaginaNaoEncontrada /> },
    ],
  },
  {
    // Back office (perfil funcionário)
    path: CAMINHOS.backOffice,
    element: <RotaProtegida perfisPermitidos={['funcionario']} />,
    errorElement: <ErroInesperado />,
    children: [
      {
        element: <LayoutBackOffice />,
        children: [
          // Entrada do back office: a visão geral (P11-FE-01).
          { index: true, element: <Navigate to={CAMINHOS.visaoGeral} replace /> },

          // Visão geral (P11-FE-01: telas 39 e 40)
          { path: CAMINHOS.visaoGeral, element: <VisaoGeralPagina /> },

          // Frota: Painel (11) e Lista (12) dividem os filtros numa rota-pai sem caminho; novo veículo e edição ficam fora.
          {
            element: <ProvedorFiltrosFrota />,
            children: [
              { path: CAMINHOS.frota, element: <PainelFrotaPagina /> },
              { path: CAMINHOS.frotaVeiculos, element: <ListagemFrotaPagina /> },
            ],
          },
          // Novo veículo: só GESTOR_FROTA e ADMINISTRADOR (Z8), e nunca para a equipe da plataforma (que só consulta).
          // O servidor confere de novo.
          {
            element: <RotaSomenteLocadora />,
            children: [
              {
                element: <RotaPorCargo cargosPermitidos={CARGOS_CADASTRAR_E_EDITAR_VEICULO} />,
                children: [{ path: CAMINHOS.frotaNovoVeiculo, element: <CadastroVeiculoPagina /> }],
              },
            ],
          },
          // Edição: qualquer funcionário (lote 4). Quem não cadastra nem edita vê o veículo em modo leitura, dentro da própria
          // página; o servidor confere cada chamada de escrita.
          { path: CAMINHOS.frotaEditarVeiculo, element: <CadastroVeiculoPagina /> },

          // Clientes: verificação de cadastros só para ATENDENTE e ADMINISTRADOR (o servidor também confere a política).
          { path: CAMINHOS.clientes, element: <Navigate to={CAMINHOS.verificacaoCadastros} replace /> },
          {
            element: <RotaPorCargo cargosPermitidos={['ATENDENTE', 'ADMINISTRADOR']} />,
            children: [{ path: CAMINHOS.verificacaoCadastros, element: <VerificacaoCadastrosPagina /> }],
          },

          // Reservas: o painel P3-FE-06 (do Lucas, semana 4). Locações: o item do menu abre a página de entrada da retirada
          // (até o painel de reservas existir como tela 15 própria); o redirecionamento segue o molde de CAMINHOS.clientes.
          { path: CAMINHOS.reservas, element: <PainelReservasPagina /> },
          { path: CAMINHOS.locacoes, element: <Navigate to={CAMINHOS.retiradas} replace /> },
          { path: CAMINHOS.retiradas, element: <EntradaRetiradaPagina /> },
          { path: CAMINHOS.retiradaVeiculo, element: <RetiradaVeiculoPagina /> },
          // Contrato (tela 08): emitir e assinar só ATENDENTE e ADMINISTRADOR (D6). O servidor confere de novo.
          {
            element: <RotaPorCargo cargosPermitidos={CARGOS_CONTRATO_LOCACAO} />,
            children: [{ path: CAMINHOS.contratoLocacao, element: <ContratoDigitalPagina /> }],
          },
          // Vistoria (tela 19) e devolução (tela 06): abertas a qualquer funcionário (sem cargo nesta rota). A devolução
          // esconde a apuração e o botão Encerrar para cargo sem permissão, e o servidor confere cada ação.
          { path: CAMINHOS.vistoriaLocacao, element: <VistoriaAvariasPagina /> },
          { path: CAMINHOS.devolucaoLocacao, element: <CheckoutDevolucaoPagina /> },

          // Vendas (tela 17): ver só VENDEDOR, ADMINISTRADOR e FINANCEIRO; operar fica nos botões (decisão M1). O servidor confere de novo.
          {
            element: <RotaPorCargo cargosPermitidos={CARGOS_VER_VENDAS} />,
            children: [{ path: CAMINHOS.vendas, element: <GestaoVendasPagina /> }],
          },

          // Financeiro: painel (tela 09) só FINANCEIRO e ADMINISTRADOR. O servidor confere de novo (política Financeiro).
          {
            element: <RotaPorCargo cargosPermitidos={CARGOS_VER_PAINEL_FINANCEIRO} />,
            children: [{ path: CAMINHOS.financeiro, element: <PainelFinanceiroPagina /> }],
          },

          // Manutenção: abrir e encerrar ordem só GESTOR_FROTA e ADMINISTRADOR (P13). O servidor confere de novo.
          // A tela 10 (custos e resultado, lote 4) segue os mesmos cargos. O servidor confere de novo; o faturamento só vem para quem vê valores.
          {
            element: <RotaPorCargo cargosPermitidos={CARGOS_OPERAR_MANUTENCAO} />,
            children: [
              { path: CAMINHOS.manutencao, element: <ManutencaoFrotaPagina /> },
              { path: CAMINHOS.custoResultadoFrota, element: <CustoResultadoFrotaPagina /> },
            ],
          },

          // Seguros (Z7): ver apólices e sinistros só ADMINISTRATIVO, GESTOR_FROTA e ADMINISTRADOR. Criar e alterar apólice
          // fica nos botões da tela. O servidor confere de novo.
          {
            element: <RotaPorCargo cargosPermitidos={CARGOS_VER_SEGUROS} />,
            children: [
              { path: CAMINHOS.seguros, element: <GestaoSegurosPagina /> },
              { path: CAMINHOS.detalheSinistro, element: <DetalheSinistroPagina /> },
            ],
          },

          // Administração: só ADMINISTRADOR. O menu esconde o item, mas o servidor é a autoridade (P10-FE-03).
          {
            element: <RotaPorCargo cargosPermitidos={['ADMINISTRADOR']} />,
            children: [
              { path: CAMINHOS.equipe, element: <EquipePagina /> },
              { path: CAMINHOS.configuracoesCobrancasExtras, element: <ConfiguracoesCobrancasPagina /> },
            ],
          },

          // Plataforma (área do administrador geral, parte 1): só ADMINISTRADOR da empresa operadora. O menu esconde o
          // grupo, e a guarda RotaPlataforma mostra acesso negado; o servidor é a autoridade (política Operadora).
          {
            element: <RotaPlataforma />,
            children: [
              { path: CAMINHOS.plataforma, element: <Navigate to={CAMINHOS.plataformaCategorias} replace /> },
              { path: CAMINHOS.plataformaVisaoGeral, element: <VisaoGeralPlataformaPagina /> },
              { path: CAMINHOS.plataformaCategorias, element: <CategoriasPlataformaPagina /> },
              { path: CAMINHOS.plataformaLocadoras, element: <LocadorasPlataformaPagina /> },
              { path: CAMINHOS.plataformaUsuarios, element: <Navigate to={CAMINHOS.plataformaUsuariosFuncionarios} replace /> },
              {
                // Rota pai sem caminho: as abas ficam no layout, e a página troca dentro dele (o foco da aba não se perde).
                element: <LayoutUsuariosPlataforma />,
                children: [
                  { path: CAMINHOS.plataformaUsuariosFuncionarios, element: <FuncionariosPlataformaPagina /> },
                  { path: CAMINHOS.plataformaUsuariosClientes, element: <ClientesPlataformaPagina /> },
                ],
              },
              { path: CAMINHOS.plataformaAlugueis, element: <Navigate to={CAMINHOS.plataformaAlugueisReservas} replace /> },
              {
                // Rota pai sem caminho: as abas de aluguéis ficam no layout; a página troca dentro dele.
                element: <LayoutAlugueisPlataforma />,
                children: [
                  { path: CAMINHOS.plataformaAlugueisReservas, element: <ReservasPlataformaPagina /> },
                  { path: CAMINHOS.plataformaAlugueisLocacoes, element: <LocacoesPlataformaPagina /> },
                ],
              },
              { path: CAMINHOS.plataformaVendas, element: <Navigate to={CAMINHOS.plataformaVendasSeminovos} replace /> },
              {
                // Rota pai sem caminho: as abas de vendas ficam no layout; a página troca dentro dele.
                element: <LayoutVendasPlataforma />,
                children: [
                  { path: CAMINHOS.plataformaVendasSeminovos, element: <VendasPlataformaPagina /> },
                  { path: CAMINHOS.plataformaVendasPropostas, element: <PropostasPlataformaPagina /> },
                ],
              },
            ],
          },

          { path: '*', element: <PaginaNaoEncontrada /> },
        ],
      },
    ],
  },
];

/** Roteador da aplicação (React Router v6, já com os comportamentos da v7 ativados). */
export const router = createBrowserRouter(rotas, {
  future: {
    v7_relativeSplatPath: true,
    v7_fetcherPersist: true,
    v7_normalizeFormMethod: true,
    v7_partialHydration: true,
    v7_skipActionErrorRevalidation: true,
  },
});
