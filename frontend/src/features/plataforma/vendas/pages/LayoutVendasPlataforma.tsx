import { LayoutAbasPlataforma } from '@/features/plataforma/compartilhado/LayoutAbasPlataforma';
import { MENSAGEM_COMPRAS_ABA_PROPOSTAS, MENSAGEM_COMPRAS_ABA_VENDAS, MENSAGEM_COMPRAS_MENU_VENDAS } from '@/lib/mensagens';
import { CAMINHOS } from '@/routes/caminhos';

const ABAS_VENDAS = [
  { para: CAMINHOS.plataformaVendasSeminovos, rotulo: MENSAGEM_COMPRAS_ABA_VENDAS },
  { para: CAMINHOS.plataformaVendasPropostas, rotulo: MENSAGEM_COMPRAS_ABA_PROPOSTAS },
] as const;

/**
 * Layout das telas de vendas: título igual ao rótulo do menu, abas Vendas e Propostas de compra e a página atual (Outlet).
 * A rota pai não tem caminho: trocar de aba troca só a página, e o link da aba segue com o foco.
 */
export default function LayoutVendasPlataforma() {
  return (
    <LayoutAbasPlataforma titulo={MENSAGEM_COMPRAS_MENU_VENDAS} rotuloGrupo={MENSAGEM_COMPRAS_MENU_VENDAS} abas={ABAS_VENDAS} />
  );
}
