import { useId } from 'react';
import { Paginacao } from '@/components/ui';
import { MENSAGEM_MANUTENCAO_LINHAS_POR_PAGINA, mensagemManutencaoRodapeItens } from '@/lib/mensagens';
import { OPCOES_LINHAS_POR_PAGINA_MANUTENCAO } from '@/features/manutencao/listagem/filtrosManutencao';

export interface RodapeOrdensManutencaoProps {
  pagina: number;
  tamanhoPagina: number;
  total: number;
  /** Bloqueia a paginação e o seletor enquanto a próxima página carrega. */
  desabilitada: boolean;
  aoMudarPagina: (pagina: number) => void;
  aoMudarLinhas: (tamanhoPagina: number) => void;
}

/**
 * Rodapé da tabela de ordens (protótipo BoManutencao.html): resumo, seletor de linhas por página (10, 20 e 50, padrão 20) e
 * a paginação do servidor. Usa a variante textual, que é o rodapé do protótipo (sem o separador de bolinha da variante padrão).
 */
export function RodapeOrdensManutencao({
  pagina,
  tamanhoPagina,
  total,
  desabilitada,
  aoMudarPagina,
  aoMudarLinhas,
}: RodapeOrdensManutencaoProps) {
  const idLinhas = useId();
  return (
    <Paginacao
      variante="textual"
      pagina={pagina}
      tamanhoPagina={tamanhoPagina}
      total={total}
      aoMudarPagina={aoMudarPagina}
      desabilitada={desabilitada}
      rotuloItens={mensagemManutencaoRodapeItens(total)}
      complemento={
        <div className="flex items-center gap-2">
          <label htmlFor={idLinhas} className="text-corpo-denso text-texto-secundario">
            {MENSAGEM_MANUTENCAO_LINHAS_POR_PAGINA}
          </label>
          <select
            id={idLinhas}
            value={String(tamanhoPagina)}
            disabled={desabilitada}
            onChange={(evento) => aoMudarLinhas(Number(evento.target.value))}
            className="h-11 cursor-pointer rounded-controle border border-borda-campo bg-branco px-2 text-corpo-denso text-preto disabled:cursor-not-allowed disabled:opacity-60"
          >
            {OPCOES_LINHAS_POR_PAGINA_MANUTENCAO.map((tamanho) => (
              <option key={tamanho} value={String(tamanho)}>
                {tamanho}
              </option>
            ))}
          </select>
        </div>
      }
    />
  );
}
