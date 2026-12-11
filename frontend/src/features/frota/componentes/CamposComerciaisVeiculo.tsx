import { mascararMoedaDigitada } from '@/lib/formatters';
import {
  MENSAGEM_VEICULO_ETIQUETA_RECEITA,
  MENSAGEM_VEICULO_PREFIXO_REAIS,
  MENSAGEM_VEICULO_ROTULO_DIARIA,
  MENSAGEM_VEICULO_ROTULO_VALOR_SEMINOVO,
  MENSAGEM_VEICULO_SECAO_COMERCIAL,
} from '@/lib/mensagensVeiculos';
import { CampoAfixado } from './CampoAfixado';
import { CartaoSecaoVeiculo, ID_SECAO_TARIFACAO } from './CartaoSecaoVeiculo';
import type { PropsCamposVeiculo } from './tiposBlocosVeiculo';

/**
 * Seção 2 da tela 05, "Parâmetros comerciais e tarifação" (protótipo): valor base da diária e valor de referência de
 * seminovo, em linha com prefixo R$. A categoria e o status inicial ficam na seção 1, como no protótipo.
 */
export function CamposComerciaisVeiculo({ valores, erros, aoMudar }: PropsCamposVeiculo) {
  return (
    <CartaoSecaoVeiculo
      id={ID_SECAO_TARIFACAO}
      titulo={MENSAGEM_VEICULO_SECAO_COMERCIAL}
      etiqueta={MENSAGEM_VEICULO_ETIQUETA_RECEITA}
    >
      <div className="flex flex-wrap gap-x-4 gap-y-5">
        <div className="min-w-0 flex-[1_1_280px]">
          <CampoAfixado
            name="valorDiaria"
            rotulo={MENSAGEM_VEICULO_ROTULO_DIARIA}
            prefixo={MENSAGEM_VEICULO_PREFIXO_REAIS}
            inputMode="decimal"
            obrigatorio
            autoComplete="off"
            mascara={mascararMoedaDigitada}
            value={valores.valorDiaria}
            onChange={(evento) => aoMudar('valorDiaria', evento.target.value)}
            erro={erros.valorDiaria}
          />
        </div>
        <div className="min-w-0 flex-[1_1_280px]">
          <CampoAfixado
            name="valorVenda"
            rotulo={MENSAGEM_VEICULO_ROTULO_VALOR_SEMINOVO}
            prefixo={MENSAGEM_VEICULO_PREFIXO_REAIS}
            inputMode="decimal"
            autoComplete="off"
            mascara={mascararMoedaDigitada}
            value={valores.valorVenda}
            onChange={(evento) => aoMudar('valorVenda', evento.target.value)}
            erro={erros.valorVenda}
          />
        </div>
      </div>
    </CartaoSecaoVeiculo>
  );
}
