import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Botao, EstadoErro, EstadoVazio, Paginacao, useAviso } from '@/components/ui';
import { TrilhaBackOffice } from '@/components/TrilhaBackOffice';
import { CartoesResumoVendas } from '@/features/vendas/gestao/CartoesResumoVendas';
import { JanelaEfetivarVenda } from '@/features/vendas/gestao/JanelaEfetivarVenda';
import {
  ETAPAS,
  escreverFiltroNegociacoes,
  lerFiltroNegociacoes,
  OPCOES_LINHAS_POR_PAGINA,
} from '@/features/vendas/gestao/regrasGestaoVendas';
import { TabelaNegociacoes } from '@/features/vendas/gestao/TabelaNegociacoes';
import {
  useAlterarDocumentacaoVenda,
  useEfetivarVenda,
  useNegociacoes,
  useResumoNegociacoes,
} from '@/features/vendas/hooks/useGestaoVendas';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { obterMensagemErro } from '@/lib/erros';
import {
  GESTAO_VENDAS_ERRO_LISTA,
  GESTAO_VENDAS_FILTRO_ETAPA,
  GESTAO_VENDAS_FILTRO_TODAS,
  GESTAO_VENDAS_LINHAS_POR_PAGINA,
  GESTAO_VENDAS_RODAPE_ITENS,
  GESTAO_VENDAS_SUBTITULO,
  GESTAO_VENDAS_SUCESSO_DOCUMENTACAO,
  GESTAO_VENDAS_SUCESSO_EFETIVAR,
  GESTAO_VENDAS_TITULO,
  GESTAO_VENDAS_TITULO_DOCUMENTO,
  GESTAO_VENDAS_TRILHA,
  GESTAO_VENDAS_VAZIO_FILTRO_TITULO,
  GESTAO_VENDAS_VAZIO_TEXTO,
  GESTAO_VENDAS_VAZIO_TITULO,
  GESTAO_VENDAS_VER_TODAS,
  ROTULO_ETAPA,
} from '@/lib/mensagensGestaoVendas';
import type { EtapaNegociacao, FiltroNegociacoes, Negociacao, StatusDocumentacaoVenda } from '@/types/gestaoVendas';

/** Seletor "Linhas por página" do rodapé. */
function LinhasPorPagina({ valor, aoMudar }: { valor: number; aoMudar: (linhas: number) => void }) {
  return (
    <label className="flex items-center gap-2 text-corpo-denso text-texto-suave">
      {GESTAO_VENDAS_LINHAS_POR_PAGINA}
      <select
        value={valor}
        onChange={(evento) => aoMudar(Number(evento.target.value))}
        className="h-8 rounded-md border border-borda bg-branco px-2 text-corpo-denso text-texto focus:outline-none focus:ring-2 focus:ring-orange"
      >
        {OPCOES_LINHAS_POR_PAGINA.map((opcao) => (
          <option key={opcao} value={opcao}>
            {opcao}
          </option>
        ))}
      </select>
    </label>
  );
}

/**
 * P6-FE-03 · Gestão de vendas e negociações (RF-29), no back office, desenho 17_back_office_vendas_e_negocia_es. Trilha,
 * título, cartões em linha, filtro de etapa, tabela paginada no servidor com "Linhas por página", efetivação da venda a
 * partir da proposta (P6-BE-03) e avanço do estágio da documentação (P6-BE-04), que aparece na hora na etapa da linha.
 *
 * Fora do desenho por não existirem no sistema: busca rápida do topo e pátio, selo "Q4 Operacional", "Exportar
 * Relatório", "Nova Venda / Proposta" (a venda nasce da proposta do cliente), busca por cliente/CPF/modelo, filtros de
 * vendedor, pagamento e mês, e o "Status Pátio" do rodapé.
 */
export default function GestaoVendasPagina() {
  useTituloDocumento(GESTAO_VENDAS_TITULO_DOCUMENTO);
  const aviso = useAviso();
  const [parametros, setParametros] = useSearchParams();
  const chaveEndereco = parametros.toString();
  const filtro = useMemo(() => lerFiltroNegociacoes(new URLSearchParams(chaveEndereco)), [chaveEndereco]);

  const consulta = useNegociacoes(filtro);
  const resumo = useResumoNegociacoes();
  const efetivacao = useEfetivarVenda();
  const documentacao = useAlterarDocumentacaoVenda();

  const [emEfetivacao, setEmEfetivacao] = useState<Negociacao | null>(null);
  const [avancandoVenda, setAvancandoVenda] = useState<number | null>(null);

  function irPara(novo: FiltroNegociacoes) {
    setParametros(escreverFiltroNegociacoes(novo));
  }

  function mudarEtapa(valor: string) {
    const etapa = valor === '' ? undefined : (valor as EtapaNegociacao);
    irPara({ pagina: 1, tamanhoPagina: filtro.tamanhoPagina, etapa });
  }

  function abrirEfetivacao(negociacao: Negociacao) {
    efetivacao.reset();
    setEmEfetivacao(negociacao);
  }

  function avancarDocumentacao(idVenda: number, proximo: Exclude<StatusDocumentacaoVenda, 'PENDENTE'>) {
    setAvancandoVenda(idVenda);
    documentacao.mutate(
      { idVenda, statusDocumentacao: proximo },
      {
        onSuccess: () => aviso.sucesso(GESTAO_VENDAS_SUCESSO_DOCUMENTACAO),
        onError: (erro) => aviso.erro(obterMensagemErro(erro)),
        onSettled: () => setAvancandoVenda(null),
      },
    );
  }

  const dados = consulta.data;
  const vazio =
    filtro.etapa === undefined ? (
      <EstadoVazio icone="sell" titulo={GESTAO_VENDAS_VAZIO_TITULO} descricao={GESTAO_VENDAS_VAZIO_TEXTO} />
    ) : (
      <EstadoVazio
        icone="search_off"
        titulo={GESTAO_VENDAS_VAZIO_FILTRO_TITULO}
        acao={
          <Botao variante="contorno" onClick={() => mudarEtapa('')}>
            {GESTAO_VENDAS_VER_TODAS}
          </Botao>
        }
      />
    );

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <TrilhaBackOffice itens={GESTAO_VENDAS_TRILHA} />
        <h1 className="text-titulo font-bold text-navy">{GESTAO_VENDAS_TITULO}</h1>
        <p className="max-w-3xl text-corpo text-texto-suave">{GESTAO_VENDAS_SUBTITULO}</p>
      </header>

      <CartoesResumoVendas resumo={resumo.data} carregando={resumo.isPending} />

      <section className="flex flex-wrap items-end gap-4 rounded-cartao bg-branco p-4 shadow-cartao">
        <label className="flex flex-col gap-1 text-corpo-denso font-medium text-navy">
          {GESTAO_VENDAS_FILTRO_ETAPA}
          <select
            value={filtro.etapa ?? ''}
            onChange={(evento) => mudarEtapa(evento.target.value)}
            className="h-10 min-w-56 rounded-lg border border-borda bg-branco px-3 text-corpo-denso text-texto focus:outline-none focus:ring-2 focus:ring-orange"
            data-testid="filtro-etapa"
          >
            <option value="">{GESTAO_VENDAS_FILTRO_TODAS}</option>
            {ETAPAS.map((etapa) => (
              <option key={etapa} value={etapa}>
                {ROTULO_ETAPA[etapa]}
              </option>
            ))}
          </select>
        </label>
      </section>

      <section className="overflow-hidden rounded-cartao bg-branco shadow-cartao">
        {consulta.isError && !dados ? (
          <EstadoErro
            titulo={GESTAO_VENDAS_ERRO_LISTA}
            mensagem={obterMensagemErro(consulta.error)}
            aoTentarNovamente={() => void consulta.refetch()}
            tentando={consulta.isFetching}
          />
        ) : (
          <>
            <div className={consulta.isPlaceholderData ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
              <TabelaNegociacoes
                itens={dados?.itens ?? []}
                carregando={consulta.isPending}
                vazio={vazio}
                avancandoVenda={avancandoVenda}
                aoEfetivar={abrirEfetivacao}
                aoAvancarDocumentacao={avancarDocumentacao}
              />
            </div>
            {dados && dados.total > 0 && (
              <div className="border-t border-borda">
                <Paginacao
                  pagina={dados.pagina}
                  tamanhoPagina={dados.tamanhoPagina}
                  total={dados.total}
                  aoMudarPagina={(pagina) => irPara({ ...filtro, pagina })}
                  desabilitada={consulta.isFetching}
                  rotuloItens={GESTAO_VENDAS_RODAPE_ITENS}
                  complemento={<LinhasPorPagina valor={filtro.tamanhoPagina} aoMudar={(linhas) => irPara({ ...filtro, pagina: 1, tamanhoPagina: linhas })} />}
                />
              </div>
            )}
          </>
        )}
      </section>

      <JanelaEfetivarVenda
        negociacao={emEfetivacao}
        enviando={efetivacao.isPending}
        erro={efetivacao.error}
        aoFechar={() => setEmEfetivacao(null)}
        aoConfirmar={(requisicao) =>
          efetivacao.mutate(requisicao, {
            onSuccess: () => {
              setEmEfetivacao(null);
              aviso.sucesso(GESTAO_VENDAS_SUCESSO_EFETIVAR);
            },
          })
        }
      />
    </div>
  );
}
