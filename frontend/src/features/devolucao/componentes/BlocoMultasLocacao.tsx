import { useState } from 'react';
import { Botao, Cartao, Etiqueta, Paginacao, Tabela, type ColunaTabela } from '@/components/ui';
import { formatarMoeda, VALOR_AUSENTE } from '@/lib/formatters';
import { obterMensagemErro } from '@/lib/erros';
import { MENSAGENS_MULTAS_LOCACAO as M } from '@/lib/mensagensMultasLocacao';
import { usePermissoes } from '@/routes/autenticacao/usePermissoes';
import type { ContextoDevolucao } from '@/types/devolucao';
import type { MultaLocacao } from '@/types/multasLocacao';
import { useMultasLocacao } from '../hooks/useMultasLocacao';

export interface BlocoMultasLocacaoProps {
  contexto: ContextoDevolucao;
  atualizando: boolean;
}

const colunas: readonly ColunaTabela<MultaLocacao>[] = [
  { chave: 'data', titulo: M.data, renderizar: multa => multa.dataHoraInfracaoStr ?? VALOR_AUSENTE },
  { chave: 'codigo', titulo: M.codigo, renderizar: multa => multa.codigoInfracao ?? VALOR_AUSENTE },
  { chave: 'descricao', titulo: M.descricaoColuna, renderizar: multa => multa.descricao },
  {
    chave: 'origem', titulo: M.origem, renderizar: multa => (
      <div className="flex flex-col items-start gap-1">
        {multa.simulacao === true && <Etiqueta rotulo={M.simulacao} tom="pendente" />}
        <span>{multa.provedor && multa.ambiente ? M.consultaTransito : M.legado}</span>
      </div>
    ),
  },
  { chave: 'valor', titulo: M.valor, alinhamento: 'direita', classe: 'whitespace-nowrap', renderizar: multa => multa.valorStr },
  { chave: 'lancamento', titulo: M.lancamento, renderizar: multa => multa.dataLancamentoStr },
];

export function BlocoMultasLocacao(props: BlocoMultasLocacaoProps) {
  const { cargo } = usePermissoes();
  if (cargo !== 'ATENDENTE' && cargo !== 'ADMINISTRADOR') return null;
  return <ConteudoMultas key={props.contexto.locacao.idLocacao} {...props} />;
}

function ConteudoMultas({ contexto, atualizando }: BlocoMultasLocacaoProps) {
  const [pagina, definirPagina] = useState(1);
  const aberta = contexto.locacao.status === 'EM_ANDAMENTO' || contexto.locacao.status === 'ATRASADA';
  const temSaida = contexto.comparacao?.saida.tipo === 'SAIDA';
  const habilitada = aberta && temSaida;
  const { historico, consulta, consultar } = useMultasLocacao(contexto.locacao.idLocacao, pagina, habilitada && !atualizando);
  const resultado = consulta.data;
  const dados = historico.data;
  const ocupada = consulta.isPending || atualizando;

  return (
    <Cartao titulo={M.titulo} descricao={M.descricao}>
      <div className="space-y-4" aria-busy={consulta.isPending || historico.isFetching}>
        <p className="text-corpo-denso text-texto-suave">{M.periodo}</p>
        {habilitada ? (
          <Botao variante="contorno" carregando={consulta.isPending} disabled={ocupada} onClick={() => { void consultar(); }}>
            {consulta.isPending ? M.consultando : M.consultar}
          </Botao>
        ) : <p className="text-corpo-denso">{aberta ? M.semSaida : M.somenteHistorico}</p>}
        {consulta.isError && <p role="alert" className="text-corpo-denso text-status-perigo">{M.falhaConsulta} {obterMensagemErro(consulta.error)}</p>}
        {resultado && (
          <div aria-live="polite" aria-atomic="true" className="space-y-2 rounded-md bg-offwhite p-4 text-corpo-denso">
            {resultado.simulacao && <Etiqueta rotulo={M.simulacao} tom="pendente" />}
            <p>{M.contexto(resultado.placa, resultado.inicioStr, resultado.fimStr)}</p>
            <p>{M.resumo(resultado.quantidadeConsultada, resultado.quantidadeLancada, resultado.quantidadeJaLancada)}</p>
            <p>{M.totalLancado(resultado.totalLancadoStr)}</p>
          </div>
        )}
        {historico.isPending && <output className="block">{M.carregando}</output>}
        {historico.isError && (
          <div className="space-y-2">
            <p role="alert" className="text-corpo-denso text-status-perigo">{M.falhaHistorico} {obterMensagemErro(historico.error)}</p>
            <Botao variante="contorno" disabled={ocupada} carregando={historico.isFetching} onClick={() => { void historico.refetch(); }}>{M.atualizar}</Botao>
          </div>
        )}
        {dados && !historico.isError && (
          <>
            {dados.itens.length === 0 ? <output className="block">{M.vazio}</output> : (
              <>
                <Tabela colunas={colunas} dados={dados.itens} obterChave={multa => multa.idCobranca} legenda={M.titulo} />
                <p className="font-semibold text-navy">{M.subtotal}: {formatarMoeda(dados.itens.reduce((total, multa) => total + multa.valor, 0))}</p>
                <p className="text-corpo-denso text-texto-suave">{M.notaSubtotal}</p>
              </>
            )}
            <Paginacao pagina={dados.pagina} tamanhoPagina={dados.tamanhoPagina} total={dados.total} aoMudarPagina={definirPagina} desabilitada={ocupada || historico.isFetching} rotuloItens="multas" />
          </>
        )}
      </div>
    </Cartao>
  );
}
