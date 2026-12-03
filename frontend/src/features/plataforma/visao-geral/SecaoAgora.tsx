import {
  MENSAGEM_COMPRAS_VISAO_AGORA,
  MENSAGEM_COMPRAS_VISAO_AGORA_SEM_PERIODO,
  MENSAGEM_COMPRAS_VISAO_LOCACOES_ANDAMENTO,
  MENSAGEM_COMPRAS_VISAO_LOCACOES_ATRASADAS,
  MENSAGEM_COMPRAS_VISAO_LOCADORAS_ATIVAS,
  MENSAGEM_COMPRAS_VISAO_LOCADORAS_DESATIVADAS,
  MENSAGEM_COMPRAS_VISAO_PROPOSTAS_AGUARDANDO,
  MENSAGEM_COMPRAS_VISAO_RESERVAS_ANDAMENTO,
  MENSAGEM_COMPRAS_VISAO_VEICULOS_SITUACAO,
  MENSAGEM_COMPRAS_VISAO_VER_LOCACOES,
  MENSAGEM_COMPRAS_VISAO_VER_LOCADORAS,
  MENSAGEM_COMPRAS_VISAO_VER_PROPOSTAS,
} from '@/lib/mensagens';
import { ROTULO_STATUS_RESERVA, ROTULO_STATUS_VEICULO } from '@/types/enums';
import type { VisaoAgora } from '@/types/plataformaCompras';
import { CartaoQuantidade, CartaoVisao, ListaLinhas } from './CartaoQuantidade';
import { destinoLocacoes, destinoLocadoras, destinoPropostas, destinoReservas } from './visaoGeralParametros';

export interface SecaoAgoraProps {
  agora: VisaoAgora;
}

/**
 * Seção "Agora": não depende do período. Cada número abre a lista com a situação e sem datas. A soma das reservas em
 * andamento não é link (nenhuma lista dá esse total); o cartão de veículos não é link (não há lista de veículos).
 */
export function SecaoAgora({ agora }: SecaoAgoraProps) {
  return (
    <section aria-labelledby="visao-agora" className="flex flex-col gap-3">
      <div className="flex flex-col">
        <h2 id="visao-agora" className="text-subtitulo text-navy">
          {MENSAGEM_COMPRAS_VISAO_AGORA}
        </h2>
        <p className="text-corpo-denso text-texto-suave">{MENSAGEM_COMPRAS_VISAO_AGORA_SEM_PERIODO}</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <CartaoQuantidade
          titulo={MENSAGEM_COMPRAS_VISAO_LOCADORAS_ATIVAS}
          quantidade={agora.locadorasAtivas}
          destino={{ para: destinoLocadoras('ATIVAS'), verbo: MENSAGEM_COMPRAS_VISAO_VER_LOCADORAS }}
        />
        <CartaoQuantidade
          titulo={MENSAGEM_COMPRAS_VISAO_LOCADORAS_DESATIVADAS}
          quantidade={agora.locadorasDesativadas}
          destino={{ para: destinoLocadoras('DESATIVADAS'), verbo: MENSAGEM_COMPRAS_VISAO_VER_LOCADORAS }}
        />
        <CartaoVisao titulo={MENSAGEM_COMPRAS_VISAO_VEICULOS_SITUACAO} idTitulo="visao-agora-veiculos">
          <ListaLinhas
            linhas={agora.veiculos.map((contagem) => ({
              rotulo: ROTULO_STATUS_VEICULO[contagem.situacao],
              quantidade: contagem.quantidade,
            }))}
          />
        </CartaoVisao>
        <CartaoQuantidade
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
        <CartaoQuantidade
          titulo={MENSAGEM_COMPRAS_VISAO_LOCACOES_ANDAMENTO}
          quantidade={agora.locacoesEmAndamento}
          destino={{ para: destinoLocacoes('EM_ANDAMENTO'), verbo: MENSAGEM_COMPRAS_VISAO_VER_LOCACOES }}
          linhas={[
            {
              rotulo: MENSAGEM_COMPRAS_VISAO_LOCACOES_ATRASADAS,
              quantidade: agora.locacoesAtrasadas,
              para: destinoLocacoes('ATRASADA'),
            },
          ]}
        />
        <CartaoQuantidade
          titulo={MENSAGEM_COMPRAS_VISAO_PROPOSTAS_AGUARDANDO}
          quantidade={agora.propostasAguardando}
          destino={{ para: destinoPropostas('ENVIADA'), verbo: MENSAGEM_COMPRAS_VISAO_VER_PROPOSTAS }}
        />
      </div>
    </section>
  );
}
