import type { ReactNode } from 'react';
import { Etiqueta, Tabela, type ColunaTabela } from '@/components/ui';
import { formatarNumero } from '@/lib/formatters';
import { BotaoAcaoDeLinha } from '@/features/plataforma/compartilhado/BotaoAcaoDeLinha';
import { dataSemHora } from '@/features/plataforma/compartilhado/apresentacao';
import {
  mensagemLocadoraAcao,
  mensagemLocadoraAcaoDetalhes,
  MENSAGEM_LOCADORAS_COLUNA_CADASTRO,
  MENSAGEM_LOCADORAS_COLUNA_CNPJ,
  MENSAGEM_LOCADORAS_COLUNA_EQUIPE,
  MENSAGEM_LOCADORAS_COLUNA_LOCADORA,
  MENSAGEM_LOCADORAS_ACAO_DETALHES,
  MENSAGEM_PLATAFORMA_ACAO_DESATIVAR,
  MENSAGEM_PLATAFORMA_ACAO_REATIVAR,
  MENSAGEM_PLATAFORMA_COLUNA_ACOES,
  MENSAGEM_PLATAFORMA_COLUNA_SITUACAO,
  MENSAGEM_PLATAFORMA_COLUNA_VEICULOS,
  MENSAGEM_PLATAFORMA_ETIQUETA_ATIVA,
  MENSAGEM_PLATAFORMA_ETIQUETA_DESATIVADA,
  MENSAGEM_PLATAFORMA_TITULO_LOCADORAS,
} from '@/lib/mensagens';
import type { LocadoraPlataforma } from '@/types/plataformaLocadoras';
import { linhaSecundariaLocadora } from '../listagem/apresentacao';

/** Ações da linha. O botão que foi clicado vai junto, para o foco voltar a ele quando a gaveta ou a confirmação fecha. */
export interface AcoesTabelaLocadoras {
  aoDetalhes: (locadora: LocadoraPlataforma, gatilho: HTMLElement) => void;
  aoDesativar: (locadora: LocadoraPlataforma, gatilho: HTMLElement) => void;
  aoReativar: (locadora: LocadoraPlataforma, gatilho: HTMLElement) => void;
  /** Id da linha com ação em andamento: os botões dela ficam em aria-disabled. */
  idEmAndamento: number | null;
}

export interface TabelaLocadorasProps extends AcoesTabelaLocadoras {
  itens: readonly LocadoraPlataforma[];
  carregando: boolean;
  /** Conteúdo quando não há linhas (estado vazio, com ou sem filtro). */
  vazio?: ReactNode;
}

/**
 * Tabela das locadoras da plataforma: nome e razão social, CNPJ, cidade e UF, situação, cadastro, veículos, equipe e ações.
 * Locadora desativada não tem Desativar: tem Reativar. Cada ação tem a sua chave, então ao trocar a ação (Desativar por
 * Reativar) o botão anterior sai da tela e o foco vai para o título.
 */
export function TabelaLocadoras({
  itens,
  carregando,
  vazio,
  idEmAndamento,
  aoDetalhes,
  aoDesativar,
  aoReativar,
}: TabelaLocadorasProps) {
  const colunas: ColunaTabela<LocadoraPlataforma>[] = [
    {
      chave: 'locadora',
      titulo: MENSAGEM_LOCADORAS_COLUNA_LOCADORA,
      // Coluna flexível (como a descrição das categorias): ocupa o que sobrar e corta o texto longo, com o texto inteiro no title.
      classe: 'w-full min-w-56 max-w-0',
      renderizar: (locadora) => {
        const secundaria = linhaSecundariaLocadora(locadora.razaoSocial, locadora.cidade, locadora.uf);
        return (
          <div className="flex min-w-0 flex-col">
            <span className={`block truncate font-semibold ${locadora.ativo ? 'text-navy' : 'text-texto-suave'}`} title={locadora.nomeFantasia}>
              {locadora.nomeFantasia}
            </span>
            <span className="block truncate text-legenda text-texto-suave" title={secundaria}>
              {secundaria}
            </span>
          </div>
        );
      },
    },
    {
      chave: 'cnpj',
      titulo: MENSAGEM_LOCADORAS_COLUNA_CNPJ,
      renderizar: (locadora) => <span className="tabular-nums text-texto">{locadora.cnpj}</span>,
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
    {
      chave: 'cadastro',
      titulo: MENSAGEM_LOCADORAS_COLUNA_CADASTRO,
      renderizar: (locadora) => <span className="tabular-nums text-texto-suave">{dataSemHora(locadora.dataCadastro)}</span>,
      classe: 'whitespace-nowrap',
    },
    {
      chave: 'veiculos',
      titulo: MENSAGEM_PLATAFORMA_COLUNA_VEICULOS,
      alinhamento: 'direita',
      renderizar: (locadora) => <span className="tabular-nums text-texto">{formatarNumero(locadora.totalVeiculos)}</span>,
      classe: 'whitespace-nowrap',
    },
    {
      chave: 'equipe',
      titulo: MENSAGEM_LOCADORAS_COLUNA_EQUIPE,
      alinhamento: 'direita',
      renderizar: (locadora) => (
        <span className="tabular-nums text-texto">{formatarNumero(locadora.totalFuncionariosAtivos)}</span>
      ),
      classe: 'whitespace-nowrap',
    },
    {
      chave: 'acoes',
      titulo: MENSAGEM_PLATAFORMA_COLUNA_ACOES,
      alinhamento: 'direita',
      renderizar: (locadora) => {
        const emAndamento = idEmAndamento === locadora.idEmpresa;
        return (
          <div className="inline-flex items-center justify-end gap-1">
            <BotaoAcaoDeLinha
              key="detalhes"
              titulo={MENSAGEM_LOCADORAS_ACAO_DETALHES}
              nomeAcessivel={mensagemLocadoraAcaoDetalhes(locadora.nomeFantasia)}
              icone="visibility"
              desabilitado={emAndamento}
              aoClicar={(gatilho) => aoDetalhes(locadora, gatilho)}
            />
            {locadora.ativo ? (
              <BotaoAcaoDeLinha
                key="desativar"
                titulo={MENSAGEM_PLATAFORMA_ACAO_DESATIVAR}
                nomeAcessivel={mensagemLocadoraAcao(MENSAGEM_PLATAFORMA_ACAO_DESATIVAR, locadora.nomeFantasia)}
                icone="block"
                desabilitado={emAndamento}
                destrutiva
                aoClicar={(gatilho) => aoDesativar(locadora, gatilho)}
              />
            ) : (
              <BotaoAcaoDeLinha
                key="reativar"
                titulo={MENSAGEM_PLATAFORMA_ACAO_REATIVAR}
                nomeAcessivel={mensagemLocadoraAcao(MENSAGEM_PLATAFORMA_ACAO_REATIVAR, locadora.nomeFantasia)}
                icone="restore"
                desabilitado={emAndamento}
                aoClicar={(gatilho) => aoReativar(locadora, gatilho)}
              />
            )}
          </div>
        );
      },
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
    />
  );
}
