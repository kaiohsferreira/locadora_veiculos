import type { ReactNode } from 'react';
import { VALOR_AUSENTE } from '@/lib/formatters';
import { Etiqueta, Tabela, type ColunaTabela } from '@/components/ui';
import { BotaoAcaoDeLinha } from '@/features/plataforma/compartilhado/BotaoAcaoDeLinha';
import { dataSemHora, textoOuAusente } from '@/features/plataforma/compartilhado/apresentacao';
import {
  mensagemClienteAcao,
  mensagemVinculosResumo,
  MENSAGEM_CLIENTES_ACAO_BLOQUEAR,
  MENSAGEM_CLIENTES_ACAO_DESBLOQUEAR,
  MENSAGEM_CLIENTES_COLUNA_ACOES,
  MENSAGEM_CLIENTES_COLUNA_CADASTRO,
  MENSAGEM_CLIENTES_COLUNA_CLIENTE,
  MENSAGEM_CLIENTES_COLUNA_CPF,
  MENSAGEM_CLIENTES_COLUNA_LOCADORAS,
  MENSAGEM_CLIENTES_COLUNA_SITUACAO,
  MENSAGEM_CLIENTES_ETIQUETA_ATIVO,
  MENSAGEM_CLIENTES_ETIQUETA_BLOQUEADO,
  MENSAGEM_CLIENTES_NENHUMA_LOCADORA,
  MENSAGEM_CLIENTES_TITULO,
} from '@/lib/mensagens';
import type { ClientePlataforma } from '@/types/plataformaUsuarios';

/** Ações da linha. O botão que foi clicado vai junto, para o foco voltar a ele se o diálogo fechar. */
export interface AcoesTabelaClientes {
  aoBloquear: (cliente: ClientePlataforma, gatilho: HTMLElement) => void;
  aoDesbloquear: (cliente: ClientePlataforma, gatilho: HTMLElement) => void;
  idEmAndamento: number | null;
}

export interface TabelaClientesProps extends AcoesTabelaClientes {
  itens: readonly ClientePlataforma[];
  carregando: boolean;
  vazio?: ReactNode;
}

/** Situação do cliente pelo campo `ativo`: só `true` é ativo e só `false` é bloqueado; sem o campo, não há situação. */
function situacaoDoCliente(cliente: Pick<ClientePlataforma, 'ativo'>): 'ativo' | 'bloqueado' | 'ausente' {
  if (cliente.ativo === true) return 'ativo';
  if (cliente.ativo === false) return 'bloqueado';
  return 'ausente';
}

/**
 * Contagens por situação do vínculo numa linha só (só as maiores que zero; o texto vem da função pura). Sem vínculo
 * nenhum, "Nenhuma locadora". Não diz qual locadora.
 */
function ContagemLocadoras({ cliente }: { cliente: ClientePlataforma }) {
  const resumo = mensagemVinculosResumo(cliente.vinculosAprovados, cliente.vinculosPendentes, cliente.vinculosRecusados);
  if (resumo === null) return <span className="text-texto-secundario">{MENSAGEM_CLIENTES_NENHUMA_LOCADORA}</span>;
  return <span className="block whitespace-nowrap text-corpo-denso text-preto">{resumo}</span>;
}

/**
 * Tabela dos clientes achados pela busca (até 20, sem paginação). Cliente ativo tem Bloquear (com confirmação); bloqueado
 * tem Desbloquear (direto). A chave da ação muda com a situação, então o botão anterior sai da tela.
 */
export function TabelaClientes({ itens, carregando, vazio, idEmAndamento, aoBloquear, aoDesbloquear }: TabelaClientesProps) {
  const colunas: ColunaTabela<ClientePlataforma>[] = [
    {
      chave: 'cliente',
      titulo: MENSAGEM_CLIENTES_COLUNA_CLIENTE,
      classe: 'w-full min-w-56 max-w-0',
      renderizar: (cliente) => (
        <div className="flex min-w-0 flex-col">
          <span className="block truncate text-preto" title={cliente.nome}>
            {cliente.nome}
          </span>
          {cliente.email !== null && cliente.email.trim() !== '' && (
            <span className="block truncate text-corpo-denso text-texto-secundario" title={cliente.email}>
              {cliente.email}
            </span>
          )}
        </div>
      ),
    },
    {
      chave: 'cadastro',
      titulo: MENSAGEM_CLIENTES_COLUNA_CADASTRO,
      renderizar: (cliente) => <span className="tabular-nums text-preto">{dataSemHora(cliente.dataCadastro)}</span>,
      classe: 'whitespace-nowrap',
    },
    {
      chave: 'locadoras',
      titulo: MENSAGEM_CLIENTES_COLUNA_LOCADORAS,
      renderizar: (cliente) => <ContagemLocadoras cliente={cliente} />,
      classe: 'whitespace-nowrap',
    },
    {
      chave: 'situacao',
      titulo: MENSAGEM_CLIENTES_COLUNA_SITUACAO,
      renderizar: (cliente) => {
        const situacao = situacaoDoCliente(cliente);
        if (situacao === 'ativo') return <Etiqueta rotulo={MENSAGEM_CLIENTES_ETIQUETA_ATIVO} tom="sucesso" />;
        if (situacao === 'bloqueado') return <Etiqueta rotulo={MENSAGEM_CLIENTES_ETIQUETA_BLOQUEADO} tom="perigo" />;
        return <span className="text-texto-secundario">{VALOR_AUSENTE}</span>;
      },
      classe: 'whitespace-nowrap',
    },
    {
      chave: 'cpf',
      titulo: MENSAGEM_CLIENTES_COLUNA_CPF,
      renderizar: (cliente) => <span className="tabular-nums text-preto">{textoOuAusente(cliente.cpfMascarado)}</span>,
      classe: 'whitespace-nowrap',
    },
    {
      chave: 'acoes',
      titulo: MENSAGEM_CLIENTES_COLUNA_ACOES,
      alinhamento: 'direita',
      renderizar: (cliente) => {
        const emAndamento = idEmAndamento === cliente.idCliente;
        return (
          <div className="inline-flex items-center justify-end gap-1">
            {situacaoDoCliente(cliente) === 'ativo' ? (
              <BotaoAcaoDeLinha
                key="bloquear"
                titulo={MENSAGEM_CLIENTES_ACAO_BLOQUEAR}
                nomeAcessivel={mensagemClienteAcao(MENSAGEM_CLIENTES_ACAO_BLOQUEAR, cliente.nome)}
                texto={MENSAGEM_CLIENTES_ACAO_BLOQUEAR}
                desabilitado={emAndamento}
                destrutiva
                aoClicar={(gatilho) => aoBloquear(cliente, gatilho)}
              />
            ) : situacaoDoCliente(cliente) === 'bloqueado' ? (
              <BotaoAcaoDeLinha
                key="desbloquear"
                titulo={MENSAGEM_CLIENTES_ACAO_DESBLOQUEAR}
                nomeAcessivel={mensagemClienteAcao(MENSAGEM_CLIENTES_ACAO_DESBLOQUEAR, cliente.nome)}
                texto={MENSAGEM_CLIENTES_ACAO_DESBLOQUEAR}
                desabilitado={emAndamento}
                aoClicar={(gatilho) => aoDesbloquear(cliente, gatilho)}
              />
            ) : null}
          </div>
        );
      },
    },
  ];

  return (
    <Tabela<ClientePlataforma>
      colunas={colunas}
      dados={itens}
      obterChave={(cliente) => cliente.idCliente}
      legenda={MENSAGEM_CLIENTES_TITULO}
      carregando={carregando}
      vazio={vazio}
    />
  );
}
