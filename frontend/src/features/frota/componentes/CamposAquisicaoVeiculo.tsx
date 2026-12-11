import { Campo } from '@/components/ui';
import { normalizarKmDigitado, normalizarTextoDigitado } from '@/lib/normalizacaoVeiculo';
import {
  MENSAGEM_VEICULO_ETIQUETA_AUDITORIA,
  MENSAGEM_VEICULO_ROTULO_DATA_COMPRA,
  MENSAGEM_VEICULO_ROTULO_FORNECEDOR,
  MENSAGEM_VEICULO_ROTULO_NOTA_FISCAL,
  MENSAGEM_VEICULO_ROTULO_ODOMETRO,
  MENSAGEM_VEICULO_SECAO_AQUISICAO,
  MENSAGEM_VEICULO_SUFIXO_KM,
} from '@/lib/mensagensVeiculos';
import { CampoAfixado } from './CampoAfixado';
import { CartaoSecaoVeiculo, ID_SECAO_AQUISICAO } from './CartaoSecaoVeiculo';
import type { PropsCamposVeiculo } from './tiposBlocosVeiculo';

/**
 * Seção 3 da tela 05, "Registro de aquisição e fornecedor" (protótipo): data da compra (opcional), odômetro de entrega
 * (obrigatório, aceita zero, com KM colado), fornecedor e nota fiscal de compra (opcionais, dados internos da locadora).
 */
export function CamposAquisicaoVeiculo({ valores, erros, aoMudar }: PropsCamposVeiculo) {
  return (
    <CartaoSecaoVeiculo
      id={ID_SECAO_AQUISICAO}
      titulo={MENSAGEM_VEICULO_SECAO_AQUISICAO}
      etiqueta={MENSAGEM_VEICULO_ETIQUETA_AUDITORIA}
    >
      <div className="flex flex-wrap gap-x-4 gap-y-5">
        <div className="min-w-0 flex-[1_1_280px]">
          <Campo
            name="dataAquisicao"
            type="date"
            rotulo={MENSAGEM_VEICULO_ROTULO_DATA_COMPRA}
            value={valores.dataAquisicao}
            onChange={(evento) => aoMudar('dataAquisicao', evento.target.value)}
            erro={erros.dataAquisicao}
          />
        </div>
        <div className="min-w-0 flex-[1_1_280px]">
          <CampoAfixado
            name="kmAtual"
            type="number"
            rotulo={MENSAGEM_VEICULO_ROTULO_ODOMETRO}
            sufixo={MENSAGEM_VEICULO_SUFIXO_KM}
            inputMode="numeric"
            obrigatorio
            mascara={normalizarKmDigitado}
            value={valores.kmAtual}
            onChange={(evento) => aoMudar('kmAtual', evento.target.value)}
            erro={erros.kmAtual}
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-5">
        <div className="min-w-0 flex-[1_1_280px]">
          <Campo
            name="fornecedor"
            rotulo={MENSAGEM_VEICULO_ROTULO_FORNECEDOR}
            autoComplete="off"
            mascara={normalizarTextoDigitado}
            value={valores.fornecedor}
            onChange={(evento) => aoMudar('fornecedor', evento.target.value)}
            erro={erros.fornecedor}
          />
        </div>
        <div className="min-w-0 flex-[1_1_280px]">
          <Campo
            name="numeroNotaFiscalCompra"
            rotulo={MENSAGEM_VEICULO_ROTULO_NOTA_FISCAL}
            autoComplete="off"
            mascara={normalizarTextoDigitado}
            value={valores.numeroNotaFiscalCompra}
            onChange={(evento) => aoMudar('numeroNotaFiscalCompra', evento.target.value)}
            erro={erros.numeroNotaFiscalCompra}
          />
        </div>
      </div>
    </CartaoSecaoVeiculo>
  );
}
