import { Icone } from '@/components/ui';
import { VALOR_AUSENTE, formatarQuilometragem } from '@/lib/formatters';
import { MENSAGENS_COBRANCAS_EXTRAS } from '@/lib/mensagensCobrancasExtras';
import { MENSAGENS_DEVOLUCAO as M } from '@/lib/mensagensDevolucao';
import type { ContextoDevolucao, ResultadoEncerramento } from '@/types/devolucao';
import { textoCaucaoEncerrada } from '../regras/regrasDevolucao';

export interface EstadoFinalizadaProps {
  contexto: ContextoDevolucao;
  /** Resposta do encerramento desta sessão. Nula ao reabrir a locação: o contexto traz só o que o GET devolve. */
  resultado: ResultadoEncerramento | null;
}

/** Locação encerrada (anexo, tela 06, estado D): só leitura, sem formulário e sem botão de encerrar. */
export function EstadoFinalizada({ contexto, resultado }: EstadoFinalizadaProps) {
  const dataEfetiva = resultado?.locacao.dataDevolucaoEfetivaStr ?? contexto.comparacao?.saida.dataHoraStr ?? null;
  const total = resultado?.locacao.valorTotalStr ?? contexto.valorTotalPrevistoStr ?? VALOR_AUSENTE;
  const caucao = resultado ? textoCaucaoEncerrada(resultado) : null;
  const pagamentos = resultado
    ? [resultado.cobrancas.idPagamentoDiaria, resultado.cobrancas.idPagamentoCobrancaExtra].filter((id): id is number => id !== null)
    : [];
  return (
    <section aria-labelledby="locacao-encerrada" className="flex min-w-0 flex-col gap-4 rounded-painel border border-linha bg-branco p-6">
      <div className="flex flex-wrap items-center gap-3">
        <span className="inline-flex items-center gap-1 rounded-pilula bg-situacao-neutra-fundo px-3 py-1 text-corpo-denso font-semibold text-situacao-neutra-texto">
          <Icone nome="check_circle" tamanho={16} />
          <span>{M.finalizadaSelo}</span>
        </span>
        <h2 id="locacao-encerrada" className="text-titulo-secao break-words text-preto">
          {dataEfetiva !== null ? M.finalizadaTitulo(dataEfetiva) : M.finalizadaSelo}
        </h2>
      </div>
      <p className="text-corpo-denso font-semibold text-preto">{M.valorTotalLocacao(total)}</p>
      {resultado && (
        <p className="text-corpo-denso text-preto">
          {M.veiculoEstado(resultado.veiculo.status === 'DISPONIVEL', formatarQuilometragem(resultado.veiculo.kmAtual))}
        </p>
      )}
      {caucao !== null && <p className="text-corpo-denso text-preto">{caucao}</p>}
      {pagamentos.map(id => <p key={id} className="text-corpo-denso text-preto">{MENSAGENS_COBRANCAS_EXTRAS.pagamentoLancado(id)}</p>)}
      {resultado && resultado.avisos.length > 0 && (
        <output className="block rounded-bloco bg-situacao-pendente-fundo p-3 text-corpo-denso text-situacao-pendente-texto">
          <ul className="flex flex-col gap-2">
            {resultado.avisos.map(aviso => <li key={aviso} className="break-words">{aviso}</li>)}
          </ul>
        </output>
      )}
    </section>
  );
}
