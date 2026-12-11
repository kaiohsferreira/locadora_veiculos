import { Botao, ImagemVeiculo, Placa } from '@/components/ui';
import { LinhaLocadoraConsulta } from '@/features/consulta-plataforma/componentes/LinhaLocadoraConsulta';
import { urlDaImagem } from '@/lib/fotosVeiculo';
import { formatarPlaca, formatarQuilometragem } from '@/lib/formatters';
import {
  MENSAGEM_MANUTENCAO_BLOQUEAR_OFICINA,
  MENSAGEM_MANUTENCAO_BOTAO_ABRIR_ORDEM,
  MENSAGEM_MANUTENCAO_PROXIMA_ROTULO,
  MENSAGEM_MANUTENCAO_VER_HISTORICO,
  mensagemFotoAlt,
} from '@/lib/mensagens';
import {
  faixaDoAlerta,
  larguraBarraCiclo,
  textoCicloDoAlerta,
  textoFaltamDoAlerta,
  type FaixaAlerta,
} from '@/features/manutencao/alertas/faixaAlerta';
import type { OpcaoLocadoraConsulta } from '@/types/consultaPlataforma';
import type { TipoManutencao } from '@/types/enums';
import type { AlertaRevisaoRetorno } from '@/types/manutencao';

/** Classes de cada faixa, só com tokens (protótipo BoManutencao.html, `.cy`, `.cy.hot`, `.cy.warm` e `.t` do faltam). */
interface EstiloFaixaLinha {
  /** Barra preenchida do ciclo. */
  barra: string;
  /** Texto do "Faltam" e do "Passou", na coluna do ciclo. */
  textoFaltam: string;
}

const ESTILO_POR_FAIXA: Readonly<Record<FaixaAlerta, EstiloFaixaLinha>> = {
  VERMELHA: { barra: 'bg-erro', textoFaltam: 'font-semibold text-erro-texto' },
  LARANJA: { barra: 'bg-situacao-pendente-bolinha', textoFaltam: 'font-semibold text-situacao-pendente-texto' },
  NEUTRA: { barra: 'bg-preto', textoFaltam: 'text-texto-apoio-escuro' },
};

export interface LinhaAlertaRevisaoProps {
  alerta: AlertaRevisaoRetorno;
  /**
   * Abre o modal de abrir ordem com o veículo preenchido. Bloquear p/ Oficina passa o tipo Preventiva; Abrir ordem não
   * passa tipo (o campo fica vazio).
   */
  aoAbrirOrdem: (idVeiculo: number, tipoInicial?: TipoManutencao) => void;
  /** Filtra a tabela pelas ordens deste veículo (Ver histórico). */
  aoVerHistorico: (idVeiculo: number) => void;
  /** Chamado na primeira falha da capa (a página refaz a consulta, uma vez por visita). */
  aoFalharFotoCapa: () => void;
  /** Equipe da plataforma (só consulta): some Bloquear p/ oficina e Abrir ordem; Ver histórico fica. Padrão falso. */
  somenteConsulta?: boolean;
  /** Equipe da plataforma: mostra a locadora embaixo da placa. Padrão falso (para as locadoras, nada muda). */
  mostrarLocadora?: boolean;
  /** Opções carregadas do filtro (cidade, UF e desativada da locadora). Ausentes enquanto carregam ou com erro. */
  opcoesLocadoras?: readonly OpcaoLocadoraConsulta[];
}

/**
 * Linha da tabela de alertas de revisão (protótipo BoManutencao.html, tabela "Veículos próximos da revisão"): veículo com
 * a placa e a capa, quilometragem atual e a próxima revisão, barra do ciclo com o texto de quanto falta e a ação. A cor
 * sai da faixa (vermelha, laranja ou preta). Vermelha: Bloquear para oficina e Ver histórico. As outras: Abrir ordem.
 */
export function LinhaAlertaRevisao({
  alerta,
  aoAbrirOrdem,
  aoVerHistorico,
  aoFalharFotoCapa,
  somenteConsulta = false,
  mostrarLocadora = false,
  opcoesLocadoras,
}: LinhaAlertaRevisaoProps) {
  const faixa = faixaDoAlerta(alerta);
  const vermelha = faixa === 'VERMELHA';
  const estilo = ESTILO_POR_FAIXA[faixa];
  const nome = `${alerta.marca} ${alerta.modelo}`;
  const textoCiclo = textoCicloDoAlerta(alerta);

  return (
    <tr className="border-b border-linha-clara transition-colors last:border-b-0 hover:bg-cinza-claro">
      <th scope="row" className="px-3 py-3 text-left align-middle font-normal">
        <div className="flex items-center gap-3">
          <ImagemVeiculo
            url={alerta.fotoCapa ? urlDaImagem(alerta.fotoCapa) : null}
            alt={mensagemFotoAlt(nome)}
            className="h-10 w-14 shrink-0 rounded-controle"
            classeFundo="bg-cinza-medio"
            tamanhoIcone={18}
            aoFalhar={aoFalharFotoCapa}
          />
          <div className="flex min-w-0 flex-col gap-1">
            <span className="font-semibold text-preto">{nome}</span>
            <Placa placa={formatarPlaca(alerta.placa)} />
            {mostrarLocadora && <LinhaLocadoraConsulta crua={alerta} opcoes={opcoesLocadoras} />}
          </div>
        </div>
      </th>

      <td className="whitespace-nowrap px-3 py-3 text-right align-middle text-corpo-denso font-medium text-preto">
        <span className="block font-semibold">{formatarQuilometragem(alerta.kmAtual)}</span>
        <span className="block text-corpo-denso text-texto-secundario">
          {MENSAGEM_MANUTENCAO_PROXIMA_ROTULO} {formatarQuilometragem(alerta.kmProximaRevisao)}
        </span>
      </td>

      <td className="px-3 py-3 align-middle">
        <figure
          aria-label={textoCiclo}
          className="m-0 h-2 w-full overflow-hidden rounded-pilula bg-linha-clara"
        >
          <div
            aria-hidden="true"
            className={`h-full rounded-pilula ${estilo.barra}`}
            style={{ width: `${larguraBarraCiclo(alerta.percentualCiclo)}%` }}
          />
        </figure>
        <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-corpo-denso text-texto-secundario">
          <span>{textoCiclo}</span>
          <span className={`whitespace-nowrap ${estilo.textoFaltam}`}>{textoFaltamDoAlerta(alerta)}</span>
        </div>
      </td>

      <td className="px-3 py-3 text-right align-middle">
        {(vermelha || !somenteConsulta) && (
          <div className="flex flex-wrap items-center justify-end gap-2">
            {vermelha && !somenteConsulta && (
              <Botao
                variante="perigo"
                tamanho="pequeno"
                icone="lock"
                onClick={() => aoAbrirOrdem(alerta.idVeiculo, 'PREVENTIVA')}
              >
                {MENSAGEM_MANUTENCAO_BLOQUEAR_OFICINA}
              </Botao>
            )}
            {vermelha && (
              <Botao variante="fantasma" tamanho="pequeno" icone="history" onClick={() => aoVerHistorico(alerta.idVeiculo)}>
                {MENSAGEM_MANUTENCAO_VER_HISTORICO}
              </Botao>
            )}
            {!vermelha && !somenteConsulta && (
              <Botao variante="secundario" tamanho="pequeno" icone="calendar_today" onClick={() => aoAbrirOrdem(alerta.idVeiculo)}>
                {MENSAGEM_MANUTENCAO_BOTAO_ABRIR_ORDEM}
              </Botao>
            )}
          </div>
        )}
      </td>
    </tr>
  );
}
