import { CabecalhoPaginaBackOffice } from '@/components/backoffice';
import { Etiqueta } from '@/components/ui';
import { MENSAGENS_DEVOLUCAO as M } from '@/lib/mensagensDevolucao';
import { MENSAGENS_RETIRADA } from '@/lib/mensagensRetirada';
import type { ContextoDevolucao } from '@/types/devolucao';
import { estaAtrasadaDevolucao, faseDevolucao, textoEstadoDevolucao } from '../regras/regrasDevolucao';

export interface CabecalhoDevolucaoProps {
  /** Contexto carregado; sem ele, o cabeçalho mostra só a trilha, o título e a descrição. */
  contexto: ContextoDevolucao | null;
}

/**
 * Cabeçalho da tela de devolução (protótipo BoDevolucao.html): trilha "Locações / Despacho / Devolução do veículo", título
 * com o selo de estado ("Aguardando encerramento") na mesma linha, a frase da locação e a descrição à direita. A frase da
 * locação não traz o nome do cliente: o contexto da devolução não devolve esse dado (fica de fora, ver o relato).
 */
export function CabecalhoDevolucao({ contexto }: CabecalhoDevolucaoProps) {
  const estado = contexto ? textoEstadoDevolucao(faseDevolucao(contexto)) : null;
  const atrasada = contexto !== null && estaAtrasadaDevolucao(contexto.locacao.status);
  const selo = estado !== null || atrasada ? (
    <div className="flex flex-wrap items-center gap-2">
      {estado !== null && <Etiqueta rotulo={estado} tom="pendente" />}
      {atrasada && <Etiqueta status="ATRASADA" />}
    </div>
  ) : undefined;
  return (
    <CabecalhoPaginaBackOffice
      titulo={M.titulo}
      trilha={[MENSAGENS_RETIRADA.trilhaLocacoes, MENSAGENS_RETIRADA.trilhaDespacho, M.titulo]}
      rotuloTrilha={MENSAGENS_RETIRADA.trilhaRotulo}
      descricao={contexto ? M.tabela.subtituloLocacao(contexto.locacao.idLocacao, `${contexto.marca} ${contexto.modelo}`, contexto.placa) : undefined}
      selo={selo}
      acoes={<p className="max-w-[420px] text-corpo-denso text-texto-secundario">{M.descricao}</p>}
    />
  );
}
