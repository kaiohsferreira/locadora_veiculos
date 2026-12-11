import type { ReactNode } from 'react';
import { Botao, Esqueleto, Placa, Tabela, type ColunaTabela } from '@/components/ui';
import { colunaLocadora } from '@/features/consulta-plataforma/componentes/colunaLocadora';
import { LinhaLocadoraConsulta } from '@/features/consulta-plataforma/componentes/LinhaLocadoraConsulta';
import { descreverPrazo, proporcaoVigenciaDecorrida } from '@/features/seguros/regras/vencimento';
import {
  SEGUROS_BOTAO_EDITAR,
  SEGUROS_COLUNA_ACOES,
  SEGUROS_COLUNA_APOLICE,
  SEGUROS_COLUNA_PREMIO,
  SEGUROS_COLUNA_SEGURADORA,
  SEGUROS_COLUNA_STATUS,
  SEGUROS_COLUNA_VEICULO,
  SEGUROS_COLUNA_VIGENCIA_PRAZOS,
  SEGUROS_FILTRAR_POR_VEICULO,
  SEGUROS_LEGENDA_TABELA,
  textoMarcaModelo,
  textoPeriodoVigencia,
  textoVigenciaDecorrida,
} from '@/lib/mensagensSeguros';
import type { OpcaoLocadoraConsulta } from '@/types/consultaPlataforma';
import type { Apolice } from '@/types/seguros';
import { EtiquetaVencimento } from './EtiquetaVencimento';

/** Abre a edição de uma apólice; o gatilho é o botão que a pediu (para devolver o foco quando a gaveta fechar). */
type AoEditarApolice = (apolice: Apolice, gatilho: HTMLElement) => void;

export interface TabelaApolicesProps {
  itens: readonly Apolice[];
  carregando: boolean;
  /** Conteúdo quando a lista vem vazia. */
  vazio: ReactNode;
  /**
   * Edição da apólice (botão Editar). Só quem cria e altera apólice recebe a função (Z7); sem ela, a linha não tem o botão.
   */
  aoEditar?: AoEditarApolice;
  /** Clicar na placa filtra as apólices daquele veículo. */
  aoFiltrarVeiculo: (apolice: Apolice) => void;
  /** Só a equipe da plataforma: entra a coluna "Locadora" (depois da placa) e a linha no celular. */
  mostrarLocadora?: boolean;
  /** Opções carregadas do filtro (cidade, UF e desativada); `undefined` enquanto carregam ou com erro. */
  opcoesLocadoras?: readonly OpcaoLocadoraConsulta[];
}

/**
 * Placa como botão de filtro (a caixa da placa, protótipo `.pl`). Alvo de 40 px na linha da tabela e de 44 px no cartão do
 * celular.
 */
function BotaoPlaca({
  apolice,
  aoFiltrarVeiculo,
  alvo = 'tabela',
}: {
  apolice: Apolice;
  aoFiltrarVeiculo: (apolice: Apolice) => void;
  alvo?: 'tabela' | 'cartao';
}) {
  // Marca e modelo vêm numa linha pequena sob a placa (desenho BoSeguros); sem os dados, a linha não existe.
  const linhaModelo = textoMarcaModelo(apolice.marcaVeiculo, apolice.modeloVeiculo);
  return (
    <span className="flex flex-col items-start">
      <button
        type="button"
        onClick={() => aoFiltrarVeiculo(apolice)}
        title={SEGUROS_FILTRAR_POR_VEICULO}
        className={`inline-flex items-center rounded-miudo text-left ${alvo === 'cartao' ? 'min-h-11' : 'min-h-10'}`}
      >
        <Placa placa={apolice.placaVeiculo} />
      </button>
      {linhaModelo !== null && <span className="text-corpo-denso text-texto-secundario">{linhaModelo}</span>}
    </span>
  );
}

/** Seguradora em negrito. */
function Seguradora({ apolice }: { apolice: Apolice }) {
  return <span className="font-semibold text-preto">{apolice.seguradora}</span>;
}

/** Número da apólice com a cobertura embaixo (cortada, com o texto inteiro no title). */
function ApoliceCobertura({ apolice }: { apolice: Apolice }) {
  return (
    <span className="flex flex-col">
      <span className="text-preto tabular-nums">{apolice.numeroApolice}</span>
      {apolice.cobertura && (
        <span className="max-w-[12rem] truncate text-corpo-denso text-texto-secundario" title={apolice.cobertura}>
          {apolice.cobertura}
        </span>
      )}
    </span>
  );
}

/**
 * Vigência "início a fim", a barra do quanto já passou (com o texto para leitor de tela) e o prazo embaixo ("Faltam N dias.
 * Requer renovação imediata"), em destaque quando vence em até 60 dias.
 */
function VigenciaPrazo({ apolice }: { apolice: Apolice }) {
  const prazo = descreverPrazo(apolice);
  const decorrida = proporcaoVigenciaDecorrida(apolice);
  return (
    <span className="flex flex-col gap-1">
      <span className="whitespace-nowrap text-preto tabular-nums">{textoPeriodoVigencia(apolice.dataInicioStr, apolice.dataFimStr)}</span>
      <figure aria-label={textoVigenciaDecorrida(decorrida)} className="m-0 block h-2 max-w-[220px] overflow-hidden rounded-pilula bg-linha-clara">
        <span
          aria-hidden="true"
          className={`block h-full rounded-pilula motion-reduce:transition-none ${prazo.destaque ? 'bg-erro' : 'bg-preto'}`}
          style={{ width: `${decorrida}%` }}
        />
      </figure>
      <span
        className={prazo.destaque ? 'text-corpo-denso font-bold text-erro-texto' : 'text-corpo-denso text-texto-secundario'}
        data-testid="prazo-apolice"
      >
        {prazo.texto}
      </span>
    </span>
  );
}

/** Botão de editar a apólice: 40 px dentro da linha da tabela, 44 px no cartão do celular. */
function BotaoEditar({ apolice, aoEditar, tamanho }: { apolice: Apolice; aoEditar: AoEditarApolice; tamanho: 'pequeno' | 'medio' }) {
  return (
    <Botao
      variante="contorno"
      tamanho={tamanho}
      onClick={(evento) => aoEditar(apolice, evento.currentTarget)}
      aria-label={`${SEGUROS_BOTAO_EDITAR} ${apolice.numeroApolice}`}
    >
      {SEGUROS_BOTAO_EDITAR}
    </Botao>
  );
}

/**
 * Apólices da página (protótipo BoSeguros): tabela no computador e lista de cartões no celular, com as mesmas informações.
 * O prêmio é o texto do servidor (valorPremioStr) e o status sempre tem texto (EtiquetaVencimento).
 *
 * Fora do desenho por não existirem no sistema: o modelo do veículo (a apólice não traz marca nem modelo), a foto, o
 * botão "Renovar" e a parcela mensal do prêmio.
 */
export function TabelaApolices({
  itens,
  carregando,
  vazio,
  aoEditar,
  aoFiltrarVeiculo,
  mostrarLocadora = false,
  opcoesLocadoras,
}: TabelaApolicesProps) {
  const colunas: readonly ColunaTabela<Apolice>[] = [
    { chave: 'veiculo', titulo: SEGUROS_COLUNA_VEICULO, renderizar: (apolice) => <BotaoPlaca apolice={apolice} aoFiltrarVeiculo={aoFiltrarVeiculo} /> },
    ...(mostrarLocadora
      ? [colunaLocadora<Apolice>((apolice) => ({ idLocadora: apolice.idLocadora, nomeLocadora: apolice.nomeLocadora }), opcoesLocadoras)]
      : []),
    { chave: 'seguradora', titulo: SEGUROS_COLUNA_SEGURADORA, renderizar: (apolice) => <Seguradora apolice={apolice} /> },
    { chave: 'apolice', titulo: SEGUROS_COLUNA_APOLICE, renderizar: (apolice) => <ApoliceCobertura apolice={apolice} /> },
    { chave: 'vigencia', titulo: SEGUROS_COLUNA_VIGENCIA_PRAZOS, renderizar: (apolice) => <VigenciaPrazo apolice={apolice} /> },
    {
      chave: 'premio',
      titulo: SEGUROS_COLUNA_PREMIO,
      renderizar: (apolice) => apolice.valorPremioStr,
      alinhamento: 'direita',
      classe: 'whitespace-nowrap font-semibold tabular-nums',
    },
    { chave: 'status', titulo: SEGUROS_COLUNA_STATUS, renderizar: (apolice) => <EtiquetaVencimento apolice={apolice} /> },
    {
      chave: 'acoes',
      titulo: SEGUROS_COLUNA_ACOES,
      alinhamento: 'direita',
      renderizar: (apolice) => (aoEditar ? <BotaoEditar apolice={apolice} aoEditar={aoEditar} tamanho="pequeno" /> : null),
    },
  ];

  // Sem edição (aoEditar), a coluna de ações não tem nada a mostrar: some inteira (cabeçalho, células, esqueleto e vazio).
  const colunasVisiveis = aoEditar ? colunas : colunas.filter((coluna) => coluna.chave !== 'acoes');

  return (
    <>
      <div className="hidden md:block">
        <Tabela<Apolice>
          colunas={colunasVisiveis}
          dados={itens}
          obterChave={(apolice) => apolice.idSeguro}
          legenda={SEGUROS_LEGENDA_TABELA}
          carregando={carregando}
          vazio={vazio}
        />
      </div>

      <div className="md:hidden">
        {carregando ? (
          <div className="flex flex-col gap-3 p-4" aria-busy="true">
            <Esqueleto className="h-28 w-full" />
            <Esqueleto className="h-28 w-full" />
          </div>
        ) : itens.length === 0 ? (
          vazio
        ) : (
          <ul className="divide-y divide-linha" aria-label={SEGUROS_LEGENDA_TABELA}>
            {itens.map((apolice) => (
              <li key={apolice.idSeguro} className="flex flex-col gap-2 py-4">
                <div className="flex items-start justify-between gap-2">
                  <BotaoPlaca apolice={apolice} aoFiltrarVeiculo={aoFiltrarVeiculo} alvo="cartao" />
                  <EtiquetaVencimento apolice={apolice} />
                </div>
                {mostrarLocadora && (
                  <LinhaLocadoraConsulta
                    crua={{ idLocadora: apolice.idLocadora, nomeLocadora: apolice.nomeLocadora }}
                    opcoes={opcoesLocadoras}
                  />
                )}
                <Seguradora apolice={apolice} />
                <ApoliceCobertura apolice={apolice} />
                <VigenciaPrazo apolice={apolice} />
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-preto tabular-nums">{apolice.valorPremioStr}</span>
                  {aoEditar && <BotaoEditar apolice={apolice} aoEditar={aoEditar} tamanho="medio" />}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
