import type { ReactNode } from 'react';
import { Etiqueta, Tabela, type ColunaTabela } from '@/components/ui';
import { linhaMatriculaEmail } from './apresentacaoFuncionario';
import { textoOuAusente } from '@/features/plataforma/compartilhado/apresentacao';
import { BotaoAcaoDeLinha } from '@/features/plataforma/compartilhado/BotaoAcaoDeLinha';
import {
  mensagemFuncionarioAcao,
  MENSAGEM_FUNCIONARIOS_ACAO_DESATIVAR,
  MENSAGEM_FUNCIONARIOS_ACAO_REATIVAR,
  MENSAGEM_FUNCIONARIOS_COLUNA_ACOES,
  MENSAGEM_FUNCIONARIOS_COLUNA_CARGO,
  MENSAGEM_FUNCIONARIOS_COLUNA_CPF,
  MENSAGEM_FUNCIONARIOS_COLUNA_FUNCIONARIO,
  MENSAGEM_FUNCIONARIOS_COLUNA_LOCADORA,
  MENSAGEM_FUNCIONARIOS_COLUNA_SITUACAO,
  MENSAGEM_FUNCIONARIOS_ETIQUETA_ATIVO,
  MENSAGEM_FUNCIONARIOS_ETIQUETA_INATIVO,
  MENSAGEM_FUNCIONARIOS_ETIQUETA_LOCADORA_DESATIVADA,
  MENSAGEM_FUNCIONARIOS_TITULO,
} from '@/lib/mensagens';
import { ROTULO_CARGO_FUNCIONARIO } from '@/types/enums';
import type { FuncionarioPlataforma } from '@/types/plataformaUsuarios';

/** Ações da linha. O botão que foi clicado vai junto, para o foco voltar a ele se o diálogo fechar. */
export interface AcoesTabelaFuncionarios {
  aoDesativar: (funcionario: FuncionarioPlataforma, gatilho: HTMLElement) => void;
  aoReativar: (funcionario: FuncionarioPlataforma, gatilho: HTMLElement) => void;
  /** Id da linha com ação em andamento: os botões dela ficam em aria-disabled. */
  idEmAndamento: number | null;
}

export interface TabelaFuncionariosProps extends AcoesTabelaFuncionarios {
  itens: readonly FuncionarioPlataforma[];
  carregando: boolean;
  vazio?: ReactNode;
}

/**
 * Tabela dos funcionários de todas as locadoras. CPF e e-mail aparecem como o servidor manda (mascarados ou completos). A
 * locadora desativada ganha a etiqueta. Ativo tem Desativar acesso; inativo tem Reativar acesso. A chave da ação muda com
 * ela, então o botão anterior sai da tela e o foco vai para o título.
 */
export function TabelaFuncionarios({ itens, carregando, vazio, idEmAndamento, aoDesativar, aoReativar }: TabelaFuncionariosProps) {
  const colunas: ColunaTabela<FuncionarioPlataforma>[] = [
    {
      chave: 'funcionario',
      titulo: MENSAGEM_FUNCIONARIOS_COLUNA_FUNCIONARIO,
      classe: 'w-full min-w-56 max-w-0',
      renderizar: (funcionario) => {
        const secundaria = linhaMatriculaEmail(funcionario.matricula, funcionario.email);
        return (
          <div className="flex min-w-0 flex-col">
            <span className="block truncate text-preto" title={funcionario.nome}>
              {funcionario.nome}
            </span>
            <span className="block truncate text-corpo-denso text-texto-secundario" title={secundaria}>
              {secundaria}
            </span>
          </div>
        );
      },
    },
    {
      chave: 'cargo',
      titulo: MENSAGEM_FUNCIONARIOS_COLUNA_CARGO,
      renderizar: (funcionario) => (
        <span className="block max-w-32 truncate text-preto" title={ROTULO_CARGO_FUNCIONARIO[funcionario.cargo]}>
          {ROTULO_CARGO_FUNCIONARIO[funcionario.cargo]}
        </span>
      ),
    },
    {
      chave: 'locadora',
      titulo: MENSAGEM_FUNCIONARIOS_COLUNA_LOCADORA,
      renderizar: (funcionario) => (
        <span className="block max-w-40 truncate text-preto" title={funcionario.locadoraNomeFantasia}>
          {funcionario.locadoraNomeFantasia}
        </span>
      ),
    },
    {
      chave: 'situacao',
      titulo: MENSAGEM_FUNCIONARIOS_COLUNA_SITUACAO,
      // Como no protótipo `PlFuncionarios`: a etiqueta "Locadora desativada" fica na Situação. O estado do acesso (Ativo ou
      // Inativo) continua visível, porque é ele que decide o botão da linha.
      renderizar: (funcionario) => (
        <div className="flex flex-col items-start gap-1">
          {funcionario.ativo ? (
            <Etiqueta rotulo={MENSAGEM_FUNCIONARIOS_ETIQUETA_ATIVO} tom="sucesso" />
          ) : (
            <Etiqueta rotulo={MENSAGEM_FUNCIONARIOS_ETIQUETA_INATIVO} tom="neutro" />
          )}
          {!funcionario.locadoraAtiva && (
            <Etiqueta rotulo={MENSAGEM_FUNCIONARIOS_ETIQUETA_LOCADORA_DESATIVADA} tom="pendente" />
          )}
        </div>
      ),
      classe: 'whitespace-nowrap',
    },
    {
      chave: 'cpf',
      titulo: MENSAGEM_FUNCIONARIOS_COLUNA_CPF,
      renderizar: (funcionario) => <span className="tabular-nums text-preto">{textoOuAusente(funcionario.cpfMascarado)}</span>,
      classe: 'whitespace-nowrap',
    },
    {
      chave: 'acoes',
      titulo: MENSAGEM_FUNCIONARIOS_COLUNA_ACOES,
      alinhamento: 'direita',
      renderizar: (funcionario) => {
        const emAndamento = idEmAndamento === funcionario.idFuncionario;
        return (
          <div className="inline-flex items-center justify-end gap-1">
            {funcionario.ativo ? (
              <BotaoAcaoDeLinha
                key="desativar"
                titulo={MENSAGEM_FUNCIONARIOS_ACAO_DESATIVAR}
                nomeAcessivel={mensagemFuncionarioAcao(MENSAGEM_FUNCIONARIOS_ACAO_DESATIVAR, funcionario.nome)}
                texto={MENSAGEM_FUNCIONARIOS_ACAO_DESATIVAR}
                desabilitado={emAndamento}
                destrutiva
                aoClicar={(gatilho) => aoDesativar(funcionario, gatilho)}
              />
            ) : (
              <BotaoAcaoDeLinha
                key="reativar"
                titulo={MENSAGEM_FUNCIONARIOS_ACAO_REATIVAR}
                nomeAcessivel={mensagemFuncionarioAcao(MENSAGEM_FUNCIONARIOS_ACAO_REATIVAR, funcionario.nome)}
                texto={MENSAGEM_FUNCIONARIOS_ACAO_REATIVAR}
                desabilitado={emAndamento}
                aoClicar={(gatilho) => aoReativar(funcionario, gatilho)}
              />
            )}
          </div>
        );
      },
    },
  ];

  return (
    <Tabela<FuncionarioPlataforma>
      colunas={colunas}
      dados={itens}
      obterChave={(funcionario) => funcionario.idFuncionario}
      legenda={MENSAGEM_FUNCIONARIOS_TITULO}
      carregando={carregando}
      vazio={vazio}
    />
  );
}
