import { useId } from 'react';
import { EstadoErro, EstadoVazio, Esqueleto } from '@/components/ui';
import { AvisoFotoCapaFrota } from '@/features/frota/componentes/AvisoFotoCapaFrota';
import { primeiraMensagemErroFotoCapa } from '@/lib/fotosVeiculo';
import { formatarNumero } from '@/lib/formatters';
import {
  MENSAGEM_MANUTENCAO_ALERTAS_TITULO,
  MENSAGEM_MANUTENCAO_COLUNA_ACAO,
  MENSAGEM_MANUTENCAO_COLUNA_CICLO,
  MENSAGEM_MANUTENCAO_COLUNA_QUILOMETRAGEM,
  MENSAGEM_MANUTENCAO_ERRO_ALERTAS,
  MENSAGEM_MANUTENCAO_NENHUM_ALERTA,
  MENSAGEM_MANUTENCAO_COLUNA_VEICULO_ALERTA,
  MENSAGEM_MANUTENCAO_TENTAR_DE_NOVO,
  mensagemManutencaoAlertasVencidos,
  mensagemManutencaoIntervalo,
  mensagemManutencaoSeloAlertas,
} from '@/lib/mensagens';
import { LinhaAlertaRevisao } from '@/features/manutencao/componentes/LinhaAlertaRevisao';
import type { OpcaoLocadoraConsulta } from '@/types/consultaPlataforma';
import type { TipoManutencao } from '@/types/enums';
import type { AlertasRevisaoRetorno } from '@/types/manutencao';

export interface ListaAlertasRevisaoProps {
  /** Primeira carga: aparecem os esqueletos. */
  carregando: boolean;
  /** Mensagem de erro do alerta (já convertida), ou nulo quando não há erro. */
  mensagemErro: string | null;
  /** A nova tentativa está em andamento. */
  tentando: boolean;
  /** Alertas da API. Nulo enquanto não há dados. */
  alertas: AlertasRevisaoRetorno | undefined;
  aoTentarNovamente: () => void;
  aoAbrirOrdem: (idVeiculo: number, tipoInicial?: TipoManutencao) => void;
  aoVerHistorico: (idVeiculo: number) => void;
  aoFalharFotoCapa: () => void;
  /** Equipe da plataforma (só consulta): as linhas não mostram Bloquear p/ oficina nem Abrir ordem. Padrão falso. */
  somenteConsulta?: boolean;
  /** Equipe da plataforma: a locadora embaixo da placa de cada veículo. Padrão falso. */
  mostrarLocadora?: boolean;
  /** Opções carregadas do filtro de locadora, para a linha "Locadora" das linhas. */
  opcoesLocadoras?: readonly OpcaoLocadoraConsulta[];
}

/**
 * Bloco "Veículos próximos da revisão" (protótipo BoManutencao.html, seção 1): frase de resumo à direita do título e a
 * tabela de alertas, com a barra do ciclo. A frase cita quantos estão vencidos só quando a lista traz todos (sem o teto),
 * para não contar a menos. Com erro ou sem alertas, mostra a mensagem; os outros blocos seguem.
 */
export function ListaAlertasRevisao({
  carregando,
  mensagemErro,
  tentando,
  alertas,
  aoTentarNovamente,
  aoAbrirOrdem,
  aoVerHistorico,
  aoFalharFotoCapa,
  somenteConsulta = false,
  mostrarLocadora = false,
  opcoesLocadoras,
}: ListaAlertasRevisaoProps) {
  const idTitulo = useId();
  const itens = alertas?.itens ?? [];
  const erroCapa = primeiraMensagemErroFotoCapa(itens);
  const total = alertas?.total ?? 0;
  // A lista pode vir cortada: o número de vencidos só vale quando ela traz todos os alertas.
  const listaCompleta = alertas !== undefined && itens.length === total;
  const vencidos = listaCompleta ? itens.filter((alerta) => alerta.situacao === 'VENCIDA').length : 0;

  return (
    <section aria-labelledby={idTitulo} aria-busy={carregando || undefined} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 border-b border-preto pb-3 sm:flex-row sm:items-end sm:justify-between">
        <h2 id={idTitulo} className="text-titulo-secao text-preto">
          {MENSAGEM_MANUTENCAO_ALERTAS_TITULO}
        </h2>
        {alertas !== undefined && (
          <p className="text-corpo-denso text-texto-secundario">
            {vencidos > 0 && (
              <>
                <strong className="font-semibold text-erro-texto">
                  {mensagemManutencaoAlertasVencidos(vencidos, formatarNumero(vencidos))}
                </strong>
                {total > 0 ? ', ' : '. '}
              </>
            )}
            {total > 0 && `${mensagemManutencaoSeloAlertas(total, formatarNumero(total))}. `}
            {mensagemManutencaoIntervalo(formatarNumero(alertas.intervaloRevisaoKm))}.
          </p>
        )}
      </div>

      {carregando && (
        <div className="flex flex-col gap-3">
          {[0, 1, 2].map((indice) => (
            <Esqueleto key={indice} className="h-14 w-full rounded-controle" />
          ))}
        </div>
      )}

      {!carregando && mensagemErro !== null && (
        <EstadoErro
          titulo={MENSAGEM_MANUTENCAO_ERRO_ALERTAS}
          mensagem={mensagemErro}
          aoTentarNovamente={aoTentarNovamente}
          tentando={tentando}
          rotuloTentarNovamente={MENSAGEM_MANUTENCAO_TENTAR_DE_NOVO}
        />
      )}

      {!carregando && mensagemErro === null && alertas !== undefined && itens.length === 0 && (
        <EstadoVazio titulo={MENSAGEM_MANUTENCAO_NENHUM_ALERTA} icone="directions_car" />
      )}

      {!carregando && mensagemErro === null && itens.length > 0 && (
        <>
          {erroCapa !== null && <AvisoFotoCapaFrota mensagem={erroCapa} />}
          <div className="w-full overflow-x-auto">
            <table aria-label={MENSAGEM_MANUTENCAO_ALERTAS_TITULO} className="w-full min-w-[860px] border-collapse text-left text-corpo-denso">
              <thead>
                <tr className="border-b border-preto">
                  <th scope="col" className="w-[30%] px-3 pb-3 pt-0 text-left font-semibold text-texto-secundario">
                    {MENSAGEM_MANUTENCAO_COLUNA_VEICULO_ALERTA}
                  </th>
                  <th scope="col" className="w-[16%] px-3 pb-3 pt-0 text-right font-semibold text-texto-secundario">
                    {MENSAGEM_MANUTENCAO_COLUNA_QUILOMETRAGEM}
                  </th>
                  <th scope="col" className="w-[36%] px-3 pb-3 pt-0 text-left font-semibold text-texto-secundario">
                    {MENSAGEM_MANUTENCAO_COLUNA_CICLO}
                  </th>
                  <th scope="col" className="w-[18%] px-3 pb-3 pt-0 text-right font-semibold text-texto-secundario">
                    {MENSAGEM_MANUTENCAO_COLUNA_ACAO}
                  </th>
                </tr>
              </thead>
              <tbody>
                {itens.map((alerta) => (
                  <LinhaAlertaRevisao
                    key={alerta.idVeiculo}
                    alerta={alerta}
                    aoAbrirOrdem={aoAbrirOrdem}
                    aoVerHistorico={aoVerHistorico}
                    aoFalharFotoCapa={aoFalharFotoCapa}
                    somenteConsulta={somenteConsulta}
                    mostrarLocadora={mostrarLocadora}
                    opcoesLocadoras={opcoesLocadoras}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
