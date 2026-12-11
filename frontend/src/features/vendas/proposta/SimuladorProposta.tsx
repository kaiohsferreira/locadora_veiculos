import { Botao, Esqueleto, Icone } from '@/components/ui';
import { formatarNumero, mascararMoedaDigitada } from '@/lib/formatters';
import {
  PROPOSTA_BARRA_MAXIMO,
  PROPOSTA_BARRA_SEM_ENTRADA,
  PROPOSTA_BOTAO_ENVIANDO,
  PROPOSTA_BOTAO_ENVIAR,
  PROPOSTA_RESULTADO_SEM_JUROS,
  PROPOSTA_RESULTADO_TITULO,
  PROPOSTA_RESUMO_AGUARDANDO,
  PROPOSTA_RESUMO_CALCULANDO,
  PROPOSTA_RESUMO_ENTRADA,
  PROPOSTA_RESUMO_FINANCIADO,
  PROPOSTA_RESUMO_NOTA,
  PROPOSTA_RESUMO_PARCELA,
  PROPOSTA_RESUMO_ULTIMA_PARCELA,
  PROPOSTA_ROTULO_ATALHOS_ENTRADA,
  PROPOSTA_ROTULO_BARRA_ENTRADA,
  PROPOSTA_ROTULO_ENTRADA,
  PROPOSTA_ROTULO_PARCELAS,
  PROPOSTA_ROTULO_VALOR_NEGOCIADO,
  PROPOSTA_SIMULADOR_TITULO,
  PROPOSTA_VALOR_TRAVADO,
  textoPrazoParcelas,
} from '@/lib/mensagensProposta';
import type { SimulacaoParcelamento, VeiculoAVenda } from '@/types/vendas';
import { converterCampos, type CamposSimulacao, type ErrosSimulacao } from './camposSimulacao';
import {
  OPCOES_PARCELAS,
  PASSO_BARRA_ENTRADA,
  PERCENTUAIS_ENTRADA,
  entradaDoPercentual,
  entradaMaximaDaBarra,
  percentualDaEntrada,
  ultimaParcelaDiferente,
} from './regrasSimulacao';
import { textoReaisInteiros } from './textosProposta';

export interface SimuladorPropostaProps {
  veiculo: Pick<VeiculoAVenda, 'valorVenda' | 'valorVendaStr'>;
  campos: CamposSimulacao;
  erros: ErrosSimulacao;
  aoMudar: (campo: keyof CamposSimulacao, valor: string) => void;
  /** Resultado da API para os valores dos campos. Nulo enquanto não há resultado desses valores. */
  simulacao: SimulacaoParcelamento | null;
  /** Os campos estão válidos, mas o resultado deles ainda não voltou: mostra "Calculando…". */
  calculando: boolean;
  /** Mensagem de erro do envio ou da simulação, já em português. */
  erro?: string | null;
  /** Texto de apoio abaixo do botão (ex.: "você vai entrar na sua conta"). */
  aviso?: string | null;
  enviando: boolean;
  /** O botão só liga com a simulação dos valores atuais. */
  podeEnviar: boolean;
  aoEnviar: () => void;
}

/** Valor da entrada no formato do campo ("31.350,00"). */
function textoCampoEntrada(valor: number): string {
  return formatarNumero(valor, 2);
}

/** Linha do resumo no painel escuro: rótulo pequeno em cima e valor em destaque embaixo. */
function ItemResumo({ rotulo, valor, testid }: { rotulo: string; valor: string; testid?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-corpo-denso text-sobre-preto-secundario">{rotulo}</dt>
      <dd className="text-corpo font-semibold text-branco tabular-nums" data-testid={testid}>
        {valor}
      </dd>
    </div>
  );
}

/**
 * Simulador da proposta (protótipo): valor negociado travado, entrada com atalhos de 10/20/30/50% e barra deslizante,
 * parcelas de 12x a 60x em seletor segmentado e, num painel escuro, o resultado com a parcela em destaque, a entrada e o
 * saldo financiado e o botão de envio. Todos os valores do resultado são os textos prontos do servidor. Sem juros
 * (aceite da P6-FE-02): os blocos de taxa, CET, carência, IOF e total com juros do desenho ficam fora.
 *
 * Fora do protótipo por não existirem no sistema: "mín. recomendada", o selo "Recomendado" do 48x, "Tem um usado na
 * troca?", "Confirmar Titular da Proposta", a caixa "Autorizo...", os três selos abaixo do botão e o aviso do CPF.
 */
export function SimuladorProposta({
  veiculo,
  campos,
  erros,
  aoMudar,
  simulacao,
  calculando,
  erro,
  aviso,
  enviando,
  podeEnviar,
  aoEnviar,
}: SimuladorPropostaProps) {
  const { valorEntrada, numeroParcelas } = converterCampos(campos);
  const entradaAtual = valorEntrada ?? 0;
  const maximoBarra = entradaMaximaDaBarra(veiculo.valorVenda);
  const valorBarra = Math.min(Math.max(entradaAtual, 0), maximoBarra);

  return (
    <section
      aria-labelledby="titulo-simulador"
      className="flex flex-col gap-6"
      data-testid="simulador"
    >
      <h2 id="titulo-simulador" className="largura-125 text-titulo-secao text-preto">
        {PROPOSTA_SIMULADOR_TITULO}
      </h2>

      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <label htmlFor="proposta-valor-negociado" className="text-corpo-denso font-semibold text-preto">
            {PROPOSTA_ROTULO_VALOR_NEGOCIADO}
          </label>
          <div className="relative flex items-center">
            <input
              id="proposta-valor-negociado"
              type="text"
              readOnly
              aria-readonly="true"
              aria-describedby="proposta-valor-negociado-nota"
              value={veiculo.valorVendaStr}
              className="h-11 w-full cursor-not-allowed rounded-controle border-[1.5px] border-linha-cinza bg-cinza-medio pl-3 pr-10 text-corpo font-bold text-preto outline-none"
            />
            <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-preto">
              <Icone nome="lock" tamanho={18} />
            </span>
          </div>
          <p id="proposta-valor-negociado-nota" className="text-corpo-denso text-texto-secundario">
            {PROPOSTA_VALOR_TRAVADO}
          </p>
        </div>

        <div className="flex flex-col gap-3 rounded-painel border border-linha p-4">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <label htmlFor="proposta-entrada" className="text-corpo-denso font-semibold text-preto">
              {PROPOSTA_ROTULO_ENTRADA}
            </label>
            <div className="relative w-full sm:w-48">
              <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 font-bold text-preto">R$</span>
              <input
                id="proposta-entrada"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={campos.entrada}
                onChange={(evento) => aoMudar('entrada', mascararMoedaDigitada(evento.target.value))}
                disabled={enviando}
                aria-invalid={erros.entrada ? true : undefined}
                aria-describedby={erros.entrada ? 'proposta-entrada-erro' : undefined}
                className="h-11 w-full rounded-controle border-[1.5px] border-borda-campo bg-branco pl-10 pr-3 text-right font-bold text-preto focus:border-preto"
              />
            </div>
          </div>
          {erros.entrada && (
            <p id="proposta-entrada-erro" className="text-corpo-denso text-erro-texto">
              {erros.entrada}
            </p>
          )}

          <fieldset className="flex flex-wrap items-center gap-2 pt-1">
            <legend className="sr-only">{PROPOSTA_ROTULO_ATALHOS_ENTRADA}</legend>
            {PERCENTUAIS_ENTRADA.map((percentual) => {
              const valor = entradaDoPercentual(veiculo.valorVenda, percentual);
              const ativo = valorEntrada !== null && valorEntrada === valor;
              return (
                <button
                  key={percentual}
                  type="button"
                  aria-pressed={ativo}
                  disabled={enviando}
                  onClick={() => aoMudar('entrada', textoCampoEntrada(valor))}
                  className={`inline-flex h-11 items-center rounded-pilula border-[1.5px] px-4 text-corpo-denso transition-colors motion-reduce:transition-none ${
                    ativo
                      ? 'border-preto bg-preto font-semibold text-branco'
                      : 'border-linha-cinza bg-branco text-preto hover:bg-cinza-medio'
                  }`}
                >
                  {percentual}% ({textoReaisInteiros(valor)})
                </button>
              );
            })}
          </fieldset>

          <div className="pt-2">
            <input
              type="range"
              aria-label={PROPOSTA_ROTULO_BARRA_ENTRADA}
              min={0}
              max={maximoBarra}
              step={PASSO_BARRA_ENTRADA}
              value={valorBarra}
              disabled={enviando || maximoBarra === 0}
              onChange={(evento) => aoMudar('entrada', textoCampoEntrada(Number(evento.target.value)))}
              className="h-11 w-full cursor-pointer accent-preto"
            />
            <div className="flex flex-wrap justify-between gap-x-3 text-corpo-denso text-texto-secundario">
              <span>R$ 0 {PROPOSTA_BARRA_SEM_ENTRADA}</span>
              <span className="font-semibold text-preto" data-testid="entrada-atual-barra">
                {textoReaisInteiros(entradaAtual)} ({percentualDaEntrada(entradaAtual, veiculo.valorVenda)}%)
              </span>
              <span>
                {textoReaisInteiros(maximoBarra)} {PROPOSTA_BARRA_MAXIMO}
              </span>
            </div>
          </div>
        </div>

        <fieldset>
          <legend className="mb-2 block text-corpo-denso font-semibold text-preto">{PROPOSTA_ROTULO_PARCELAS}</legend>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {OPCOES_PARCELAS.map((opcao) => {
              const marcado = numeroParcelas === opcao;
              return (
                <div key={opcao}>
                  <input
                    id={`proposta-parcelas-${opcao}`}
                    type="radio"
                    name="proposta-parcelas"
                    value={opcao}
                    checked={marcado}
                    disabled={enviando}
                    onChange={() => aoMudar('parcelas', String(opcao))}
                    className="peer sr-only"
                  />
                  <label
                    htmlFor={`proposta-parcelas-${opcao}`}
                    className={`flex min-h-11 cursor-pointer flex-col items-center justify-center rounded-controle border-[1.5px] px-1 py-2 transition-colors motion-reduce:transition-none peer-focus-visible:outline peer-focus-visible:outline-[3px] peer-focus-visible:outline-acento ${
                      marcado ? 'border-preto bg-preto text-branco' : 'border-linha-cinza bg-branco text-preto hover:bg-cinza-medio'
                    }`}
                  >
                    <span className="text-corpo font-bold">{`${opcao}x`}</span>
                    <span className="text-corpo-denso opacity-90">{textoPrazoParcelas(opcao)}</span>
                  </label>
                </div>
              );
            })}
          </div>
          {erros.parcelas && <p className="mt-1 text-corpo-denso text-erro-texto">{erros.parcelas}</p>}
        </fieldset>
      </div>

      <div className="flex flex-col gap-5 rounded-painel bg-preto p-5 text-sobre-preto sm:p-6" data-testid="resultado-simulacao">
        <div className="flex flex-col gap-1 border-b border-preto-superficie-alta pb-3">
          <h3 className="text-corpo font-semibold text-branco">{PROPOSTA_RESULTADO_TITULO}</h3>
          <p className="text-corpo-denso text-sobre-preto-secundario">{PROPOSTA_RESULTADO_SEM_JUROS}</p>
        </div>

        {erro && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-bloco bg-erro-fundo px-4 py-3 text-corpo-denso text-erro-texto"
          >
            <Icone nome="error" tamanho={18} className="mt-0.5" />
            <span>{erro}</span>
          </div>
        )}

        {calculando ? (
          <div className="flex flex-col gap-3" aria-live="polite" aria-busy="true">
            <p className="flex items-center gap-1 text-corpo-denso text-sobre-preto-secundario">
              <Icone nome="progress_activity" tamanho={16} className="motion-safe:animate-spin" />
              {PROPOSTA_RESUMO_CALCULANDO}
            </p>
            <Esqueleto className="h-4 w-1/2" />
            <Esqueleto className="h-10 w-3/4" />
          </div>
        ) : simulacao === null ? (
          <p className="text-corpo-denso text-sobre-preto-secundario">{PROPOSTA_RESUMO_AGUARDANDO}</p>
        ) : (
          <div className="flex flex-col gap-5" aria-live="polite">
            <div className="flex flex-col gap-2 rounded-bloco bg-preto-superficie p-4">
              <span className="text-corpo-denso text-sobre-preto-secundario">{PROPOSTA_RESUMO_PARCELA}</span>
              <p
                className="largura-125 break-words text-titulo-secao text-branco tabular-nums"
                data-testid="parcela-destaque"
              >
                {simulacao.numeroParcelas}x de {simulacao.valorParcelaStr}
              </p>
              {ultimaParcelaDiferente(simulacao.valorParcela, simulacao.valorUltimaParcela) && (
                <p className="text-corpo-denso text-sobre-preto-secundario" data-testid="ultima-parcela">
                  {PROPOSTA_RESUMO_ULTIMA_PARCELA}: {simulacao.valorUltimaParcelaStr}
                </p>
              )}
            </div>
            <dl className="grid grid-cols-2 gap-4">
              <ItemResumo rotulo={PROPOSTA_RESUMO_ENTRADA} valor={simulacao.valorEntradaStr} />
              <ItemResumo rotulo={PROPOSTA_RESUMO_FINANCIADO} valor={simulacao.valorFinanciadoStr} />
            </dl>
          </div>
        )}

        <div className="flex flex-col gap-3">
          <Botao
            variante="sobrePretoCheio"
            tamanho="grande"
            larguraTotal
            iconeDireita="arrow_forward"
            carregando={enviando}
            disabled={!podeEnviar || enviando}
            onClick={aoEnviar}
          >
            {enviando ? PROPOSTA_BOTAO_ENVIANDO : PROPOSTA_BOTAO_ENVIAR}
          </Botao>
          {aviso && <p className="text-center text-corpo-denso text-sobre-preto-secundario">{aviso}</p>}
          <p className="text-center text-corpo-denso text-sobre-preto-secundario">{PROPOSTA_RESUMO_NOTA}</p>
        </div>
      </div>
    </section>
  );
}
