import type { ReactNode } from 'react';
import { Etiqueta, Icone, Tabela, type ColunaTabela } from '@/components/ui';
import { formatarMoeda, formatarNumero, VALOR_AUSENTE } from '@/lib/formatters';
import {
  mensagemPlataformaAcaoCategoria,
  MENSAGEM_PLATAFORMA_ACAO_DESATIVAR,
  MENSAGEM_PLATAFORMA_ACAO_EDITAR,
  MENSAGEM_PLATAFORMA_ACAO_REATIVAR,
  MENSAGEM_PLATAFORMA_COLUNA_ACOES,
  MENSAGEM_PLATAFORMA_COLUNA_DESCRICAO,
  MENSAGEM_PLATAFORMA_COLUNA_DIARIA,
  MENSAGEM_PLATAFORMA_COLUNA_NOME,
  MENSAGEM_PLATAFORMA_COLUNA_SITUACAO,
  MENSAGEM_PLATAFORMA_COLUNA_VEICULOS,
  MENSAGEM_PLATAFORMA_ETIQUETA_ATIVA,
  MENSAGEM_PLATAFORMA_ETIQUETA_DESATIVADA,
  MENSAGEM_PLATAFORMA_TITULO_CATEGORIAS,
} from '@/lib/mensagens';
import type { CategoriaPlataforma } from '@/types/plataforma';

/** Ações da linha. O botão que foi clicado vai junto, para devolver o foco a ele ao fechar a gaveta ou a confirmação. */
export interface AcoesTabelaCategorias {
  aoEditar: (categoria: CategoriaPlataforma, gatilho: HTMLElement) => void;
  aoDesativar: (categoria: CategoriaPlataforma, gatilho: HTMLElement) => void;
  aoReativar: (categoria: CategoriaPlataforma, gatilho: HTMLElement) => void;
  /** Id da linha com ação em andamento: os botões dela ficam desabilitados. */
  idEmAndamento: number | null;
}

export interface TabelaCategoriasProps extends AcoesTabelaCategorias {
  itens: readonly CategoriaPlataforma[];
  carregando: boolean;
  /** Conteúdo quando não há linhas (estado vazio, com ou sem filtro). */
  vazio?: ReactNode;
}

/**
 * Botão de ação da linha: ícone, nome acessível com a categoria (ex.: "Editar categoria SUV") e dica ao passar o mouse.
 * Com ação em andamento usa aria-disabled e ignora o clique (mouse, Enter e Espaço passam pelo onClick). Não usa
 * `disabled`: no Chromium um botão com foco que fica desabilitado perde o foco para o body e não o recupera.
 */
function BotaoAcaoCategoria({
  titulo,
  nomeCategoria,
  icone,
  desabilitado,
  destrutiva,
  aoClicar,
}: {
  titulo: string;
  nomeCategoria: string;
  icone: string;
  desabilitado: boolean;
  destrutiva?: boolean;
  aoClicar: (gatilho: HTMLElement) => void;
}) {
  const cores = destrutiva
    ? 'hover:bg-status-perigo-fundo hover:text-status-perigo'
    : 'hover:bg-steel-alto hover:text-navy';
  return (
    <button
      type="button"
      title={titulo}
      aria-label={mensagemPlataformaAcaoCategoria(titulo, nomeCategoria)}
      aria-disabled={desabilitado || undefined}
      onClick={(evento) => {
        if (!desabilitado) aoClicar(evento.currentTarget);
      }}
      className={`rounded p-1.5 text-texto-suave transition-colors ${
        desabilitado ? 'cursor-not-allowed opacity-50' : cores
      }`}
    >
      <Icone nome={icone} tamanho={18} />
    </button>
  );
}

/**
 * Tabela das categorias da plataforma: nome, descrição, diária base, situação, veículos (de todas as locadoras) e ações.
 * Categoria desativada não tem Editar: só Reativar.
 */
export function TabelaCategorias({ itens, carregando, vazio, idEmAndamento, aoEditar, aoDesativar, aoReativar }: TabelaCategoriasProps) {
  const colunas: ColunaTabela<CategoriaPlataforma>[] = [
    {
      chave: 'nome',
      titulo: MENSAGEM_PLATAFORMA_COLUNA_NOME,
      renderizar: (categoria) => (
        <span className={`font-semibold ${categoria.ativa ? 'text-navy' : 'text-texto-suave'}`}>{categoria.nome}</span>
      ),
      classe: 'whitespace-nowrap',
    },
    {
      chave: 'descricao',
      titulo: MENSAGEM_PLATAFORMA_COLUNA_DESCRICAO,
      // Coluna flexível: ocupa o que sobrar (w-full) e a célula não puxa a largura da tabela (max-w-0). Encolhe até 10rem
      // (min-w-40); abaixo disso a tabela rola por dentro, como as outras tabelas do back office. O texto só corta quando
      // falta espaço; o texto inteiro fica no title e no DOM.
      classe: 'w-full min-w-40 max-w-0',
      renderizar: (categoria) =>
        categoria.descricao !== null ? (
          <span className="block truncate text-texto-suave" title={categoria.descricao}>
            {categoria.descricao}
          </span>
        ) : (
          <span className="text-texto-suave">{VALOR_AUSENTE}</span>
        ),
    },
    {
      chave: 'diaria',
      titulo: MENSAGEM_PLATAFORMA_COLUNA_DIARIA,
      alinhamento: 'direita',
      renderizar: (categoria) => <span className="tabular-nums text-texto">{formatarMoeda(categoria.valorDiariaBase)}</span>,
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
      chave: 'veiculos',
      titulo: MENSAGEM_PLATAFORMA_COLUNA_VEICULOS,
      alinhamento: 'direita',
      renderizar: (categoria) => <span className="tabular-nums text-texto-suave">{formatarNumero(categoria.totalVeiculosAtivos)}</span>,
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
            <div className="inline-flex items-center justify-end gap-1">
              <BotaoAcaoCategoria
                key="reativar"
                titulo={MENSAGEM_PLATAFORMA_ACAO_REATIVAR}
                nomeCategoria={categoria.nome}
                icone="restore"
                desabilitado={emAndamento}
                aoClicar={(gatilho) => aoReativar(categoria, gatilho)}
              />
            </div>
          );
        }
        return (
          <div className="inline-flex items-center justify-end gap-1">
            <BotaoAcaoCategoria
              key="editar"
              titulo={MENSAGEM_PLATAFORMA_ACAO_EDITAR}
              nomeCategoria={categoria.nome}
              icone="edit"
              desabilitado={emAndamento}
              aoClicar={(gatilho) => aoEditar(categoria, gatilho)}
            />
            <BotaoAcaoCategoria
              key="desativar"
              titulo={MENSAGEM_PLATAFORMA_ACAO_DESATIVAR}
              nomeCategoria={categoria.nome}
              icone="block"
              desabilitado={emAndamento}
              destrutiva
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
    />
  );
}
