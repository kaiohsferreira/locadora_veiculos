/** Textos fixos do detalhe do sinistro (P9-FE-02, desenho 07). Erros do servidor chegam prontos (ErroApi). */
export const SINISTRO_TITULO_DOCUMENTO = 'Detalhe do sinistro';
export const SINISTRO_SUBTITULO = 'Acompanhamento da regulação do sinistro junto à seguradora, com a linha do tempo das mudanças.';
export const SINISTRO_TRILHA_BASE: readonly string[] = ['Operações', 'Seguros e sinistros'];

export const SINISTRO_BOTAO_ATUALIZAR_ETAPA = 'Atualizar Etapa do Sinistro';
export const SINISTRO_BOTAO_SINCRONIZAR = 'Atualizar com a seguradora';
export const SINISTRO_SUCESSO_ETAPA = 'Etapa do sinistro atualizada.';
export const SINISTRO_SUCESSO_SINCRONIZAR = 'Sinistro atualizado com a seguradora.';
export const SINISTRO_ENCERRADO = 'Sinistro encerrado: não há próxima etapa.';

export const SINISTRO_FAIXA_VEICULO = 'Veículo afetado';
export const SINISTRO_FAIXA_SEGURADORA = 'Cia. seguradora';
export const SINISTRO_FAIXA_PROTOCOLO = 'Protocolo do sinistro';
export const SINISTRO_FAIXA_LOCACAO = 'Locação de origem';
export const SINISTRO_SEM_APOLICE = 'Sem apólice vinculada';
export const SINISTRO_SEM_PROTOCOLO = 'Aguardando a seguradora';
export const SINISTRO_SEM_LOCACAO = 'Sem locação vinculada';

export const SINISTRO_TITULO_PROGRESSO = 'Progresso da Regulação';
export const SINISTRO_ETAPA_ATUAL = 'Atual';
export const SINISTRO_TITULO_DADOS = 'Dados Detalhados da Ocorrência';
export const SINISTRO_DADOS_DATA = 'Data da ocorrência';
export const SINISTRO_DADOS_TIPO = 'Tipo';
export const SINISTRO_DADOS_PREJUIZO = 'Valor estimado do prejuízo';
export const SINISTRO_DADOS_DESCRICAO = 'Narrativa do sinistro';
export const SINISTRO_SEM_DESCRICAO = 'Sem descrição informada.';
export const SINISTRO_SEM_PREJUIZO = 'Não informado';

export const SINISTRO_TITULO_HISTORICO = 'Histórico de Atualizações do Sinistro';
export const SINISTRO_HISTORICO_VAZIO = 'Nenhuma mudança registrada ainda.';
export const SINISTRO_ORIGEM_FUNCIONARIO = 'Funcionário';
export const SINISTRO_ORIGEM_SEGURADORA = 'Seguradora';
export const SINISTRO_HISTORICO_ABERTURA = 'Sinistro aberto';

export const SINISTRO_JANELA_TITULO = 'Atualizar etapa do sinistro';
export const SINISTRO_JANELA_STATUS = 'Nova etapa';
export const SINISTRO_JANELA_OBSERVACAO = 'Observação (opcional)';
export const SINISTRO_JANELA_OBSERVACAO_EXEMPLO = 'Ex.: Vistoria pericial concluída, aguardando o orçamento.';
export const SINISTRO_JANELA_CANCELAR = 'Cancelar';
export const SINISTRO_JANELA_CONFIRMAR = 'Atualizar etapa';
export const SINISTRO_ERRO_OBSERVACAO = 'A observação deve ter no máximo 500 caracteres.';

export const SINISTRO_NAO_ENCONTRADO_TITULO = 'Sinistro não encontrado';
export const SINISTRO_NAO_ENCONTRADO_TEXTO = 'Ele não existe ou é de outra locadora.';
export const SINISTRO_VOLTAR_SEGUROS = 'Voltar aos seguros';

/** "Aberto → Em análise" (mudança de um registro da linha do tempo). */
export function textoMudanca(anterior: string | null, novo: string): string {
  return anterior === null ? `${SINISTRO_HISTORICO_ABERTURA}: ${novo}` : `${anterior} → ${novo}`;
}

/** "Etapa 2 de 4". */
export function textoEtapaDe(atual: number, total: number): string {
  return `Etapa ${atual} de ${total}`;
}
