import { useEffect, useRef, useState } from 'react';
import { Botao, Cartao, Etiqueta, Paginacao, Tabela, type ColunaTabela } from '@/components/ui';
import { formatarMoeda, VALOR_AUSENTE } from '@/lib/formatters';
import { obterMensagemErro } from '@/lib/erros';
import { MENSAGENS_MULTAS_LOCACAO as M } from '@/lib/mensagensMultasLocacao';
import { usePermissoes } from '@/routes/autenticacao/usePermissoes';
import type { ContextoDevolucao } from '@/types/devolucao';
import type { MultaLocacao } from '@/types/multasLocacao';
import { useMultasLocacao } from '../hooks/useMultasLocacao';
import {
  caixaConfirmacaoMultasVisivel,
  confirmarConsultaMultas,
  podeCancelarConfirmacaoMultas,
  podeConfirmarConsultaMultas,
  proximoEstadoCaixaMultas,
  type EstadoCaixaMultas,
  type TravaConfirmacaoMultas,
} from '../regras/regrasMultasLocacao';
import { CaixaConfirmacaoMultas } from './CaixaConfirmacaoMultas';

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

interface ConteudoMultasProps extends BlocoMultasLocacaoProps {
  /** Equipe da plataforma (só consulta): vê o histórico, mas não consulta o provedor. */
  somenteConsulta: boolean;
}

export function BlocoMultasLocacao(props: BlocoMultasLocacaoProps) {
  const { cargo, somenteConsulta } = usePermissoes();
  if (cargo !== 'ATENDENTE' && cargo !== 'ADMINISTRADOR') return null;
  return <ConteudoMultas key={props.contexto.locacao.idLocacao} {...props} somenteConsulta={somenteConsulta} />;
}

function ConteudoMultas({ contexto, atualizando, somenteConsulta }: ConteudoMultasProps) {
  const [pagina, definirPagina] = useState(1);
  // A caixa fica aberta durante a consulta e fecha quando ela termina (com sucesso ou erro).
  const [caixa, definirCaixa] = useState<EstadoCaixaMultas>('fechada');
  const botaoConsultarRef = useRef<HTMLButtonElement>(null);
  const travaConfirmacao = useRef<TravaConfirmacaoMultas>({ emCurso: false });
  // Ao fechar a caixa (cancelar ou fim da consulta), o foco volta ao botão de consultar: senão o teclado cai no início da página.
  const voltarFocoRef = useRef(false);
  const aberta = contexto.locacao.status === 'EM_ANDAMENTO' || contexto.locacao.status === 'ATRASADA';
  const temSaida = contexto.comparacao?.saida.tipo === 'SAIDA';
  const habilitada = aberta && temSaida;
  const { historico, consulta, consultar } = useMultasLocacao(contexto.locacao.idLocacao, pagina, habilitada && !atualizando);
  const resultado = consulta.data;
  const dados = historico.data;
  const ocupada = consulta.isPending || atualizando;
  const caixaVisivel = caixaConfirmacaoMultasVisivel({ aberta: caixa !== 'fechada', habilitada });
  const consultandoCaixa = caixa === 'consultando';
  const podeConfirmar = podeConfirmarConsultaMultas({ habilitada, ocupada });
  const podeCancelar = podeCancelarConfirmacaoMultas({ consultando: consultandoCaixa });
  const contextoCaixa = { habilitada, ocupada };

  // O foco só volta quando o botão de consultar pode receber foco (desabilitado, a marca espera ele ficar habilitado).
  useEffect(() => {
    if (caixa === 'fechada' && !ocupada && voltarFocoRef.current) {
      voltarFocoRef.current = false;
      botaoConsultarRef.current?.focus();
    }
  }, [caixa, ocupada]);

  function abrirConfirmacao() {
    definirCaixa(estado => proximoEstadoCaixaMultas(estado, 'abrir', contextoCaixa));
  }

  function cancelarConfirmacao() {
    const proximo = proximoEstadoCaixaMultas(caixa, 'cancelar', contextoCaixa);
    if (proximo === caixa) return;
    voltarFocoRef.current = true;
    definirCaixa(proximo);
  }

  // A trava fica numa ref: dois cliques antes do próximo render passam pela mesma trava, e só o primeiro inicia a consulta.
  function confirmarConsulta() {
    if (!podeConfirmar) return;
    void confirmarConsultaMultas(travaConfirmacao.current, {
      consultar,
      aoIniciar: () => definirCaixa(estado => proximoEstadoCaixaMultas(estado, 'confirmar', contextoCaixa)),
      aoTerminar: () => {
        voltarFocoRef.current = true;
        definirCaixa(estado => proximoEstadoCaixaMultas(estado, 'consultaTerminou', contextoCaixa));
      },
    });
  }

  return (
    <Cartao titulo={M.titulo} descricao={M.descricao}>
      <div className="space-y-4" aria-busy={consulta.isPending || historico.isFetching}>
        <p className="text-corpo-denso text-texto-suave">{M.periodo}</p>
        {habilitada && !somenteConsulta ? (
          <>
            <Botao ref={botaoConsultarRef} variante="contorno" carregando={consulta.isPending} disabled={ocupada} onClick={abrirConfirmacao}>
              {consulta.isPending ? M.consultando : M.consultar}
            </Botao>
            {caixaVisivel && (
              <CaixaConfirmacaoMultas podeConfirmar={podeConfirmar} podeCancelar={podeCancelar} consultando={consultandoCaixa} aoConfirmar={confirmarConsulta} aoCancelar={cancelarConfirmacao} />
            )}
          </>
        ) : somenteConsulta && aberta ? null : <p className="text-corpo-denso">{aberta ? M.semSaida : M.somenteHistorico}</p>}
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
            {dados.itens.length === 0 ? <output className="block">{dados.total === 0 ? M.vazio : M.paginaVazia}</output> : (
              <>
                <Tabela colunas={colunas} dados={dados.itens} obterChave={multa => multa.idCobranca} legenda={M.titulo} />
                <p className="font-semibold text-navy">{M.subtotal}: {formatarMoeda(dados.itens.reduce((total, multa) => total + multa.valor, 0))}</p>
                <p className="text-corpo-denso text-texto-suave">{M.notaSubtotal}</p>
              </>
            )}
            {/* Sem multa nenhuma, o aviso de vazio basta; com multas em outra página, a paginação segue para a pessoa voltar. */}
            {dados.total > 0 && (
              <Paginacao pagina={dados.pagina} tamanhoPagina={dados.tamanhoPagina} total={dados.total} aoMudarPagina={definirPagina} desabilitada={ocupada || historico.isFetching} rotuloItens={M.rotuloItens} />
            )}
          </>
        )}
      </div>
    </Cartao>
  );
}
