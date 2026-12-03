import { LayoutAbasPlataforma } from '@/features/plataforma/compartilhado/LayoutAbasPlataforma';
import { MENSAGEM_COMPRAS_ABA_LOCACOES, MENSAGEM_COMPRAS_ABA_RESERVAS, MENSAGEM_COMPRAS_MENU_ALUGUEIS } from '@/lib/mensagens';
import { CAMINHOS } from '@/routes/caminhos';

const ABAS_ALUGUEIS = [
  { para: CAMINHOS.plataformaAlugueisReservas, rotulo: MENSAGEM_COMPRAS_ABA_RESERVAS },
  { para: CAMINHOS.plataformaAlugueisLocacoes, rotulo: MENSAGEM_COMPRAS_ABA_LOCACOES },
] as const;

/**
 * Layout das telas de aluguéis: título igual ao rótulo do menu, abas Reservas e Locações e a página atual (Outlet). A rota
 * pai não tem caminho: trocar de aba troca só a página, e o link da aba segue com o foco.
 */
export default function LayoutAlugueisPlataforma() {
  return (
    <LayoutAbasPlataforma
      titulo={MENSAGEM_COMPRAS_MENU_ALUGUEIS}
      rotuloGrupo={MENSAGEM_COMPRAS_MENU_ALUGUEIS}
      abas={ABAS_ALUGUEIS}
    />
  );
}
