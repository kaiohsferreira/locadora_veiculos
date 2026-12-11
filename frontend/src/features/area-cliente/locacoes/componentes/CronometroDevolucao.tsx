import { Icone } from '@/components/ui';
import {
  calcularContagemRegressiva,
  doisDigitos,
  locacaoEstaAtrasada,
} from '@/features/area-cliente/locacoes/regrasLocacoes';
import { VALOR_AUSENTE } from '@/lib/formatters';
import {
  mensagemLocacoesFaltam,
  mensagemLocacoesProgresso,
  mensagemLocacoesTolerancia,
  MENSAGEM_LOCACOES_CRONOMETRO_TITULO,
  MENSAGEM_LOCACOES_DENTRO_DO_PRAZO,
  MENSAGEM_LOCACOES_PRAZO_VENCIDO,
  MENSAGEM_LOCACOES_UNIDADES_CRONOMETRO,
} from '@/lib/mensagensLocacoesCliente';

export interface CronometroDevolucaoProps {
  /** Devolução prevista efetiva, como o servidor manda. A tela não recalcula a data. */
  devolucaoPrevistaEfetiva: string;
  /** Tolerância da categoria em minutos; nulo quando a categoria não tem política. */
  toleranciaAtrasoMinutos: number | null;
  /** Locação marcada como atrasada pelo servidor (status ATRASADA). */
  atrasadaServidor: boolean;
  /** Percentual da locação já percorrido (0 a 100); nulo quando não der para calcular. */
  progresso: number | null;
  /** Instante atual, vindo do relógio da tela (1 s). Recebido por prop para a marcação ser testável. */
  agora: Date;
}

interface BlocoCronometro {
  chave: keyof typeof MENSAGEM_LOCACOES_UNIDADES_CRONOMETRO;
  valor: string;
}

/**
 * Painel escuro do cronômetro da devolução (Locacoes.html, coluna da direita do cartão): título, os quatro números (dias,
 * horas, minutos, segundos), a barra de progresso com o texto visível e, embaixo, o status do prazo com a tolerância. Com
 * o prazo vencido, os números ficam em zero e o aviso diz que o atraso pode gerar cobrança extra. O tempo restante é lido
 * só como texto único, sem aria-live.
 */
export function CronometroDevolucao({
  devolucaoPrevistaEfetiva,
  toleranciaAtrasoMinutos,
  atrasadaServidor,
  progresso,
  agora,
}: CronometroDevolucaoProps) {
  const contagem = calcularContagemRegressiva(devolucaoPrevistaEfetiva, agora);
  const atrasada = locacaoEstaAtrasada(atrasadaServidor, contagem);
  const tolerancia = mensagemLocacoesTolerancia(toleranciaAtrasoMinutos);

  const blocos: BlocoCronometro[] = contagem === null
    ? (['dias', 'horas', 'minutos', 'segundos'] as const).map((chave) => ({ chave, valor: VALOR_AUSENTE }))
    : [
        { chave: 'dias', valor: doisDigitos(contagem.dias) },
        { chave: 'horas', valor: doisDigitos(contagem.horas) },
        { chave: 'minutos', valor: doisDigitos(contagem.minutos) },
        { chave: 'segundos', valor: doisDigitos(contagem.segundos) },
      ];

  const textoLeitor = contagem === null || atrasada
    ? null
    : mensagemLocacoesFaltam(contagem.dias, contagem.horas, contagem.minutos);

  return (
    <div className="flex min-w-0 flex-[1_1_380px] flex-col gap-5 bg-preto p-6 text-sobre-preto lg:p-7">
      <h3 className="text-corpo font-semibold text-sobre-preto-secundario">{MENSAGEM_LOCACOES_CRONOMETRO_TITULO}</h3>

      {textoLeitor !== null && <p className="sr-only">{textoLeitor}</p>}

      <div className="grid grid-cols-4 gap-2">
        {blocos.map(({ chave, valor }) => {
          const unidade = MENSAGEM_LOCACOES_UNIDADES_CRONOMETRO[chave];
          return (
            <div key={chave} className="flex min-w-0 flex-col">
              <span className="largura-125 block text-numero-cronometro tabular-nums">
                {valor}
              </span>
              <span className="mt-1.5 text-corpo-denso text-sobre-preto-apagado">
                <span className="sm:hidden">{unidade.curto}</span>
                <span className="hidden sm:inline">{unidade.longo}</span>
              </span>
            </div>
          );
        })}
      </div>

      {progresso !== null && (
        <div className="flex flex-col gap-2">
          <div aria-hidden="true" className="h-2 w-full overflow-hidden rounded-full bg-preto-superficie-alta">
            <div className="h-full rounded-full bg-sobre-preto" style={{ width: `${progresso}%` }} />
          </div>
          <p className="text-corpo-denso text-sobre-preto-secundario">{mensagemLocacoesProgresso(progresso)}</p>
        </div>
      )}

      <div className="mt-auto flex items-start gap-3 rounded-bloco bg-preto-superficie px-4 py-3">
        {atrasada ? (
          <Icone nome="warning" tamanho={20} className="mt-0.5 shrink-0 text-acento-foco-sobre-preto" />
        ) : (
          <Icone nome="check" tamanho={20} className="mt-0.5 shrink-0 text-sucesso-sobre-preto" />
        )}
        {atrasada ? (
          <p className="text-apoio-leitura">{MENSAGEM_LOCACOES_PRAZO_VENCIDO}</p>
        ) : (
          <div className="flex min-w-0 flex-col gap-0.5">
            <p className="text-apoio-leitura font-semibold">{MENSAGEM_LOCACOES_DENTRO_DO_PRAZO}</p>
            {tolerancia !== null && <p className="text-corpo-denso text-sobre-preto-secundario">{tolerancia}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
