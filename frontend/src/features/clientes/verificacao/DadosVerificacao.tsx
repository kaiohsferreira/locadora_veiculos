import type { ReactNode } from 'react';
import { Etiqueta } from '@/components/ui';
import { formatarCpf, formatarTelefone, VALOR_AUSENTE } from '@/lib/formatters';
import {
  MENSAGEM_VERIFICACAO_ENDERECO_VAZIO,
  MENSAGEM_VERIFICACAO_ROTULO_CNH_CATEGORIA,
  MENSAGEM_VERIFICACAO_ROTULO_CNH_NUMERO,
  MENSAGEM_VERIFICACAO_ROTULO_CNH_VALIDADE,
  MENSAGEM_VERIFICACAO_ROTULO_CPF,
  MENSAGEM_VERIFICACAO_ROTULO_EMAIL,
  MENSAGEM_VERIFICACAO_ROTULO_MOTIVO_RECUSA,
  MENSAGEM_VERIFICACAO_ROTULO_NASCIMENTO,
  MENSAGEM_VERIFICACAO_ROTULO_TELEFONE,
  MENSAGEM_VERIFICACAO_SECAO_CNH,
  MENSAGEM_VERIFICACAO_SECAO_DADOS,
  MENSAGEM_VERIFICACAO_SECAO_ENDERECO,
  MENSAGEM_VERIFICACAO_SECAO_PEDIDO,
  MENSAGEM_VERIFICACAO_SECAO_PEDIDO_EQUIPE,
  mensagemVerificacaoPedidoEm,
  mensagemVerificacaoPedidoNaSuaLocadora,
  mensagemVerificacaoUltimaDecisao,
} from '@/lib/mensagens';
import type { ClienteVerificacao } from '@/types/verificacaoCadastros';
import { dataExibicao, dataHoraExibicao, linhasEndereco } from './regras';

export interface DadosVerificacaoProps {
  cliente: ClienteVerificacao;
  /** Visão da equipe da plataforma (só consulta): o título do pedido fala da locadora, não da "sua" locadora. Padrão: falso. */
  somenteEquipe?: boolean;
}

/**
 * Dados do cadastro no painel (tela 18, protótipo): dados pessoais (CPF, nascimento, e-mail e telefone, decisão 9), CNH
 * informada (número, categoria e validade), endereço e o pedido nesta locadora (status, data do pedido, última decisão e
 * motivo da recusa quando houver). Cada assunto é um bloco com título e linhas de rótulo e valor.
 */
export function DadosVerificacao({ cliente, somenteEquipe = false }: DadosVerificacaoProps) {
  const linhas = linhasEndereco(cliente);
  const textoPedido = somenteEquipe
    ? mensagemVerificacaoPedidoEm(dataHoraExibicao(cliente.dataSolicitacao))
    : mensagemVerificacaoPedidoNaSuaLocadora(dataHoraExibicao(cliente.dataSolicitacao));
  return (
    <div className="flex flex-col gap-6">
      <BlocoDados titulo={MENSAGEM_VERIFICACAO_SECAO_DADOS}>
        <ListaDados
          itens={[
            { chave: 'cpf', rotulo: MENSAGEM_VERIFICACAO_ROTULO_CPF, valor: formatarCpf(cliente.cpf) },
            { chave: 'nascimento', rotulo: MENSAGEM_VERIFICACAO_ROTULO_NASCIMENTO, valor: dataExibicao(cliente.dataNascimento) },
            { chave: 'email', rotulo: MENSAGEM_VERIFICACAO_ROTULO_EMAIL, valor: cliente.email || VALOR_AUSENTE },
            { chave: 'telefone', rotulo: MENSAGEM_VERIFICACAO_ROTULO_TELEFONE, valor: formatarTelefone(cliente.telefone) },
          ]}
        />
      </BlocoDados>

      <BlocoDados titulo={MENSAGEM_VERIFICACAO_SECAO_CNH}>
        <ListaDados
          itens={[
            { chave: 'cnh-numero', rotulo: MENSAGEM_VERIFICACAO_ROTULO_CNH_NUMERO, valor: cliente.cnhNumero || VALOR_AUSENTE },
            { chave: 'cnh-categoria', rotulo: MENSAGEM_VERIFICACAO_ROTULO_CNH_CATEGORIA, valor: cliente.cnhCategoria || VALOR_AUSENTE },
            { chave: 'cnh-validade', rotulo: MENSAGEM_VERIFICACAO_ROTULO_CNH_VALIDADE, valor: dataExibicao(cliente.cnhValidade) },
          ]}
        />
      </BlocoDados>

      <BlocoDados titulo={MENSAGEM_VERIFICACAO_SECAO_ENDERECO}>
        {linhas.length === 0 ? (
          <p className="text-corpo-denso text-texto-secundario">{MENSAGEM_VERIFICACAO_ENDERECO_VAZIO}</p>
        ) : (
          <div className="flex flex-col text-corpo-denso text-preto">
            {linhas.map((linha) => (
              <p key={linha} className="break-words">{linha}</p>
            ))}
          </div>
        )}
      </BlocoDados>

      <BlocoDados titulo={somenteEquipe ? MENSAGEM_VERIFICACAO_SECAO_PEDIDO_EQUIPE : MENSAGEM_VERIFICACAO_SECAO_PEDIDO}>
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Etiqueta status={cliente.status} />
            <span className="text-corpo-denso text-texto-secundario">{textoPedido}</span>
          </div>
          {cliente.dataVerificacao !== null && (
            <p className="text-corpo-denso text-texto-secundario">
              {mensagemVerificacaoUltimaDecisao(dataHoraExibicao(cliente.dataVerificacao))}
            </p>
          )}
          {cliente.status === 'RECUSADO' && cliente.justificativaRecusa && (
            <p className="break-words text-corpo-denso text-preto">
              <span className="font-semibold">{MENSAGEM_VERIFICACAO_ROTULO_MOTIVO_RECUSA}: </span>
              {cliente.justificativaRecusa}
            </p>
          )}
        </div>
      </BlocoDados>
    </div>
  );
}

interface BlocoDadosProps {
  titulo: string;
  children: ReactNode;
}

/** Bloco de um assunto do painel (protótipo, `.sub` e `.kv`): título em negrito e as linhas de dado em sequência. */
function BlocoDados({ titulo, children }: BlocoDadosProps) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-subtitulo text-preto">{titulo}</h3>
      <div className="flex flex-col">{children}</div>
    </section>
  );
}

interface ItemDado {
  chave: string;
  rotulo: string;
  valor: string;
}

interface ListaDadosProps {
  itens: readonly ItemDado[];
}

/**
 * Pares de rótulo e valor de um bloco, num único `dl`: rótulo em texto secundário à esquerda e o valor em negrito à direita,
 * com linha de separação entre as linhas.
 */
function ListaDados({ itens }: ListaDadosProps) {
  return (
    <dl className="flex flex-col text-corpo-denso">
      {itens.map((item) => (
        <div
          key={item.chave}
          className="flex items-baseline justify-between gap-4 border-b border-linha-clara py-2 last:border-b-0"
        >
          <dt className="shrink-0 text-texto-secundario">{item.rotulo}</dt>
          <dd className="min-w-0 break-words text-right font-semibold text-preto">{item.valor}</dd>
        </div>
      ))}
    </dl>
  );
}
