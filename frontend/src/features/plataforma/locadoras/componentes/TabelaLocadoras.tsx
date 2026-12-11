import type { ReactNode } from 'react';
import { Etiqueta, Tabela, type ColunaTabela } from '@/components/ui';
import { formatarNumero } from '@/lib/formatters';
import { dataSemHora } from '@/features/plataforma/compartilhado/apresentacao';
import {
  mensagemLocadoraAcaoDetalhes,
  MENSAGEM_LOCADORAS_COLUNA_CADASTRO,
  MENSAGEM_LOCADORAS_COLUNA_CNPJ,
  MENSAGEM_LOCADORAS_COLUNA_EQUIPE,
  MENSAGEM_LOCADORAS_COLUNA_LOCADORA,
  MENSAGEM_PLATAFORMA_COLUNA_SITUACAO,
  MENSAGEM_PLATAFORMA_ETIQUETA_ATIVA,
  MENSAGEM_PLATAFORMA_ETIQUETA_DESATIVADA,
  MENSAGEM_PLATAFORMA_TITULO_LOCADORAS,
} from '@/lib/mensagens';
import type { LocadoraPlataforma } from '@/types/plataformaLocadoras';
import { cidadeUfLocadora } from '../listagem/apresentacao';

export interface TabelaLocadorasProps {
  itens: readonly LocadoraPlataforma[];
  carregando: boolean;
  /** Locadora aberta no painel de detalhe: a linha dela fica marcada. */
  idSelecionado: number | null;
  /** Abre o detalhe pelo nome da locadora. O botão que foi clicado recebe o foco de volta quando o painel fecha. */
  aoDetalhes: (locadora: LocadoraPlataforma, gatilho: HTMLElement) => void;
  /** Conteúdo quando não há linhas (estado vazio, com ou sem filtro). */
  vazio?: ReactNode;
}

/**
 * Tabela das locadoras da plataforma (protótipo PlLocadoras.html): locadora (nome e cidade/UF, o nome abre o detalhe), CNPJ,
 * cadastro, equipe e situação. Desativar e reativar ficam no painel de detalhe, não na linha.
 */
export function TabelaLocadoras({ itens, carregando, idSelecionado, aoDetalhes, vazio }: TabelaLocadorasProps) {
  const colunas: ColunaTabela<LocadoraPlataforma>[] = [
    {
      chave: 'locadora',
      titulo: MENSAGEM_LOCADORAS_COLUNA_LOCADORA,
      // Coluna flexível: ocupa o que sobrar e corta o texto longo, com o texto inteiro no title.
      classe: 'w-full min-w-56 max-w-0',
      renderizar: (locadora) => (
        <button
          type="button"
          aria-label={mensagemLocadoraAcaoDetalhes(locadora.nomeFantasia)}
          onClick={(evento) => aoDetalhes(locadora, evento.currentTarget)}
          className={`flex min-h-10 max-w-full min-w-0 flex-col items-start text-left underline underline-offset-link transition-colors hover:text-texto-secundario motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acento ${
            locadora.ativo ? 'text-preto' : 'text-texto-secundario'
          }`}
        >
          <span className="block max-w-full truncate font-semibold" title={locadora.nomeFantasia}>
            {locadora.nomeFantasia}
          </span>
          <span className="block max-w-full truncate text-corpo-denso font-normal text-texto-secundario">
            {cidadeUfLocadora(locadora.cidade, locadora.uf)}
          </span>
        </button>
      ),
    },
    {
      chave: 'cnpj',
      titulo: MENSAGEM_LOCADORAS_COLUNA_CNPJ,
      renderizar: (locadora) => <span className="tabular-nums text-preto">{locadora.cnpj}</span>,
      classe: 'whitespace-nowrap',
    },
    {
      chave: 'cadastro',
      titulo: MENSAGEM_LOCADORAS_COLUNA_CADASTRO,
      renderizar: (locadora) => <span className="tabular-nums text-preto">{dataSemHora(locadora.dataCadastro)}</span>,
      classe: 'whitespace-nowrap',
    },
    {
      chave: 'equipe',
      titulo: MENSAGEM_LOCADORAS_COLUNA_EQUIPE,
      alinhamento: 'direita',
      renderizar: (locadora) => <span className="tabular-nums text-preto">{formatarNumero(locadora.totalFuncionariosAtivos)}</span>,
      classe: 'whitespace-nowrap',
    },
    {
      chave: 'situacao',
      titulo: MENSAGEM_PLATAFORMA_COLUNA_SITUACAO,
      renderizar: (locadora) =>
        locadora.ativo ? (
          <Etiqueta rotulo={MENSAGEM_PLATAFORMA_ETIQUETA_ATIVA} tom="sucesso" />
        ) : (
          <Etiqueta rotulo={MENSAGEM_PLATAFORMA_ETIQUETA_DESATIVADA} tom="neutro" />
        ),
      classe: 'whitespace-nowrap',
    },
  ];

  return (
    <Tabela<LocadoraPlataforma>
      colunas={colunas}
      dados={itens}
      obterChave={(locadora) => locadora.idEmpresa}
      legenda={MENSAGEM_PLATAFORMA_TITULO_LOCADORAS}
      carregando={carregando}
      vazio={vazio}
      marcarLinha={(locadora) => locadora.idEmpresa === idSelecionado}
    />
  );
}
