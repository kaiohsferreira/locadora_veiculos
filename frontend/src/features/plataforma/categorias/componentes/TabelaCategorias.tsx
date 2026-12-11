import type { ReactNode } from 'react';
import { Etiqueta, Tabela, type ColunaTabela } from '@/components/ui';
import { BotaoAcaoDeLinha } from '@/features/plataforma/compartilhado/BotaoAcaoDeLinha';
import { formatarNumero, VALOR_AUSENTE } from '@/lib/formatters';
import {
  mensagemPlataformaAcaoCategoria,
  MENSAGEM_PLATAFORMA_ACAO_DESATIVAR,
  MENSAGEM_PLATAFORMA_ACAO_EDITAR,
  MENSAGEM_PLATAFORMA_ACAO_REATIVAR,
  MENSAGEM_PLATAFORMA_COLUNA_ACOES,
  MENSAGEM_PLATAFORMA_COLUNA_DESCRICAO,
  MENSAGEM_PLATAFORMA_COLUNA_NOME,
  MENSAGEM_PLATAFORMA_COLUNA_SITUACAO,
  MENSAGEM_PLATAFORMA_COLUNA_VEICULOS,
  MENSAGEM_PLATAFORMA_ETIQUETA_ATIVA,
  MENSAGEM_PLATAFORMA_ETIQUETA_DESATIVADA,
  MENSAGEM_PLATAFORMA_TITULO_CATEGORIAS,
} from '@/lib/mensagens';
import type { CategoriaPlataforma } from '@/types/plataforma';

/** Ações da linha. O botão que foi clicado vai junto, para devolver o foco a ele depois da ação. */
export interface AcoesTabelaCategorias {
  aoEditar: (categoria: CategoriaPlataforma, gatilho: HTMLElement) => void;
  aoDesativar: (categoria: CategoriaPlataforma, gatilho: HTMLElement) => void;
  aoReativar: (categoria: CategoriaPlataforma, gatilho: HTMLElement) => void;
  /** Abre só a leitura de uma categoria desativada (nome, descrição e diária base), pelo nome na linha. */
  aoVer: (categoria: CategoriaPlataforma, gatilho: HTMLElement) => void;
  /** Id da linha com ação em andamento: os botões dela ficam com aria-disabled. */
  idEmAndamento: number | null;
}

export interface TabelaCategoriasProps extends AcoesTabelaCategorias {
  itens: readonly CategoriaPlataforma[];
  carregando: boolean;
  /** Categoria aberta no painel (edição ou leitura): a linha dela fica marcada. */
  idSelecionado: number | null;
  /** Conteúdo quando não há linhas (estado vazio, com ou sem filtro). */
  vazio?: ReactNode;
}

/**
 * Tabela das categorias da plataforma (protótipo PlCategorias.html): nome, descrição, veículos (de todas as locadoras),
 * situação e ações. A diária base não aparece na lista: fica no formulário e, para categoria desativada, no painel de
 * leitura (abre pelo nome). Categoria desativada não tem Editar: só Reativar.
 */
export function TabelaCategorias({
  itens,
  carregando,
  vazio,
  idEmAndamento,
  idSelecionado,
  aoEditar,
  aoDesativar,
  aoReativar,
  aoVer,
}: TabelaCategoriasProps) {
  const colunas: ColunaTabela<CategoriaPlataforma>[] = [
    {
      chave: 'nome',
      titulo: MENSAGEM_PLATAFORMA_COLUNA_NOME,
      renderizar: (categoria) =>
        categoria.ativa ? (
          <span className="font-semibold text-preto">{categoria.nome}</span>
        ) : (
          // Desativada: o nome abre o painel só de leitura (a diária base mora lá).
          <button
            type="button"
            onClick={(evento) => aoVer(categoria, evento.currentTarget)}
            className="min-h-10 text-left font-semibold text-texto-secundario underline underline-offset-link focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acento"
          >
            {categoria.nome}
          </button>
        ),
      classe: 'whitespace-nowrap',
    },
    {
      chave: 'descricao',
      titulo: MENSAGEM_PLATAFORMA_COLUNA_DESCRICAO,
      // Coluna flexível: ocupa o que sobrar (w-full) e a célula não puxa a largura da tabela (max-w-0). O texto corta quando
      // falta espaço; o texto inteiro fica no title e no DOM.
      classe: 'w-full min-w-40 max-w-0',
      renderizar: (categoria) =>
        categoria.descricao !== null ? (
          <span className="block truncate text-texto-secundario" title={categoria.descricao}>
            {categoria.descricao}
          </span>
        ) : (
          <span className="text-texto-secundario">{VALOR_AUSENTE}</span>
        ),
    },
    {
      chave: 'veiculos',
      titulo: MENSAGEM_PLATAFORMA_COLUNA_VEICULOS,
      alinhamento: 'direita',
      renderizar: (categoria) => <span className="tabular-nums text-preto">{formatarNumero(categoria.totalVeiculosAtivos)}</span>,
      classe: 'whitespace-nowrap',
    },
    {
      chave: 'situacao',
      titulo: MENSAGEM_PLATAFORMA_COLUNA_SITUACAO,
      renderizar: (categoria) =>
        categoria.ativa ? (
          <Etiqueta rotulo={MENSAGEM_PLATAFORMA_ETIQUETA_ATIVA} tom="sucesso" />
        ) : (
          <Etiqueta rotulo={MENSAGEM_PLATAFORMA_ETIQUETA_DESATIVADA} tom="neutro" />
        ),
      classe: 'whitespace-nowrap',
    },
    {
      chave: 'acoes',
      titulo: MENSAGEM_PLATAFORMA_COLUNA_ACOES,
      alinhamento: 'direita',
      renderizar: (categoria) => {
        const emAndamento = idEmAndamento === categoria.idCategoria;
        if (!categoria.ativa) {
          return (
            <BotaoAcaoDeLinha
              titulo={MENSAGEM_PLATAFORMA_ACAO_REATIVAR}
              nomeAcessivel={mensagemPlataformaAcaoCategoria(MENSAGEM_PLATAFORMA_ACAO_REATIVAR, categoria.nome)}
              texto={MENSAGEM_PLATAFORMA_ACAO_REATIVAR}
              desabilitado={emAndamento}
              aoClicar={(gatilho) => aoReativar(categoria, gatilho)}
            />
          );
        }
        return (
          <div className="inline-flex items-center justify-end gap-2">
            <BotaoAcaoDeLinha
              titulo={MENSAGEM_PLATAFORMA_ACAO_EDITAR}
              nomeAcessivel={mensagemPlataformaAcaoCategoria(MENSAGEM_PLATAFORMA_ACAO_EDITAR, categoria.nome)}
              texto={MENSAGEM_PLATAFORMA_ACAO_EDITAR}
              desabilitado={emAndamento}
              aoClicar={(gatilho) => aoEditar(categoria, gatilho)}
            />
            <BotaoAcaoDeLinha
              titulo={MENSAGEM_PLATAFORMA_ACAO_DESATIVAR}
              nomeAcessivel={mensagemPlataformaAcaoCategoria(MENSAGEM_PLATAFORMA_ACAO_DESATIVAR, categoria.nome)}
              texto={MENSAGEM_PLATAFORMA_ACAO_DESATIVAR}
              destrutiva
              desabilitado={emAndamento}
              aoClicar={(gatilho) => aoDesativar(categoria, gatilho)}
            />
          </div>
        );
      },
    },
  ];

  return (
    <Tabela<CategoriaPlataforma>
      colunas={colunas}
      dados={itens}
      obterChave={(categoria) => categoria.idCategoria}
      legenda={MENSAGEM_PLATAFORMA_TITULO_CATEGORIAS}
      carregando={carregando}
      vazio={vazio}
      marcarLinha={(categoria) => categoria.idCategoria === idSelecionado}
    />
  );
}
