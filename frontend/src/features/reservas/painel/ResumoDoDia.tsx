import { MENSAGEM_RESERVAS_PAINEL_RESUMO_DO_DIA, mensagemReservasPainelOcupacao, partesResumoDoDia } from '@/lib/mensagensPainelReservas';
import type { ResumoPainelReservas } from './regrasPainelReservas';

export interface ResumoDoDiaProps {
  resumo: ResumoPainelReservas;
  /** Data de hoje como o servidor manda (dd/MM/yyyy). */
  dataStr: string;
  /**
   * Lista cortada em 200 (consulta da equipe). A frase usa os totais que o servidor manda, e o atraso sai, porque a lista
   * cortada não permite contá-lo com certeza.
   */
  listasCortadas?: boolean;
}

/**
 * Resumo do dia em frase (DESIGN.md, "Resumo em frase, com os números em negrito, no lugar de grade de cartões"): retiradas
 * programadas, devoluções previstas, vistorias pendentes e, quando há, devoluções com atraso (em vermelho). Abaixo, a
 * ocupação da frota, que o protótipo não desenha e a tela mantém.
 */
export function ResumoDoDia({ resumo, dataStr, listasCortadas = false }: ResumoDoDiaProps) {
  const partes = partesResumoDoDia(
    resumo.retiradasTotal,
    dataStr,
    resumo.devolucoesTotal,
    resumo.vistoriasPendentes,
    listasCortadas ? 0 : resumo.devolucoesComAtraso,
  );
  return (
    <section aria-label={MENSAGEM_RESERVAS_PAINEL_RESUMO_DO_DIA} className="flex flex-col gap-2">
      <p className="max-w-[980px] text-frase-visao text-pretty text-texto-apoio-escuro">
        {partes.map((parte, indice) => {
          if (!parte.destaque) return <span key={indice}>{parte.texto}</span>;
          const classe = parte.tom === 'atraso'
            ? 'font-semibold text-erro'
            : parte.tom === 'vistoria'
              ? 'font-semibold text-situacao-pendente-texto'
              : 'font-semibold text-preto';
          return (
            <b key={indice} className={classe}>
              {parte.texto}
            </b>
          );
        })}
      </p>
      <p className="text-corpo-denso text-texto-secundario">
        {mensagemReservasPainelOcupacao(resumo.taxaOcupacaoTexto, resumo.veiculosLocados, resumo.totalVeiculos)}
      </p>
    </section>
  );
}
