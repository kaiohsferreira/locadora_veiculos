import type { ReactNode } from 'react';
import { Botao, Etiqueta, Icone, Tabela, type ColunaTabela } from '@/components/ui';
import { formatarData, VALOR_AUSENTE } from '@/lib/formatters';
import {
  mensagemEquipeAcaoDaLinha,
  MENSAGEM_EQUIPE_ACAO_DESATIVAR,
  MENSAGEM_EQUIPE_ACAO_EDITAR,
  MENSAGEM_EQUIPE_ACAO_REATIVAR,
  MENSAGEM_EQUIPE_COLUNA_ACOES,
  MENSAGEM_EQUIPE_COLUNA_ADMISSAO,
  MENSAGEM_EQUIPE_COLUNA_CARGO,
  MENSAGEM_EQUIPE_COLUNA_CPF,
  MENSAGEM_EQUIPE_COLUNA_FUNCIONARIO,
  MENSAGEM_EQUIPE_COLUNA_MATRICULA,
  MENSAGEM_EQUIPE_COLUNA_SITUACAO,
  MENSAGEM_EQUIPE_SELO_VOCE,
  MENSAGEM_EQUIPE_SITUACAO_ATIVO,
  MENSAGEM_EQUIPE_SITUACAO_INATIVO,
  MENSAGEM_EQUIPE_SUA_CONTA,
  MENSAGEM_EQUIPE_TABELA_LEGENDA,
} from '@/lib/mensagens';
import { ROTULO_CARGO_FUNCIONARIO, type CargoFuncionario } from '@/types/enums';
import type { FuncionarioEquipe } from '@/types/equipe';
import { iniciaisDoNome, podeDesativar, podeReativar } from '../regrasLinha';
import { ICONE_CARGO } from '../textosCargo';

/** Ações da linha. O botão que foi clicado vai junto, para devolver o foco a ele ao fechar a gaveta. */
export interface AcoesTabelaEquipe {
  aoEditar: (funcionario: FuncionarioEquipe, gatilho: HTMLElement) => void;
  aoDesativar: (funcionario: FuncionarioEquipe, gatilho: HTMLElement) => void;
  aoReativar: (funcionario: FuncionarioEquipe, gatilho: HTMLElement) => void;
  /** Id da linha com ação em andamento: os botões dela ficam desabilitados. */
  idEmAndamento: number | null;
}

export interface TabelaEquipeProps extends AcoesTabelaEquipe {
  itens: readonly FuncionarioEquipe[];
  carregando: boolean;
  /** Conteúdo quando não há linhas (padrão da Tabela, ou um estado vazio com filtro). */
  vazio?: ReactNode;
}

/** Cargo como etiqueta com ícone. O Administrador tem fundo escuro, como no desenho. */
function EtiquetaCargo({ cargo }: { cargo: CargoFuncionario }) {
  const administrador = cargo === 'ADMINISTRADOR';
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-controle px-2 py-1 text-corpo-denso font-semibold ${
        administrador ? 'bg-preto text-branco' : 'bg-cinza-medio text-preto'
      }`}
    >
      <Icone nome={ICONE_CARGO[cargo]} tamanho={14} />
      {ROTULO_CARGO_FUNCIONARIO[cargo]}
    </span>
  );
}

/** Avatar com as iniciais: preto para o próprio usuário, cinza para os demais e mais claro para inativos. */
function Avatar({ funcionario }: { funcionario: FuncionarioEquipe }) {
  const classe = funcionario.ehVoce
    ? 'bg-preto text-branco'
    : funcionario.ativo
      ? 'bg-cinza-medio text-preto'
      : 'bg-cinza-claro text-texto-secundario';
  return (
    <span
      aria-hidden="true"
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-corpo-denso font-semibold uppercase ${classe}`}
    >
      {iniciaisDoNome(funcionario.nome)}
    </span>
  );
}

/** Tabela da equipe, com as colunas do desenho. Paginação e estados ficam com a página. */
export function TabelaEquipe({ itens, carregando, vazio, idEmAndamento, aoEditar, aoDesativar, aoReativar }: TabelaEquipeProps) {
  const colunas: ColunaTabela<FuncionarioEquipe>[] = [
    {
      chave: 'funcionario',
      titulo: MENSAGEM_EQUIPE_COLUNA_FUNCIONARIO,
      renderizar: (funcionario) => (
        <div className="flex min-w-0 items-center gap-3">
          <Avatar funcionario={funcionario} />
          <div className="flex min-w-0 flex-col">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`break-words font-semibold ${funcionario.ativo ? 'text-preto' : 'text-texto-secundario'}`}>
                {funcionario.nome}
              </span>
              {funcionario.ehVoce && (
                <span className="rounded-controle bg-cinza-medio px-2 py-0.5 text-corpo-denso font-semibold text-preto">
                  {MENSAGEM_EQUIPE_SELO_VOCE}
                </span>
              )}
            </div>
            <span className="break-all text-corpo-denso text-texto-secundario">{funcionario.email ?? VALOR_AUSENTE}</span>
          </div>
        </div>
      ),
    },
    {
      chave: 'cpf',
      titulo: MENSAGEM_EQUIPE_COLUNA_CPF,
      renderizar: (funcionario) => <span className="tabular-nums text-texto-secundario">{funcionario.cpfMascarado}</span>,
    },
    {
      chave: 'matricula',
      titulo: MENSAGEM_EQUIPE_COLUNA_MATRICULA,
      renderizar: (funcionario) => <span className="tabular-nums text-texto-secundario">{funcionario.matricula}</span>,
    },
    {
      chave: 'cargo',
      titulo: MENSAGEM_EQUIPE_COLUNA_CARGO,
      renderizar: (funcionario) => <EtiquetaCargo cargo={funcionario.cargo} />,
    },
    {
      chave: 'admissao',
      titulo: MENSAGEM_EQUIPE_COLUNA_ADMISSAO,
      renderizar: (funcionario) => (
        <span className="tabular-nums text-texto-secundario">{formatarData(funcionario.dataAdmissao)}</span>
      ),
    },
    {
      chave: 'situacao',
      titulo: MENSAGEM_EQUIPE_COLUNA_SITUACAO,
      renderizar: (funcionario) =>
        funcionario.ativo ? (
          <Etiqueta rotulo={MENSAGEM_EQUIPE_SITUACAO_ATIVO} tom="sucesso" />
        ) : (
          <Etiqueta rotulo={MENSAGEM_EQUIPE_SITUACAO_INATIVO} tom="neutro" />
        ),
    },
    {
      chave: 'acoes',
      titulo: MENSAGEM_EQUIPE_COLUNA_ACOES,
      alinhamento: 'direita',
      renderizar: (funcionario) => {
        const emAndamento = idEmAndamento === funcionario.idFuncionario;
        return (
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Botao
              variante="contorno"
              tamanho="pequeno"
              disabled={emAndamento}
              aria-label={mensagemEquipeAcaoDaLinha(MENSAGEM_EQUIPE_ACAO_EDITAR, funcionario.nome)}
              onClick={(evento) => aoEditar(funcionario, evento.currentTarget)}
            >
              {MENSAGEM_EQUIPE_ACAO_EDITAR}
            </Botao>
            {podeDesativar(funcionario) && (
              <Botao
                variante="perigo"
                tamanho="pequeno"
                disabled={emAndamento}
                aria-label={mensagemEquipeAcaoDaLinha(MENSAGEM_EQUIPE_ACAO_DESATIVAR, funcionario.nome)}
                onClick={(evento) => aoDesativar(funcionario, evento.currentTarget)}
              >
                {MENSAGEM_EQUIPE_ACAO_DESATIVAR}
              </Botao>
            )}
            {podeReativar(funcionario) && (
              <Botao
                variante="secundario"
                tamanho="pequeno"
                disabled={emAndamento}
                aria-label={mensagemEquipeAcaoDaLinha(MENSAGEM_EQUIPE_ACAO_REATIVAR, funcionario.nome)}
                onClick={(evento) => aoReativar(funcionario, evento.currentTarget)}
              >
                {MENSAGEM_EQUIPE_ACAO_REATIVAR}
              </Botao>
            )}
            {funcionario.ehVoce && (
              <span className="text-corpo-denso text-texto-secundario">{MENSAGEM_EQUIPE_SUA_CONTA}</span>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <Tabela<FuncionarioEquipe>
      colunas={colunas}
      dados={itens}
      obterChave={(funcionario) => funcionario.idFuncionario}
      legenda={MENSAGEM_EQUIPE_TABELA_LEGENDA}
      carregando={carregando}
      vazio={vazio}
    />
  );
}
