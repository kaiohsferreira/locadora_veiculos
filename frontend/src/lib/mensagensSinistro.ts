/** Textos fixos do detalhe do sinistro (P9-FE-02, desenho 07) e da lista de sinistros (tela 13). Erros do servidor chegam prontos (ErroApi). */
export const SINISTRO_TITULO_DOCUMENTO = 'Detalhe do sinistro';
export const SINISTRO_SUBTITULO = 'Acompanhamento da regulação do sinistro junto à seguradora, com a linha do tempo das mudanças.';
export const SINISTRO_TRILHA_BASE: readonly string[] = ['Operações', 'Seguros e sinistros'];

export const SINISTRO_BOTAO_ATUALIZAR_ETAPA = 'Atualizar etapa do sinistro';
export const SINISTRO_BOTAO_SINCRONIZAR = 'Atualizar com a seguradora';
export const SINISTRO_SUCESSO_ETAPA = 'Etapa do sinistro atualizada.';
export const SINISTRO_SUCESSO_SINCRONIZAR = 'Sinistro atualizado com a seguradora.';
export const SINISTRO_ENCERRADO = 'Sinistro encerrado: não há próxima etapa.';

/** Título da página e último item da trilha: "Sinistro #SIN-2026-0892". */
export function textoTituloSinistro(codigo: string): string {
  return `Sinistro #${codigo}`;
}

export const SINISTRO_FAIXA_VEICULO = 'Veículo afetado';
export const SINISTRO_FAIXA_SEGURADORA = 'Cia. seguradora';
export const SINISTRO_FAIXA_PROTOCOLO = 'Protocolo do sinistro';
export const SINISTRO_FAIXA_LOCACAO = 'Locação de origem';
export const SINISTRO_SEM_APOLICE = 'Sem apólice vinculada';
export const SINISTRO_SEM_PROTOCOLO = 'Aguardando a seguradora';
export const SINISTRO_SEM_LOCACAO = 'Sem locação vinculada';
export const SINISTRO_ROTULO_PLACA = 'Placa';

/** "Apólice #0531.02.894120" (faixa do topo). */
export function textoApolice(numero: string): string {
  return `Apólice #${numero}`;
}

/** "Abertura: 16/11/2026 às 14:35" (faixa do topo; a data já vem formatada). */
export function textoAbertura(dataHora: string): string {
  return `Abertura: ${dataHora}`;
}

/** "Locação #89" (faixa do topo). */
export function textoLocacao(idLocacao: number): string {
  return `Locação #${idLocacao}`;
}

/** "Cliente: João Pereira" (faixa do topo). */
export function textoCliente(nome: string): string {
  return `Cliente: ${nome}`;
}

export const SINISTRO_TITULO_PROGRESSO = 'Progresso da regulação';
export const SINISTRO_ETAPA_REGISTRO = 'Registro da ocorrência';
export const SINISTRO_ETAPA_ANALISE = 'Análise da seguradora';
export const SINISTRO_ETAPA_APROVACAO = 'Aprovação e reparo';
export const SINISTRO_ETAPA_NEGATIVA = 'Negativa da seguradora';
export const SINISTRO_ETAPA_ENCERRAMENTO = 'Encerramento';

/** Frases das etapas que ainda não aconteceram (N6, aprovadas pelo Kaio em 30/11/2026); só aparecem na etapa pendente. */
export const SINISTRO_ETAPA_AGUARDANDO_ANALISE = 'Aguardando a análise da seguradora.';
export const SINISTRO_ETAPA_AGUARDANDO_APROVACAO = 'Aguardando autorização de reparo e liberação de ordem de fornecimento de peças originais.';
export const SINISTRO_ETAPA_AGUARDANDO_ENCERRAMENTO = 'Reparo finalizado na concessionária credenciada, franquia apurada e liberação para frota ativa.';

/** "Por Carlos Mendes" (autor de uma etapa já cumprida). */
export function textoEtapaPor(autor: string): string {
  return `Por ${autor}`;
}

/** "Em andamento desde 17/11/2026 10:00" (etapa atual). */
export function textoEmAndamentoDesde(dataHora: string): string {
  return `Em andamento desde ${dataHora}`;
}

export const SINISTRO_TITULO_COBERTURA = 'Dados da cobertura contratada';
export const SINISTRO_COBERTURA_TIPO = 'Tipo de cobertura';
export const SINISTRO_COBERTURA_INICIO = 'Início da vigência';
export const SINISTRO_COBERTURA_FIM = 'Fim da vigência';
export const SINISTRO_COBERTURA_SEM_TEXTO = 'Cobertura não informada';
export const SINISTRO_COBERTURA_ERRO = 'Não foi possível carregar a cobertura da apólice agora.';

export const SINISTRO_TITULO_DADOS = 'Dados detalhados da ocorrência';
export const SINISTRO_DADOS_DATA = 'Data da ocorrência';
export const SINISTRO_DADOS_TIPO = 'Tipo';
export const SINISTRO_DADOS_DESCRICAO = 'Narrativa circunstanciada do sinistro';
export const SINISTRO_SEM_DESCRICAO = 'Sem descrição informada.';

export const SINISTRO_TITULO_PREJUIZO = 'Demonstrativo financeiro do prejuízo';
export const SINISTRO_PREJUIZO_TOTAL = 'Valor total do prejuízo';
export const SINISTRO_SEM_PREJUIZO = 'Não informado';
/** Texto embaixo do valor do prejuízo, só quando há valor (N8, aprovado pelo Kaio em 30/11/2026). */
export const SINISTRO_PREJUIZO_ESTIMADO = 'Valor estimado informado na abertura do sinistro';

export const SINISTRO_TITULO_HISTORICO = 'Histórico de atualizações do sinistro';
export const SINISTRO_HISTORICO_VAZIO = 'Nenhuma mudança registrada ainda.';
export const SINISTRO_ORIGEM_FUNCIONARIO = 'Funcionário';
export const SINISTRO_HISTORICO_ABERTURA = 'Sinistro aberto';

export const SINISTRO_JANELA_TITULO = 'Atualizar etapa do sinistro';
export const SINISTRO_JANELA_STATUS = 'Nova etapa';
export const SINISTRO_JANELA_OBSERVACAO = 'Observação (opcional)';
export const SINISTRO_JANELA_OBSERVACAO_EXEMPLO = 'Ex.: Vistoria pericial concluída, aguardando o orçamento.';
export const SINISTRO_JANELA_CANCELAR = 'Cancelar';
export const SINISTRO_JANELA_CONFIRMAR = 'Atualizar etapa';
export const SINISTRO_ERRO_OBSERVACAO = 'A observação deve ter no máximo 500 caracteres.';
export const SINISTRO_ERRO_ETAPA = 'Escolha uma etapa permitida.';

export const SINISTRO_NAO_ENCONTRADO_TITULO = 'Sinistro não encontrado';
export const SINISTRO_NAO_ENCONTRADO_TEXTO = 'Ele não existe ou é de outra locadora.';
export const SINISTRO_VOLTAR_PARA_SEGUROS = 'Voltar para seguros';
/** Nome acessível da trilha da faixa preta (o nome é lido por leitor de tela; não aparece na tela). */
export const SINISTRO_ROTULO_TRILHA = 'Trilha de navegação';

/** Lista de sinistros na gestão de seguros (tela 13). */
export const SINISTROS_TITULO_LISTA = 'Sinistros registrados';
export const SINISTROS_LEGENDA_TABELA = 'Sinistros da locadora';
export const SINISTROS_COLUNA_CODIGO = 'Código';
export const SINISTROS_COLUNA_VEICULO = 'Veículo';
export const SINISTROS_COLUNA_DATA = 'Data da ocorrência';
export const SINISTROS_COLUNA_TIPO = 'Tipo';
export const SINISTROS_COLUNA_STATUS = 'Status';
export const SINISTROS_COLUNA_DETALHE = 'Detalhe';
export const SINISTROS_VER_DETALHE = 'Ver detalhe';
export const SINISTROS_VAZIO_TITULO = 'Nenhum sinistro registrado.';
export const SINISTROS_ERRO_TITULO = 'Não foi possível carregar os sinistros.';
export const SINISTROS_ITENS_POR_PAGINA = 'Itens por página:';
export const SINISTROS_RODAPE_ITENS = 'sinistros';

/** Texto de acessibilidade do link da linha: "Ver detalhe do sinistro SIN-2026-0892". */
export function textoVerDetalheSinistro(codigo: string): string {
  return `${SINISTROS_VER_DETALHE} do sinistro ${codigo}`;
}

/** Selo com o total: "1 sinistro" ou "3 sinistros". */
export function textoQuantidadeSinistros(total: number): string {
  return total === 1 ? '1 sinistro' : `${total} sinistros`;
}

/** "De Aberto para Em análise" (mudança de um registro do histórico); o primeiro registro é "Sinistro aberto". */
export function textoMudanca(anterior: string | null, novo: string): string {
  return anterior === null ? SINISTRO_HISTORICO_ABERTURA : `De ${anterior} para ${novo}`;
}

/** "Etapa 2 de 4". */
export function textoEtapaDe(atual: number, total: number): string {
  return `Etapa ${atual} de ${total}`;
}

/** Pílula do cabeçalho da ocorrência (N7, aprovada em 30/11/2026): "Sinistro: Colisão". */
export function textoPilulaTipo(rotulo: string): string {
  return `Sinistro: ${rotulo}`;
}
