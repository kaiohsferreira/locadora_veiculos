import { Icone } from '@/components/ui';
import { formatarQuilometragem } from '@/lib/formatters';
import {
  PROPOSTA_FICHA_ANO_MODELO,
  PROPOSTA_FICHA_COR,
  PROPOSTA_FICHA_KM,
  PROPOSTA_ROTULO_ANO,
  PROPOSTA_ROTULO_PRECO,
  PROPOSTA_TITULO_FICHA,
} from '@/lib/mensagensProposta';
import type { VeiculoAVendaDetalhe } from '@/types/vendas';
import { GaleriaVeiculoProposta } from './GaleriaVeiculoProposta';
import { erroDoDetalhe, fotosDoDetalhe } from './fotosProposta';
import { textoAnos, textoCidadeUf } from './textosProposta';

export interface CartaoVeiculoPropostaProps {
  veiculo: VeiculoAVendaDetalhe;
  /** Chamado quando uma foto do carrossel falha ao carregar (a tela pode refazer a consulta uma vez). */
  aoFalharFoto?: () => void;
}

/** Usado quando o cartão não recebe `aoFalharFoto`: a falha da foto só cai no ícone, sem nova consulta. */
const semAcaoAoFalhar = () => undefined;

/** Linha da ficha técnica: rótulo à esquerda e valor à direita, separados por um fio sobre o fundo preto. */
function LinhaFicha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-preto-superficie-alta py-3 last:border-b-0">
      <dt className="text-corpo-denso text-sobre-preto-secundario">{rotulo}</dt>
      <dd className="text-right text-corpo font-semibold text-branco tabular-nums">{valor}</dd>
    </div>
  );
}

/**
 * Cartão do carro na proposta (faixa escura do protótipo): à esquerda, o carrossel de fotos com a quilometragem sobre a
 * foto; à direita, nome, "Ano, cor", "Valor anunciado à vista" com o texto do servidor, a ficha técnica e a locadora.
 *
 * Fora do protótipo por não existirem no sistema: placa, selo "Laudo Dekra", "Único dono", "Veículo Certificado", câmbio,
 * FIPE e economia, motorização, transmissão, combustível, a lista "Incluso nesta Aquisição" e endereço/test-drive do pátio.
 */
export function CartaoVeiculoProposta({ veiculo, aoFalharFoto }: CartaoVeiculoPropostaProps) {
  const nome = `${veiculo.marca} ${veiculo.modelo}`;
  const cidadeUf = textoCidadeUf(veiculo.locadoraCidade, veiculo.locadoraUf);
  const anos = textoAnos(veiculo.anoFabricacao, veiculo.anoModelo);
  const km = formatarQuilometragem(veiculo.kmAtual);
  const linhaApoio = [`${PROPOSTA_ROTULO_ANO} ${anos}`, veiculo.cor].filter(Boolean).join(', ');

  return (
    <section aria-label={nome} className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
      <div className="min-w-0 lg:col-span-7">
        <GaleriaVeiculoProposta
          fotos={fotosDoDetalhe(veiculo)}
          titulo={nome}
          erro={erroDoDetalhe(veiculo)}
          aoFalharFoto={aoFalharFoto ?? semAcaoAoFalhar}
          sobreFoto={
            <span
              className="absolute bottom-3 left-3 z-10 rounded-pilula bg-branco px-3 py-1 text-corpo-denso font-semibold tabular-nums text-preto"
              data-testid="km-sobre-foto"
            >
              {km}
            </span>
          }
        />
      </div>

      <div className="flex min-w-0 flex-col gap-6 lg:col-span-5">
        <div className="flex flex-col gap-2">
          <h2 className="largura-125 text-titulo-secao text-branco">{nome}</h2>
          <p className="text-corpo text-sobre-preto-secundario">{linhaApoio}</p>
        </div>

        <div className="flex flex-col gap-1">
          <span className="text-corpo-denso text-sobre-preto-secundario">{PROPOSTA_ROTULO_PRECO}</span>
          <p className="largura-125 text-valor-total text-branco tabular-nums" data-testid="preco-anunciado">
            {veiculo.valorVendaStr}
          </p>
        </div>

        <div>
          <h3 className="mb-1 text-corpo font-semibold text-branco">{PROPOSTA_TITULO_FICHA}</h3>
          <dl className="flex flex-col">
            <LinhaFicha rotulo={PROPOSTA_FICHA_ANO_MODELO} valor={anos} />
            <LinhaFicha rotulo={PROPOSTA_FICHA_KM} valor={km} />
            {veiculo.cor && <LinhaFicha rotulo={PROPOSTA_FICHA_COR} valor={veiculo.cor} />}
          </dl>
        </div>

        {veiculo.locadoraNomeFantasia && (
          <div className="flex items-start gap-3 rounded-bloco border border-preto-superficie-alta bg-preto-superficie p-4" data-testid="cartao-locadora">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-controle bg-branco text-preto">
              <Icone nome="pin_drop" tamanho={18} />
            </span>
            <div className="text-corpo-denso">
              <p className="font-semibold text-branco">{veiculo.locadoraNomeFantasia}</p>
              {cidadeUf && <p className="text-sobre-preto-secundario">{cidadeUf}</p>}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
