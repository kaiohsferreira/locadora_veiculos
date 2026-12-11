import { useEffect, useId, useRef, type ReactNode } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { Botao, Esqueleto, EstadoErro, Etiqueta } from '@/components/ui';
import { escFechaPainelLateral, focarPainelLateral } from '@/lib/painelLateral';
import { formatarNumero, formatarTelefone } from '@/lib/formatters';
import { obterMensagemErro } from '@/lib/erros';
import type { ErroApi } from '@/types/api';
import {
  MENSAGEM_LOCADORAS_BOTAO_DESATIVAR,
  MENSAGEM_LOCADORAS_ERRO_DETALHE,
  MENSAGEM_LOCADORAS_GAVETA_CONTATO,
  MENSAGEM_LOCADORAS_GAVETA_DADOS,
  MENSAGEM_LOCADORAS_GAVETA_ENDERECO,
  MENSAGEM_LOCADORAS_GAVETA_NUMEROS,
  MENSAGEM_LOCADORAS_GAVETA_TITULO,
  MENSAGEM_LOCADORAS_COLUNA_CADASTRO,
  MENSAGEM_LOCADORAS_COLUNA_CNPJ,
  MENSAGEM_LOCADORAS_NUMERO_CLIENTES_APROVADOS,
  MENSAGEM_LOCADORAS_NUMERO_FUNCIONARIOS_ATIVOS,
  MENSAGEM_LOCADORAS_NUMERO_FUNCIONARIOS_INATIVOS,
  MENSAGEM_LOCADORAS_NUMERO_LOCACOES,
  MENSAGEM_LOCADORAS_NUMERO_RESERVAS,
  MENSAGEM_LOCADORAS_PAINEL_AVISO_DESATIVAR,
  MENSAGEM_LOCADORAS_ROTULO_CIDADE,
  MENSAGEM_LOCADORAS_ROTULO_EMAIL,
  MENSAGEM_LOCADORAS_ROTULO_NOME_FANTASIA,
  MENSAGEM_LOCADORAS_ROTULO_RAZAO_SOCIAL,
  MENSAGEM_LOCADORAS_ROTULO_TELEFONE,
  MENSAGEM_PLATAFORMA_ACAO_REATIVAR,
  MENSAGEM_PLATAFORMA_COLUNA_VEICULOS,
  MENSAGEM_PLATAFORMA_ETIQUETA_ATIVA,
  MENSAGEM_PLATAFORMA_ETIQUETA_DESATIVADA,
  MENSAGEM_PLATAFORMA_FECHAR,
} from '@/lib/mensagens';
import type { LocadoraPlataforma, LocadoraPlataformaDetalhe } from '@/types/plataformaLocadoras';
import { cidadeUfLocadora, montarEnderecoLocadora } from '../listagem/apresentacao';
import { textoOuAusente } from '@/features/plataforma/compartilhado/apresentacao';

export interface GavetaDetalheLocadoraProps {
  /** Consulta do detalhe da locadora aberta. */
  consulta: UseQueryResult<LocadoraPlataformaDetalhe, ErroApi | Error>;
  /** Ação de desativar ou reativar em andamento nesta locadora: o painel não fecha e os botões ficam em aria-disabled. */
  ocupado: boolean;
  /** Fecha o painel (o botão Fechar). A página devolve o foco. */
  aoFechar: () => void;
  /** Pede a desativação (o diálogo de confirmação fica com a tela) com o botão que pediu. */
  aoDesativar: (locadora: LocadoraPlataforma, gatilho: HTMLElement) => void;
  /** Reativa direto, sem confirmação. */
  aoReativar: (locadora: LocadoraPlataforma, gatilho: HTMLElement) => void;
}

/** Uma linha do bloco: rótulo à esquerda, valor à direita (protótipo `.kv`). */
function Linha({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 justify-between gap-4 border-t border-linha py-2.5">
      <dt className="shrink-0 text-corpo-denso text-texto-secundario">{rotulo}</dt>
      <dd className="min-w-0 break-words text-right text-corpo-denso font-semibold text-preto">{children}</dd>
    </div>
  );
}

/** Bloco do painel com título e a lista de linhas. */
function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1">
      <h3 className="text-subtitulo text-preto">{titulo}</h3>
      <dl className="flex flex-col">{children}</dl>
    </section>
  );
}

/** Conteúdo do painel com o detalhe carregado: dados, contato, endereço, números e a ação (Desativar ou Reativar). */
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
    <div className="flex flex-col gap-6 px-6 py-5">
      <Secao titulo={MENSAGEM_LOCADORAS_GAVETA_DADOS}>
        <Linha rotulo={MENSAGEM_LOCADORAS_ROTULO_RAZAO_SOCIAL}>{textoOuAusente(detalhe.razaoSocial)}</Linha>
        <Linha rotulo={MENSAGEM_LOCADORAS_ROTULO_NOME_FANTASIA}>{textoOuAusente(detalhe.nomeFantasia)}</Linha>
        <Linha rotulo={MENSAGEM_LOCADORAS_COLUNA_CNPJ}>{textoOuAusente(detalhe.cnpj)}</Linha>
        <Linha rotulo={MENSAGEM_LOCADORAS_COLUNA_CADASTRO}>{textoOuAusente(detalhe.dataCadastro)}</Linha>
      </Secao>

      <Secao titulo={MENSAGEM_LOCADORAS_GAVETA_CONTATO}>
        <Linha rotulo={MENSAGEM_LOCADORAS_ROTULO_EMAIL}>{textoOuAusente(detalhe.email)}</Linha>
        <Linha rotulo={MENSAGEM_LOCADORAS_ROTULO_TELEFONE}>
          {textoOuAusente(detalhe.telefone === null ? null : formatarTelefone(detalhe.telefone))}
        </Linha>
      </Secao>

      <Secao titulo={MENSAGEM_LOCADORAS_GAVETA_ENDERECO}>
        <Linha rotulo={MENSAGEM_LOCADORAS_ROTULO_CIDADE}>{textoOuAusente(cidadeUfLocadora(detalhe.cidade, detalhe.uf))}</Linha>
        <Linha rotulo={MENSAGEM_LOCADORAS_GAVETA_ENDERECO}>{montarEnderecoLocadora(detalhe)}</Linha>
      </Secao>

      <Secao titulo={MENSAGEM_LOCADORAS_GAVETA_NUMEROS}>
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
      </Secao>

      {detalhe.ativo ? (
        <div className="flex flex-col items-start gap-3 border-t border-linha pt-5">
          <p className="text-corpo-denso text-texto-secundario">{MENSAGEM_LOCADORAS_PAINEL_AVISO_DESATIVAR}</p>
          <Botao
            variante="perigo"
            tamanho="medio"
            icone="block"
            aria-disabled={ocupado || undefined}
            className={classeOcupado}
            onClick={(evento) => {
              if (!ocupado) aoDesativar(detalhe, evento.currentTarget);
            }}
          >
            {MENSAGEM_LOCADORAS_BOTAO_DESATIVAR}
          </Botao>
        </div>
      ) : (
        <div className="flex flex-col items-start gap-3 border-t border-linha pt-5">
          <Botao
            variante="contorno"
            tamanho="medio"
            icone="restore"
            aria-disabled={ocupado || undefined}
            className={classeOcupado}
            onClick={(evento) => {
              if (!ocupado) aoReativar(detalhe, evento.currentTarget);
            }}
          >
            {MENSAGEM_PLATAFORMA_ACAO_REATIVAR}
          </Botao>
        </div>
      )}
    </div>
  );
}

/**
 * Painel de detalhe de uma locadora (protótipo PlLocadoras.html, "Detalhes da locadora"): dados, contato, endereço e os
 * números, com Desativar ou Reativar. Fica ao lado da lista enquanto está aberto. Carregando mostra o esqueleto; erro mostra o
 * aviso com Tentar novamente. Nenhum dado de pessoa aparece aqui.
 */
export function GavetaDetalheLocadora({ consulta, ocupado, aoFechar, aoDesativar, aoReativar }: GavetaDetalheLocadoraProps) {
  const idTitulo = useId();
  const refPainel = useRef<HTMLElement>(null);
  const refTitulo = useRef<HTMLHeadingElement>(null);
  const detalhe = consulta.data;

  /** Ao abrir, o foco vai ao título do painel e o painel é levado para a vista (ver `focarPainelLateral`). Só na montagem. */
  useEffect(() => {
    focarPainelLateral(refTitulo.current, refPainel.current);
  }, []);

  // Esc fecha o painel, como o botão Fechar (o foco volta ao botão que abriu, pela página). Não fecha com ação em curso, nem
  // quando o Esc é de uma confirmação (diálogo) aberta: ver `escFechaPainelLateral`.
  useEffect(() => {
    function aoTeclarNoDocumento(evento: KeyboardEvent) {
      if (!ocupado && escFechaPainelLateral(evento, refPainel.current)) aoFechar();
    }
    document.addEventListener('keydown', aoTeclarNoDocumento);
    return () => document.removeEventListener('keydown', aoTeclarNoDocumento);
  });

  return (
    <aside
      ref={refPainel}
      aria-labelledby={idTitulo}
      aria-busy={ocupado || undefined}
      className="flex min-w-0 flex-col overflow-hidden rounded-painel border border-linha bg-branco"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 px-6 pt-6">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 ref={refTitulo} id={idTitulo} tabIndex={-1} className="text-titulo-secao text-preto focus:outline-none">
            {MENSAGEM_LOCADORAS_GAVETA_TITULO}
          </h2>
          {detalhe !== undefined && <p className="break-words text-corpo-denso text-texto-secundario">{detalhe.nomeFantasia}</p>}
        </div>
        <div className="flex items-center gap-2">
          {detalhe !== undefined &&
            (detalhe.ativo ? (
              <Etiqueta rotulo={MENSAGEM_PLATAFORMA_ETIQUETA_ATIVA} tom="sucesso" />
            ) : (
              <Etiqueta rotulo={MENSAGEM_PLATAFORMA_ETIQUETA_DESATIVADA} tom="neutro" />
            ))}
          <Botao
            variante="fantasma"
            tamanho="medio"
            icone="close"
            aria-disabled={ocupado || undefined}
            onClick={() => {
              if (!ocupado) aoFechar();
            }}
          >
            {MENSAGEM_PLATAFORMA_FECHAR}
          </Botao>
        </div>
      </div>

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
    </aside>
  );
}
