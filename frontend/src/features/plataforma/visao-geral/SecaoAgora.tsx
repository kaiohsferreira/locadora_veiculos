import { BarraProporcional, type ParteBarra } from '@/components/ui/BarraProporcional';
import type { SituacaoVisual } from '@/components/ui/situacoes';
import { formatarNumero } from '@/lib/formatters';
import {
  MENSAGEM_COMPRAS_VISAO_AGORA,
  MENSAGEM_COMPRAS_VISAO_AGORA_SEM_PERIODO,
  MENSAGEM_COMPRAS_VISAO_LOCACOES_ANDAMENTO,
  MENSAGEM_COMPRAS_VISAO_LOCACOES_ATRASADAS,
  MENSAGEM_COMPRAS_VISAO_LOCADORAS_ATIVAS,
  MENSAGEM_COMPRAS_VISAO_LOCADORAS_DESATIVADAS,
  MENSAGEM_COMPRAS_VISAO_PROPOSTAS_AGUARDANDO,
  MENSAGEM_COMPRAS_VISAO_RESERVAS_ANDAMENTO,
  MENSAGEM_COMPRAS_VISAO_TOTAL,
  MENSAGEM_COMPRAS_VISAO_VEICULOS_SITUACAO,
  MENSAGEM_COMPRAS_VISAO_VER_LOCACOES,
  MENSAGEM_COMPRAS_VISAO_VER_LOCADORAS,
  MENSAGEM_COMPRAS_VISAO_VER_PROPOSTAS,
  MENSAGEM_PLATAFORMA_VISAO_APOIO_PROPOSTAS,
} from '@/lib/mensagens';
import { ROTULO_STATUS_RESERVA, ROTULO_STATUS_VEICULO } from '@/types/enums';
import type { VisaoAgora } from '@/types/plataformaCompras';
import { ItemVisao } from './CartaoQuantidade';
import { destinoLocacoes, destinoLocadoras, destinoPropostas, destinoReservas } from './visaoGeralParametros';

export interface SecaoAgoraProps {
  agora: VisaoAgora;
}

/** Cor de cada situação de veículo na barra (a mesma da legenda). Situação sem cor própria cai na neutra. */
const SITUACAO_VEICULO_VISUAL: Partial<Record<string, SituacaoVisual>> = {
  DISPONIVEL: 'disponivel',
  LOCADO: 'neutra',
  MANUTENCAO: 'pendente',
  RESERVADO: 'reservada',
};

/**
 * Seção "Agora" (protótipo PlVisao.html, `.sr`): não depende do período. Cada número abre a lista com a situação e sem datas.
 * A soma das reservas em andamento não é link (nenhuma lista dá esse total), e a barra de veículos não tem link (não há
 * lista de veículos).
 */
export function SecaoAgora({ agora }: SecaoAgoraProps) {
  const partesVeiculos: ParteBarra[] = agora.veiculos.map((contagem) => ({
    chave: contagem.situacao,
    rotulo: ROTULO_STATUS_VEICULO[contagem.situacao],
    valor: contagem.quantidade,
    situacao: SITUACAO_VEICULO_VISUAL[contagem.situacao] ?? 'neutra',
    textoValor: formatarNumero(contagem.quantidade),
  }));
  const totalVeiculos = agora.veiculos.reduce((soma, contagem) => soma + contagem.quantidade, 0);

  return (
    <section aria-labelledby="visao-agora" className="flex flex-col gap-2">
      <div className="flex flex-col gap-1">
        <h2 id="visao-agora" className="text-titulo-secao text-preto">
          {MENSAGEM_COMPRAS_VISAO_AGORA}
        </h2>
        <p className="text-corpo-denso text-texto-secundario">{MENSAGEM_COMPRAS_VISAO_AGORA_SEM_PERIODO}</p>
      </div>

      <div>
        <ItemVisao
          titulo={MENSAGEM_COMPRAS_VISAO_LOCADORAS_ATIVAS}
          quantidade={agora.locadorasAtivas}
          linhas={[
            {
              rotulo: MENSAGEM_COMPRAS_VISAO_LOCADORAS_DESATIVADAS,
              quantidade: agora.locadorasDesativadas,
              para: destinoLocadoras('DESATIVADAS'),
            },
          ]}
          destino={{ para: destinoLocadoras('ATIVAS'), verbo: MENSAGEM_COMPRAS_VISAO_VER_LOCADORAS }}
        />
        <ItemVisao
          titulo={MENSAGEM_COMPRAS_VISAO_RESERVAS_ANDAMENTO}
          quantidade={agora.reservasEmAndamento}
          linhas={[
            {
              rotulo: ROTULO_STATUS_RESERVA.ATIVA,
              quantidade: agora.reservasAtivas,
              para: destinoReservas('ATIVA'),
            },
            {
              rotulo: ROTULO_STATUS_RESERVA.CONFIRMADA,
              quantidade: agora.reservasConfirmadas,
              para: destinoReservas('CONFIRMADA'),
            },
          ]}
        />
        <ItemVisao
          titulo={MENSAGEM_COMPRAS_VISAO_LOCACOES_ANDAMENTO}
          quantidade={agora.locacoesEmAndamento}
          linhas={[
            {
              rotulo: MENSAGEM_COMPRAS_VISAO_LOCACOES_ATRASADAS,
              quantidade: agora.locacoesAtrasadas,
              para: destinoLocacoes('ATRASADA'),
            },
          ]}
          destino={{ para: destinoLocacoes('EM_ANDAMENTO'), verbo: MENSAGEM_COMPRAS_VISAO_VER_LOCACOES }}
        />
        <ItemVisao
          titulo={MENSAGEM_COMPRAS_VISAO_PROPOSTAS_AGUARDANDO}
          quantidade={agora.propostasAguardando}
          subtitulo={MENSAGEM_PLATAFORMA_VISAO_APOIO_PROPOSTAS}
          destino={{ para: destinoPropostas('ENVIADA'), verbo: MENSAGEM_COMPRAS_VISAO_VER_PROPOSTAS }}
        />
      </div>

      <section aria-labelledby="visao-agora-veiculos" className="flex flex-col gap-3 pt-4">
        <h3 id="visao-agora-veiculos" className="text-subtitulo text-preto">
          {MENSAGEM_COMPRAS_VISAO_VEICULOS_SITUACAO}
        </h3>
        <BarraProporcional rotuloGrafico={MENSAGEM_COMPRAS_VISAO_VEICULOS_SITUACAO} partes={partesVeiculos} />
        <p className="text-corpo-denso text-texto-secundario">
          {MENSAGEM_COMPRAS_VISAO_TOTAL}{' '}
          <span className="font-semibold text-preto">{formatarNumero(totalVeiculos)}</span>
        </p>
      </section>
    </section>
  );
}
