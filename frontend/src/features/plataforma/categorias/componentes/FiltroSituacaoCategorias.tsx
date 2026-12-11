import { FiltroSegmentado } from '@/components/ui/FiltroSegmentado';
import { MENSAGEM_PLATAFORMA_FILTRO_GRUPO } from '@/lib/mensagens';
import type { SituacaoFiltroCategoria } from '@/types/plataforma';
import { OPCOES_SITUACAO_CATEGORIAS } from '../listagem/parametros';

export interface FiltroSituacaoCategoriasProps {
  valor: SituacaoFiltroCategoria;
  aoMudar: (situacao: SituacaoFiltroCategoria) => void;
}

/**
 * Filtro Todas, Ativas e Desativadas (protótipo PlCategorias.html, `.sgm`), com o botão escolhido em `aria-pressed`. Usa o
 * filtro segmentado do sistema; a escolha volta pelo valor da opção, sem conversão de texto.
 */
export function FiltroSituacaoCategorias({ valor, aoMudar }: FiltroSituacaoCategoriasProps) {
  return (
    <FiltroSegmentado
      rotuloGrupo={MENSAGEM_PLATAFORMA_FILTRO_GRUPO}
      valor={valor}
      aoMudar={(escolhido) => {
        const opcao = OPCOES_SITUACAO_CATEGORIAS.find((item) => item.valor === escolhido);
        if (opcao !== undefined) aoMudar(opcao.valor);
      }}
      opcoes={OPCOES_SITUACAO_CATEGORIAS.map((opcao) => ({ valor: opcao.valor, rotulo: opcao.rotulo }))}
    />
  );
}
