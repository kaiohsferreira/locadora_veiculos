import { useEffect, useRef, useState } from 'react';
import { Botao, Etiqueta, Paginacao, Tabela, type ColunaTabela } from '@/components/ui';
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

/** Multas de trânsito da locação (protótipo BoDevolucao.html, seção "Multas de trânsito"). Só ATENDENTE e ADMINISTRADOR. */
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
    <section aria-labelledby="titulo-multas" aria-busy={consulta.isPending || historico.isFetching} className="flex flex-col gap-4 border-t border-linha pt-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id="titulo-multas" className="text-titulo-secao text-preto">{M.titulo}</h2>
          <p className="text-apoio-leitura text-texto-secundario">{M.descricao}</p>
        </div>
        {habilitada && !somenteConsulta && (
          <Botao ref={botaoConsultarRef} variante="secundario" carregando={consulta.isPending} disabled={ocupada} onClick={abrirConfirmacao}>
            {consulta.isPending ? M.consultando : M.consultar}
          </Botao>
        )}
      </div>
      <p className="text-corpo-denso text-texto-secundario">{M.periodo}</p>
      {habilitada && !somenteConsulta ? (
        caixaVisivel && (
          <CaixaConfirmacaoMultas podeConfirmar={podeConfirmar} podeCancelar={podeCancelar} consultando={consultandoCaixa} aoConfirmar={confirmarConsulta} aoCancelar={cancelarConfirmacao} />
        )
      ) : somenteConsulta && aberta ? null : <p className="text-corpo-denso text-texto-apoio-escuro">{aberta ? M.semSaida : M.somenteHistorico}</p>}
      {consulta.isError && <p role="alert" className="text-corpo-denso text-erro-texto">{M.falhaConsulta} {obterMensagemErro(consulta.error)}</p>}
      {resultado && (
        <div aria-live="polite" aria-atomic="true" className="flex flex-col gap-2 rounded-bloco bg-cinza-claro p-4 text-corpo-denso text-preto">
          {resultado.simulacao && <Etiqueta rotulo={M.simulacao} tom="pendente" />}
          <p>{M.contexto(resultado.placa, resultado.inicioStr, resultado.fimStr)}</p>
          <p>{M.resumo(resultado.quantidadeConsultada, resultado.quantidadeLancada, resultado.quantidadeJaLancada)}</p>
          <p>{M.totalLancado(resultado.totalLancadoStr)}</p>
        </div>
      )}
      {historico.isPending && <output className="block text-corpo-denso text-texto-secundario">{M.carregando}</output>}
      {historico.isError && (
        <div className="flex flex-col items-start gap-2">
          <p role="alert" className="text-corpo-denso text-erro-texto">{M.falhaHistorico} {obterMensagemErro(historico.error)}</p>
          <Botao variante="contorno" disabled={ocupada} carregando={historico.isFetching} onClick={() => { void historico.refetch(); }}>{M.atualizar}</Botao>
        </div>
      )}
      {dados && !historico.isError && (
        <>
          {dados.itens.length === 0 ? (
            <p className="flex items-start gap-2 rounded-bloco bg-cinza-medio p-3 text-apoio-leitura text-texto-apoio-escuro">
              {dados.total === 0 ? M.vazio : M.paginaVazia}
            </p>
          ) : (
            <>
              <Tabela colunas={colunas} dados={dados.itens} obterChave={multa => multa.idCobranca} legenda={M.titulo} />
              <p className="font-semibold text-preto">{M.subtotal}: {formatarMoeda(dados.itens.reduce((total, multa) => total + multa.valor, 0))}</p>
              <p className="text-corpo-denso text-texto-secundario">{M.notaSubtotal}</p>
            </>
          )}
          {/* Sem multa nenhuma, o aviso de vazio basta; com multas em outra página, a paginação segue para a pessoa voltar. */}
          {dados.total > 0 && (
            <Paginacao pagina={dados.pagina} tamanhoPagina={dados.tamanhoPagina} total={dados.total} aoMudarPagina={definirPagina} desabilitada={ocupada || historico.isFetching} rotuloItens={M.rotuloItens} />
          )}
        </>
      )}
    </section>
  );
}
