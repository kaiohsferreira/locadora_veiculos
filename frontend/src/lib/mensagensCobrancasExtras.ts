export const MENSAGENS_COBRANCAS_EXTRAS = {
  inteiro: 'Informe um inteiro entre 0 e 2.147.483.647.',
  valor: 'Informe um valor maior que zero, até 99.999.999,99, com no máximo duas casas decimais.',
  modo: 'Selecione uma opção.',
  invalido: 'Confira os campos obrigatórios da política de cobranças extras.',
  configConflito: 'Não foi possível salvar. A versão pode ter mudado ou já existe política para esta categoria. Suas alterações foram preservadas. Recarregue os dados para conferir antes de salvar novamente.',
  salvo: 'Política de cobranças extras salva.',
  desativado: 'Política de cobranças extras desativada.',
  /** Linha no cartão da apuração registrada, quando houve pagamento lançado. Proposta de contrato: aprovado pelo Kaio em 24/11/2026. */
  pagamentoLancado: (idPagamento: number) => `Pagamento nº ${idPagamento} lançado para o cliente.`,

  // Tela de políticas (redesenho v2, BoCobrancas): textos da lista e do painel de edição.
  tituloPagina: 'Políticas de cobranças extras',
  descricaoPagina:
    'Defina as regras da locadora por categoria de veículo. Alterações geram uma nova versão; apurações já registradas preservam a política utilizada.',
  botaoNova: 'Nova política',
  secaoLista: 'Políticas cadastradas',
  filtroRotulo: 'Filtrar por categoria',
  filtroTodas: 'Todas as categorias',
  listaVazia: 'Nenhuma política cadastrada para este filtro.',
  colunaCategoria: 'Categoria',
  colunaKm: 'Km excedente',
  colunaFranquia: 'Franquia',
  colunaTanque: 'Tanque completo',
  colunaTolerancia: 'Tolerância',
  colunaAtraso: 'Valor do atraso',
  colunaVersao: 'Versão',
  /** Nome do botão de cada categoria na lista (acessível: diz a ação e a categoria). */
  editarDaCategoria: (categoria: string) => `Editar política de ${categoria}`,
  franquiaTotal: 'no total',
  franquiaDiaria: 'por diária prevista',
  /** Valor do atraso por unidade: "R$ 20,00 por hora" ou "R$ 20,00 por diária". */
  atrasoPorHora: 'por hora',
  atrasoPorDiaria: 'por diária',
  /** Linha de apoio da versão: "desde 01/12/2026". */
  versaoDesde: (data: string) => `desde ${data}`,
  notaSemPolitica: 'Categoria sem política ativa não gera cobrança extra na devolução.',
  asideVazio: 'Selecione uma política na lista para editá-la, ou crie uma nova.',
  asideNova: 'Nova política',
  asideEditar: 'Editar política',
  chipVersao: (versao: number) => `Versão ${versao}`,
  /** Frase do painel de edição: a próxima versão é a atual + 1. */
  resumoNovaVersao: (categoria: string, versao: number) =>
    `${categoria}. Ao salvar, a política passa para a versão ${versao + 1}.`,
  salvarNovaVersao: 'Salvar nova versão',
  salvarPolitica: 'Salvar política',
  cancelarEdicao: 'Cancelar edição',
  botaoEditar: 'Editar',
  botaoDesativar: 'Desativar',
  desativarTitulo: 'Confirmar desativação',
  desativarPergunta: (categoria: string) =>
    `Desativar a política de ${categoria}? Novas apurações exigirão uma política ativa. Apurações existentes serão preservadas.`,
  desativarConfirmar: 'Confirmar desativação',
  desativarCancelar: 'Cancelar desativação',
  /** Título do painel quando nenhuma política está aberta (recebe o foco ao cancelar ou concluir). */
  asideVazioTitulo: 'Painel da política',

  // Formulário da política (FormularioConfiguracaoCobrancas).
  formAriaLabel: 'Política de cobranças extras',
  formLegenda: 'Parâmetros da política',
  formIntro:
    'Tarifas definidas pela locadora por categoria. A franquia diária usa as diárias previstas da locação, de 24 horas arredondadas para cima, sem incluir atraso. O combustível usa o preço de um tanque completo. A tolerância é descontada antes das unidades de atraso.',
  formErroCategorias: 'Não foi possível carregar as categorias.',
  formRecarregarCategorias: 'Recarregar categorias',
  formCategoria: 'Categoria',
  formBaseFranquia: 'Base da franquia',
  formBaseFranquiaTotal: 'Total da locação',
  formBaseFranquiaDiaria: 'Por diária prevista (24 horas)',
  formFranquiaKm: 'Franquia de km',
  formValorKm: 'Valor por km excedente (R$)',
  formTanque: 'Preço de um tanque completo (R$)',
  formTolerancia: 'Tolerância de atraso (minutos)',
  formUnidadeAtraso: 'Unidade de atraso',
  formUnidadeHora: 'Hora',
  formUnidadeDiaria: 'Diária de 24 horas',
  formFracionamento: 'Fracionamento de atraso',
  formFracionamentoProporcional: 'Proporcional',
  formFracionamentoIniciada: 'Unidade iniciada',
  formValorUnidade: 'Valor por unidade de atraso (R$)',
  formValorUnidadeDica: 'Aceita vírgula e até duas casas decimais.',
  formBaseAvarias: 'Base de cálculo das avarias',
  formBaseAvariasEstimativa: 'Estimativas das novas avarias da vistoria',
  formAvariasNota:
    'Ao selecionar estimativas da vistoria, a locadora autoriza essa base para as novas avarias. Os valores permanecem identificados como estimados.',
  formRecarregarDados: 'Recarregar e descartar alterações',
} as const;

