import { Etiqueta } from '@/components/ui';
import { MENSAGEM_COMPRAS_COLUNA_LOCADORA, MENSAGEM_COMPRAS_ETIQUETA_LOCADORA_DESATIVADA } from '@/lib/mensagens';
import { rotuloCidadeUf } from '@/features/plataforma/locadoras/listagem/apresentacao';
import { LinhaGaveta } from '@/features/plataforma/compartilhado/ElementosGaveta';

export interface DadosLocadoraCompras {
  nome: string;
  cidade: string;
  uf: string;
  desativada: boolean;
}

/**
 * Célula "Locadora" da tabela das compras: nome (com o título inteiro), cidade/UF e o selo quando a locadora está desativada.
 * Os textos ficam em 14 px (o mínimo de leitura do redesign).
 */
export function CelulaLocadora({ nome, cidade, uf, desativada }: DadosLocadoraCompras) {
  return (
    <div className="flex min-w-0 flex-col items-start gap-1">
      <span className="block max-w-full truncate text-preto" title={nome}>
        {nome}
      </span>
      <span className="text-corpo-denso text-texto-secundario">{rotuloCidadeUf(cidade, uf)}</span>
      {desativada && <Etiqueta rotulo={MENSAGEM_COMPRAS_ETIQUETA_LOCADORA_DESATIVADA} tom="pendente" />}
    </div>
  );
}

/** Linha "Locadora" da gaveta de detalhe: o mesmo conteúdo da célula, sem corte de texto. */
export function LinhaLocadoraGaveta({ nome, cidade, uf, desativada }: DadosLocadoraCompras) {
  return (
    <LinhaGaveta rotulo={MENSAGEM_COMPRAS_COLUNA_LOCADORA}>
      <span className="block text-preto">{nome}</span>
      <span className="block text-corpo-denso text-texto-secundario">{rotuloCidadeUf(cidade, uf)}</span>
      {desativada && <Etiqueta rotulo={MENSAGEM_COMPRAS_ETIQUETA_LOCADORA_DESATIVADA} tom="pendente" />}
    </LinhaGaveta>
  );
}
