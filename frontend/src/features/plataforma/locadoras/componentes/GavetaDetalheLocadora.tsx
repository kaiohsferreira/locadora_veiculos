import type { MutableRefObject, ReactNode } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { Botao, Esqueleto, EstadoErro, Etiqueta, Gaveta } from '@/components/ui';
import { formatarNumero, formatarTelefone } from '@/lib/formatters';
import { obterMensagemErro } from '@/lib/erros';
import type { ErroApi } from '@/types/api';
import {
  MENSAGEM_LOCADORAS_ERRO_DETALHE,
  MENSAGEM_LOCADORAS_GAVETA_CONTATO,
  MENSAGEM_LOCADORAS_GAVETA_DADOS,
  MENSAGEM_LOCADORAS_GAVETA_ENDERECO,
  MENSAGEM_LOCADORAS_GAVETA_NUMEROS,
  MENSAGEM_LOCADORAS_GAVETA_TITULO,
  MENSAGEM_LOCADORAS_COLUNA_CADASTRO,
  MENSAGEM_LOCADORAS_ROTULO_CIDADE,
  MENSAGEM_LOCADORAS_COLUNA_CNPJ,
  MENSAGEM_LOCADORAS_NUMERO_CLIENTES_APROVADOS,
  MENSAGEM_LOCADORAS_NUMERO_FUNCIONARIOS_ATIVOS,
  MENSAGEM_LOCADORAS_NUMERO_FUNCIONARIOS_INATIVOS,
  MENSAGEM_LOCADORAS_NUMERO_LOCACOES,
  MENSAGEM_LOCADORAS_NUMERO_RESERVAS,
  MENSAGEM_LOCADORAS_ROTULO_EMAIL,
  MENSAGEM_LOCADORAS_ROTULO_NOME_FANTASIA,
  MENSAGEM_LOCADORAS_ROTULO_RAZAO_SOCIAL,
  MENSAGEM_LOCADORAS_ROTULO_TELEFONE,
  MENSAGEM_PLATAFORMA_ACAO_DESATIVAR,
  MENSAGEM_PLATAFORMA_ACAO_REATIVAR,
  MENSAGEM_PLATAFORMA_COLUNA_SITUACAO,
  MENSAGEM_PLATAFORMA_COLUNA_VEICULOS,
  MENSAGEM_PLATAFORMA_ETIQUETA_ATIVA,
  MENSAGEM_PLATAFORMA_ETIQUETA_DESATIVADA,
  MENSAGEM_PLATAFORMA_FECHAR,
} from '@/lib/mensagens';
import type { LocadoraPlataforma, LocadoraPlataformaDetalhe } from '@/types/plataformaLocadoras';
import { montarEnderecoLocadora, rotuloCidadeUf } from '../listagem/apresentacao';
import { textoOuAusente } from '@/features/plataforma/compartilhado/apresentacao';

export interface GavetaDetalheLocadoraProps {
  /** Consulta do detalhe da locadora aberta. */
  consulta: UseQueryResult<LocadoraPlataformaDetalhe, ErroApi | Error>;
  /** Ação de desativar ou reativar em andamento nesta locadora: a gaveta não fecha e os botões ficam em aria-disabled. */
  ocupado: boolean;
  /** Botão que abriu a gaveta: recebe o foco de volta ao fechar. */
  refGatilho: MutableRefObject<HTMLElement | null>;
  aoFechar: () => void;
  /** Pede a desativação (o diálogo de confirmação fica com a tela) com o botão que pediu. */
  aoDesativar: (locadora: LocadoraPlataforma, gatilho: HTMLElement) => void;
  /** Reativa direto, sem confirmação. */
  aoReativar: (locadora: LocadoraPlataforma, gatilho: HTMLElement) => void;
}

interface LinhaProps {
  rotulo: string;
  children: ReactNode;
}

/** Um campo da gaveta: rótulo e valor. */
function Linha({ rotulo, children }: LinhaProps) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-legenda font-semibold uppercase tracking-wide text-texto-suave">{rotulo}</dt>
      <dd className="break-words text-corpo-denso text-texto">{children}</dd>
    </div>
  );
}

interface SecaoProps {
  titulo: string;
  children: ReactNode;
}

/** Bloco da gaveta com título e uma grade de campos. */
function Secao({ titulo, children }: SecaoProps) {
  return (
    <section className="flex flex-col gap-3 border-b border-borda px-6 py-4 last:border-b-0">
      <h3 className="text-corpo-denso font-semibold text-navy">{titulo}</h3>
      {children}
    </section>
  );
}

/** Conteúdo da gaveta com o detalhe carregado: dados, contato, endereço, números e o botão da ação. */
function Detalhes({
  detalhe,
  ocupado,
  aoDesativar,
  aoReativar,
}: {
  detalhe: LocadoraPlataformaDetalhe;
  ocupado: boolean;
  aoDesativar: (locadora: LocadoraPlataforma, gatilho: HTMLElement) => void;
  aoReativar: (locadora: LocadoraPlataforma, gatilho: HTMLElement) => void;
}) {
  const classeOcupado = ocupado ? 'cursor-not-allowed opacity-60' : undefined;
  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <Secao titulo={MENSAGEM_LOCADORAS_GAVETA_DADOS}>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Linha rotulo={MENSAGEM_LOCADORAS_ROTULO_NOME_FANTASIA}>{textoOuAusente(detalhe.nomeFantasia)}</Linha>
            <Linha rotulo={MENSAGEM_LOCADORAS_ROTULO_RAZAO_SOCIAL}>{textoOuAusente(detalhe.razaoSocial)}</Linha>
            <Linha rotulo={MENSAGEM_LOCADORAS_COLUNA_CNPJ}>{textoOuAusente(detalhe.cnpj)}</Linha>
            <Linha rotulo={MENSAGEM_LOCADORAS_ROTULO_CIDADE}>{rotuloCidadeUf(detalhe.cidade, detalhe.uf)}</Linha>
            <Linha rotulo={MENSAGEM_PLATAFORMA_COLUNA_SITUACAO}>
              {detalhe.ativo ? (
                <Etiqueta rotulo={MENSAGEM_PLATAFORMA_ETIQUETA_ATIVA} tom="sucesso" />
              ) : (
                <Etiqueta rotulo={MENSAGEM_PLATAFORMA_ETIQUETA_DESATIVADA} tom="neutro" />
              )}
            </Linha>
            <Linha rotulo={MENSAGEM_LOCADORAS_COLUNA_CADASTRO}>{textoOuAusente(detalhe.dataCadastro)}</Linha>
          </dl>
        </Secao>

        <Secao titulo={MENSAGEM_LOCADORAS_GAVETA_CONTATO}>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Linha rotulo={MENSAGEM_LOCADORAS_ROTULO_EMAIL}>{textoOuAusente(detalhe.email)}</Linha>
            <Linha rotulo={MENSAGEM_LOCADORAS_ROTULO_TELEFONE}>
              {textoOuAusente(detalhe.telefone === null ? null : formatarTelefone(detalhe.telefone))}
            </Linha>
          </dl>
        </Secao>

        <Secao titulo={MENSAGEM_LOCADORAS_GAVETA_ENDERECO}>
          <p className="break-words text-corpo-denso text-texto">{montarEnderecoLocadora(detalhe)}</p>
        </Secao>

        <Secao titulo={MENSAGEM_LOCADORAS_GAVETA_NUMEROS}>
          <dl className="grid grid-cols-2 gap-4">
            <Linha rotulo={MENSAGEM_PLATAFORMA_COLUNA_VEICULOS}>
              <span className="tabular-nums">{formatarNumero(detalhe.totalVeiculos)}</span>
            </Linha>
            <Linha rotulo={MENSAGEM_LOCADORAS_NUMERO_FUNCIONARIOS_ATIVOS}>
              <span className="tabular-nums">{formatarNumero(detalhe.totalFuncionariosAtivos)}</span>
            </Linha>
            <Linha rotulo={MENSAGEM_LOCADORAS_NUMERO_FUNCIONARIOS_INATIVOS}>
              <span className="tabular-nums">{formatarNumero(detalhe.totalFuncionariosInativos)}</span>
            </Linha>
            <Linha rotulo={MENSAGEM_LOCADORAS_NUMERO_CLIENTES_APROVADOS}>
              <span className="tabular-nums">{formatarNumero(detalhe.totalClientesAprovados)}</span>
            </Linha>
            <Linha rotulo={MENSAGEM_LOCADORAS_NUMERO_RESERVAS}>
              <span className="tabular-nums">{formatarNumero(detalhe.totalReservasAbertas)}</span>
            </Linha>
            <Linha rotulo={MENSAGEM_LOCADORAS_NUMERO_LOCACOES}>
              <span className="tabular-nums">{formatarNumero(detalhe.totalLocacoesAbertas)}</span>
            </Linha>
          </dl>
        </Secao>
      </div>

      <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-borda bg-steel-fundo px-6 py-4">
        {detalhe.ativo ? (
          <Botao
            variante="perigo"
            icone="block"
            aria-disabled={ocupado || undefined}
            className={classeOcupado}
            onClick={(evento) => {
              if (!ocupado) aoDesativar(detalhe, evento.currentTarget);
            }}
          >
            {MENSAGEM_PLATAFORMA_ACAO_DESATIVAR}
          </Botao>
        ) : (
          <Botao
            variante="contorno"
            icone="restore"
            aria-disabled={ocupado || undefined}
            className={classeOcupado}
            onClick={(evento) => {
              if (!ocupado) aoReativar(detalhe, evento.currentTarget);
            }}
          >
            {MENSAGEM_PLATAFORMA_ACAO_REATIVAR}
          </Botao>
        )}
      </footer>
    </>
  );
}

/**
 * Gaveta de detalhe de uma locadora: dados, contato, endereço e os números, com o botão Desativar ou Reativar. Carregando
 * mostra o esqueleto; erro mostra o aviso com Tentar novamente. Nenhum dado de pessoa aparece aqui.
 */
export function GavetaDetalheLocadora({
  consulta,
  ocupado,
  refGatilho,
  aoFechar,
  aoDesativar,
  aoReativar,
}: GavetaDetalheLocadoraProps) {
  const detalhe = consulta.data;
  return (
    <Gaveta
      titulo={MENSAGEM_LOCADORAS_GAVETA_TITULO}
      icone="storefront"
      bloqueada={ocupado}
      aoFechar={aoFechar}
      refGatilho={refGatilho}
      rotuloFechar={MENSAGEM_PLATAFORMA_FECHAR}
    >
      {detalhe !== undefined ? (
        <Detalhes detalhe={detalhe} ocupado={ocupado} aoDesativar={aoDesativar} aoReativar={aoReativar} />
      ) : consulta.isError ? (
        <div className="px-6 py-6">
          <EstadoErro
            titulo={MENSAGEM_LOCADORAS_ERRO_DETALHE}
            mensagem={obterMensagemErro(consulta.error)}
            aoTentarNovamente={() => void consulta.refetch()}
            tentando={consulta.isFetching}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-3 px-6 py-6" aria-busy="true">
          <Esqueleto className="h-4 w-full" />
          <Esqueleto className="h-4 w-3/4" />
          <Esqueleto className="h-4 w-1/2" />
        </div>
      )}
    </Gaveta>
  );
}
