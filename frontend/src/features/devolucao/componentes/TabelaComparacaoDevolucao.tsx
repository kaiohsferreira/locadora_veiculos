import type { ReactNode } from 'react';
import { SeloGravidade } from '@/components/ui';
import { VALOR_AUSENTE, formatarMoeda, formatarNumero } from '@/lib/formatters';
import { MENSAGENS_DEVOLUCAO as M } from '@/lib/mensagensDevolucao';
import type { CalculoCobrancasExtras } from '@/types/cobrancasExtras';
import type { AvariaComparacao, VistoriaDevolucao } from '@/types/devolucao';
import { avariasNumeradas, kmRodados, numeroNovaAvaria } from '../regras/regrasDevolucao';
import { BlocoCombustivel } from './BlocoCombustivel';

/** Divergência de combustível (só com a memória da simulação): oitavos faltantes e o valor da reposição. */
export interface DivergenciaCombustivel {
  oitavos: number;
  reposicaoStr: string;
}

export interface TabelaComparacaoDevolucaoProps {
  /** Vistoria de entrada (retirada). */
  entrada: VistoriaDevolucao;
  /** Vistoria de saída (devolução); nula enquanto a devolução não foi registrada. */
  saida: VistoriaDevolucao | null;
  /** Avarias registradas na entrada, na ordem da vistoria. */
  avariasEntrada: readonly AvariaComparacao[];
  /** Novas avarias da devolução. */
  novas: readonly AvariaComparacao[];
  /** Avarias que a comparação não conseguiu classificar (registro legado). */
  indeterminadas: readonly AvariaComparacao[];
  comparacaoRealizada: boolean;
  /** Franquia contratada no texto da simulação; nula quando a simulação não está disponível para o cargo. */
  franquia: string | null;
  /** Memória do cálculo do servidor; nula quando não está disponível para o cargo. */
  memoria: CalculoCobrancasExtras | null;
  /** Divergência de combustível; nula quando não há falta ou a memória não está disponível. */
  divergencia: DivergenciaCombustivel | null;
}

const CLASSE_CABECALHO = 'border-b border-preto pb-3 text-left text-corpo-denso font-semibold text-texto-secundario';
const CLASSE_CELULA = 'border-b border-linha-clara py-3 pr-4 align-top text-corpo-denso text-preto last:pr-0';

/**
 * Tabela "Retirada e devolução, lado a lado" da tela de devolução (protótipo BoDevolucao.html): registro, odômetro,
 * combustível e avarias, com a retirada, a devolução e a diferença. Só mostra; os valores vêm do servidor. A numeração das
 * novas avarias continua depois das da entrada (N10, item 5). Em tela estreita a tabela rola dentro do próprio contêiner.
 */
export function TabelaComparacaoDevolucao({
  entrada, saida, avariasEntrada, novas, indeterminadas, comparacaoRealizada, franquia, memoria, divergencia,
}: TabelaComparacaoDevolucaoProps) {
  const rodados = saida === null ? null : kmRodados(entrada, saida);
  return (
    <section aria-labelledby="tabela-comparacao-devolucao" className="flex flex-col gap-4">
      <h2 id="tabela-comparacao-devolucao" className="text-titulo-secao text-preto">{M.tabela.titulo}</h2>
      <div className="w-full overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse">
          <caption className="sr-only">{M.tabela.legenda}</caption>
          <thead>
            <tr>
              <th scope="col" className={`w-[22%] ${CLASSE_CABECALHO}`}>{M.tabela.item}</th>
              <th scope="col" className={`w-[24%] ${CLASSE_CABECALHO}`}>{M.colunaRetirada}</th>
              <th scope="col" className={`w-[24%] ${CLASSE_CABECALHO}`}>{M.colunaDevolucao}</th>
              <th scope="col" className={`w-[30%] ${CLASSE_CABECALHO}`}>{M.tabela.diferenca}</th>
            </tr>
          </thead>
          <tbody>
            <LinhaTabela
              titulo={M.tabela.linhaRegistro}
              retirada={<>
                <Destaque texto={entrada.dataHoraStr} />
                {entrada.operadorStr && <Apoio texto={M.tabela.operador(entrada.operadorStr)} />}
              </>}
              devolucao={saida === null ? <Apoio texto={M.tabela.saidaPendente} /> : <>
                <Destaque texto={saida.dataHoraStr} />
                {saida.operadorStr && <Apoio texto={M.tabela.operador(saida.operadorStr)} />}
              </>}
              diferenca={memoria === null ? null : memoria.atraso.valor > 0
                ? <span className="font-semibold text-situacao-pendente-texto">{M.tabela.atrasoDiferenca(formatarMoeda(memoria.atraso.valor))}</span>
                : <span className="text-texto-secundario">{M.tabela.dentroDoPrazo(memoria.atraso.toleranciaAtrasoMinutos)}</span>}
            />

            <LinhaTabela
              titulo={M.tabela.linhaOdometro}
              retirada={<>
                <Numero texto={formatarNumero(entrada.kmRegistrado)} />
                {franquia !== null && <Apoio texto={M.tabela.franquiaContratada(franquia)} />}
              </>}
              devolucao={saida === null ? null : <>
                <Numero texto={formatarNumero(saida.kmRegistrado)} />
                {rodados !== null && <Apoio texto={M.tabela.kmRodados(formatarNumero(rodados))} />}
              </>}
              diferenca={rodados === null || memoria === null ? null : <>
                <span className="font-semibold text-situacao-pendente-texto">{M.tabela.deltaKm(formatarNumero(rodados))}</span>
                <Apoio texto={M.tabela.cobrancaExcedente(formatarMoeda(memoria.quilometragem.valor))} />
              </>}
            />

            <LinhaTabela
              titulo={M.tabela.linhaCombustivel}
              retirada={<BlocoCombustivel nivel={entrada.nivelCombustivel} />}
              devolucao={saida === null ? null : <BlocoCombustivel nivel={saida.nivelCombustivel} somenteFracao divergente={divergencia !== null} />}
              diferenca={divergencia !== null ? <>
                <span className="font-semibold text-situacao-pendente-texto">
                  {divergencia.oitavos === 0 ? M.divergenciaAbaixoDeUmOitavo : M.divergencia(divergencia.oitavos)}
                </span>
                <Apoio texto={M.tabela.cobrancaReposicao(divergencia.reposicaoStr)} />
              </> : memoria === null ? null : <span className="text-texto-secundario">{M.tabela.semCobranca}</span>}
            />

            <LinhaTabela
              titulo={M.tabela.linhaAvarias}
              retirada={<>
                <Destaque texto={M.tabela.avariasEntrada(avariasEntrada.length)} />
                {avariasEntrada.length === 0 ? <Apoio texto={M.tabela.avariasEntradaVazio} /> : (
                  <ul className="mt-1 flex flex-col gap-2">
                    {avariasNumeradas(avariasEntrada).map(({ posicao, avaria }) => (
                      <li key={avaria.idAvaria} className="flex flex-col">
                        <span className="break-words font-semibold">{M.avariaEntrada(posicao, avaria.descricao)}</span>
                        <span className="text-corpo-denso text-texto-secundario">
                          {M.avariaApoio(M.gravidades[avaria.gravidade], avaria.valorEstimado === null ? M.semValor : formatarMoeda(avaria.valorEstimado))}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </>}
              devolucao={saida === null ? null : <div className="flex flex-col gap-2">
                <Destaque texto={M.tabela.novasAvarias(novas.length)} />
                {!comparacaoRealizada && <output className="block rounded-bloco bg-cinza-medio p-3 text-corpo-denso text-texto-apoio-escuro">{M.legado}</output>}
                {novas.length === 0 ? <Apoio texto={M.tabela.novasAvariasVazio} /> : (
                  <ul className="flex flex-col gap-3">
                    {novas.map((avaria, indice) => {
                      const valor = avaria.valorEstimado === null ? M.semValor : formatarMoeda(avaria.valorEstimado);
                      return (
                        <li key={avaria.idAvaria} className="flex flex-col gap-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="break-words font-semibold">{M.novaAvaria(numeroNovaAvaria(avariasEntrada.length, indice), avaria.descricao)}</span>
                            <SeloGravidade gravidade={avaria.gravidade} />
                          </div>
                          <span className="text-corpo-denso text-texto-secundario">{M.custoReparo(avaria.descricao, valor)}</span>
                          <span className="font-semibold text-situacao-pendente-texto">{M.valorACobrar(valor)}</span>
                        </li>
                      );
                    })}
                  </ul>
                )}
                {indeterminadas.length > 0 && (
                  <ul className="flex flex-col gap-1 text-corpo-denso text-texto-secundario">
                    {indeterminadas.map(avaria => <li key={avaria.idAvaria} className="break-words">{avaria.descricao}</li>)}
                  </ul>
                )}
              </div>}
              diferenca={memoria === null ? null : memoria.avarias.valor > 0
                ? <span className="font-semibold text-situacao-pendente-texto">{M.tabela.cobrancaAvarias(formatarMoeda(memoria.avarias.valor))}</span>
                : <span className="text-texto-secundario">{M.tabela.semCobranca}</span>}
            />
          </tbody>
        </table>
      </div>
    </section>
  );
}

interface LinhaTabelaProps {
  titulo: string;
  retirada: ReactNode;
  /** Nulo enquanto a vistoria de saída não existe: a célula mostra o traço. */
  devolucao: ReactNode;
  /** Nula quando a memória do servidor não está disponível para o cargo: a célula mostra o traço. */
  diferenca: ReactNode;
}

/** Linha da tabela: o rótulo no cabeçalho da linha (`th`) e as células de retirada, devolução e diferença. */
function LinhaTabela({ titulo, retirada, devolucao, diferenca }: LinhaTabelaProps) {
  return (
    <tr>
      <th scope="row" className="border-b border-linha-clara py-3 pr-4 text-left align-top text-corpo-denso font-semibold text-preto">{titulo}</th>
      <td className={CLASSE_CELULA}><div className="flex flex-col gap-1">{retirada}</div></td>
      <td className={CLASSE_CELULA}><div className="flex flex-col gap-1">{devolucao ?? VALOR_AUSENTE}</div></td>
      <td className={CLASSE_CELULA}><div className="flex flex-col gap-1">{diferenca ?? VALOR_AUSENTE}</div></td>
    </tr>
  );
}

function Destaque({ texto }: { texto: string }) {
  return <span className="text-corpo-denso font-semibold text-preto">{texto}</span>;
}

function Numero({ texto }: { texto: string }) {
  return <span className="text-titulo-secao text-preto">{texto}</span>;
}

function Apoio({ texto }: { texto: string }) {
  return <span className="text-corpo-denso text-texto-secundario">{texto}</span>;
}
