import type { ReactNode } from 'react';
import { Botao, EstadoErro, EstadoVazio, Paginacao } from '@/components/ui';
import { FiltroHistoricoReservas } from '@/features/area-cliente/reservas/componentes/FiltroHistoricoReservas';
import { ListaHistoricoReservas } from '@/features/area-cliente/reservas/componentes/ListaHistoricoReservas';
import type { EstadoListaReservas } from '@/features/area-cliente/reservas/estadoLista';
import { TAMANHO_PAGINA_HISTORICO } from '@/features/area-cliente/reservas/parametrosReservas';
import { obterMensagemErro } from '@/lib/erros';
import {
  MENSAGEM_RESERVAS_BUSCA_VAZIA_TITULO,
  MENSAGEM_RESERVAS_ERRO_ATUALIZACAO,
  MENSAGEM_RESERVAS_ERRO_TITULO,
  MENSAGEM_RESERVAS_HISTORICO_DESCRICAO,
  MENSAGEM_RESERVAS_HISTORICO_TITULO,
  MENSAGEM_RESERVAS_LIMPAR_BUSCA,
  MENSAGEM_RESERVAS_RODAPE_ITENS,
  MENSAGEM_RESERVAS_VAZIO_HISTORICO_DESCRICAO,
  MENSAGEM_RESERVAS_VAZIO_HISTORICO_TITULO,
} from '@/lib/mensagens';

export interface PainelHistoricoReservasProps {
  estado: EstadoListaReservas;
  pagina: number;
  aoMudarPagina: (pagina: number) => void;
  /** Texto digitado agora na busca. */
  buscaDigitada: string;
  /** Busca que está valendo na consulta (vazia quando não há busca). */
  buscaAplicada: string;
  aoMudarBusca: (texto: string) => void;
  aoEnviarBusca: () => void;
  aoLimparBusca: () => void;
  aoFalharFotoCapa?: () => void;
}

/**
 * Aba Histórico de locações: título e descrição, busca por código ou modelo ao lado, a lista (tabela a partir de md),
 * a paginação de 10 em 10 e os estados de carregando, vazio, vazio com busca e erro. Erro com dado já na tela mantém o
 * dado e avisa.
 */
export function PainelHistoricoReservas({
  estado,
  pagina,
  aoMudarPagina,
  buscaDigitada,
  buscaAplicada,
  aoMudarBusca,
  aoEnviarBusca,
  aoLimparBusca,
  aoFalharFotoCapa,
}: PainelHistoricoReservasProps) {
  const { dados, carregando, erro, atualizando, aoTentarNovamente } = estado;

  let conteudo: ReactNode;
  if (erro && !dados) {
    conteudo = (
      <EstadoErro
        titulo={MENSAGEM_RESERVAS_ERRO_TITULO}
        mensagem={obterMensagemErro(erro)}
        aoTentarNovamente={aoTentarNovamente}
        tentando={atualizando}
      />
    );
  } else if (carregando) {
    conteudo = <ListaHistoricoReservas itens={[]} carregando />;
  } else if (!dados || dados.total === 0) {
    const buscando = buscaAplicada !== '';
    conteudo = (
      <EstadoVazio
        titulo={buscando ? MENSAGEM_RESERVAS_BUSCA_VAZIA_TITULO : MENSAGEM_RESERVAS_VAZIO_HISTORICO_TITULO}
        descricao={buscando ? undefined : MENSAGEM_RESERVAS_VAZIO_HISTORICO_DESCRICAO}
        acao={
          buscando ? (
            <Botao variante="contorno" onClick={aoLimparBusca}>
              {MENSAGEM_RESERVAS_LIMPAR_BUSCA}
            </Botao>
          ) : undefined
        }
      />
    );
  } else {
    conteudo = (
      <>
        {erro ? (
          <p role="alert" className="bg-situacao-pendente-fundo px-4 py-3 text-corpo-denso text-situacao-pendente-texto">
            {MENSAGEM_RESERVAS_ERRO_ATUALIZACAO}
          </p>
        ) : null}
        <ListaHistoricoReservas itens={dados.itens} carregando={false} aoFalharFotoCapa={aoFalharFotoCapa} />
        <div className="border-t border-linha bg-cinza-faixa">
          <Paginacao
            pagina={pagina}
            tamanhoPagina={TAMANHO_PAGINA_HISTORICO}
            total={dados.total}
            aoMudarPagina={aoMudarPagina}
            desabilitada={atualizando}
            rotuloItens={MENSAGEM_RESERVAS_RODAPE_ITENS}
          />
        </div>
      </>
    );
  }

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h2 className="text-titulo-secao text-preto">{MENSAGEM_RESERVAS_HISTORICO_TITULO}</h2>
          <p className="text-texto-secundario">{MENSAGEM_RESERVAS_HISTORICO_DESCRICAO}</p>
        </div>
        <FiltroHistoricoReservas valor={buscaDigitada} aoMudar={aoMudarBusca} aoEnviar={aoEnviarBusca} />
      </div>
      <div aria-busy={carregando || atualizando} className="overflow-hidden rounded-painel border border-linha bg-branco">
        {conteudo}
      </div>
    </section>
  );
}
