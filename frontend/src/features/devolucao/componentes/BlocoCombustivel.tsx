import { SEGMENTOS_COMBUSTIVEL, descreverNivelCombustivel } from '@/components/ui/calculoCombustivel';
import { VALOR_AUSENTE } from '@/lib/formatters';

export interface BlocoCombustivelProps {
  /** Nível exato de 0 a 1 gravado no servidor; nulo quando a vistoria não tem o combustível. */
  nivel: number | null;
  /** Mostra só a fração ("5/8") em vez do texto completo com o nome do ponto e o percentual. */
  somenteFracao?: boolean;
  /** Divergência na devolução: os segmentos cheios ficam em laranja de alerta (o texto ao lado diz a divergência). */
  divergente?: boolean;
}

/**
 * Medidor de combustível da tabela de comparação (protótipo, `.fu`): oito barras, cheias até o oitavo mais próximo do nível
 * exato (N1). As barras são decorativas (aria-hidden); o texto ao lado é o que a leitura de tela anuncia. Só tokens.
 */
export function BlocoCombustivel({ nivel, somenteFracao = false, divergente = false }: BlocoCombustivelProps) {
  if (nivel === null) return <p className="text-corpo-denso text-texto-secundario">{VALOR_AUSENTE}</p>;
  // Separador padrão (", "), como no protótipo da devolução ("6 de 8, 3/4 de tanque").
  const descricao = descreverNivelCombustivel(nivel);
  const segmentos = Array.from({ length: SEGMENTOS_COMBUSTIVEL }, (_, indice) => indice < descricao.oitavos);
  const texto = somenteFracao ? `${descricao.oitavos}/${SEGMENTOS_COMBUSTIVEL}` : descricao.texto;
  return (
    <div className="flex flex-col gap-2">
      <div aria-hidden="true" className="flex gap-[3px]">
        {segmentos.map((cheio, indice) => (
          <span
            key={indice}
            className={`h-3 flex-1 rounded-brilho motion-reduce:transition-none ${
              cheio ? (divergente ? 'bg-situacao-pendente-bolinha' : 'bg-preto') : 'bg-linha'
            }`}
          />
        ))}
      </div>
      <p className={`text-corpo-denso ${divergente ? 'font-semibold text-situacao-pendente-texto' : 'text-texto-secundario'}`}>{texto}</p>
    </div>
  );
}
