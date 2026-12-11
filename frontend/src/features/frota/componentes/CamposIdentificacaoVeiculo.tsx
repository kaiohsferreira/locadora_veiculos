import type { ReactNode } from 'react';
import { Campo, Select, type OpcaoSelect } from '@/components/ui';
import {
  normalizarAnoDigitado,
  normalizarChassiDigitado,
  normalizarPlacaDigitada,
  normalizarRenavamDigitado,
  normalizarTextoDigitado,
} from '@/lib/normalizacaoVeiculo';
import { opcoesCorVeiculo, opcoesMarcaVeiculo } from '@/lib/listasVeiculo';
import type { StatusVeiculo } from '@/types/enums';
import {
  MENSAGEM_VEICULO_APOIO_PLACA,
  MENSAGEM_VEICULO_ETIQUETA_OBRIGATORIOS,
  MENSAGEM_VEICULO_EMBLEMA_PLACA,
  MENSAGEM_VEICULO_PLACEHOLDER_PLACA,
  MENSAGEM_VEICULO_ROTULO_ANO_FABRICACAO,
  MENSAGEM_VEICULO_ROTULO_ANO_MODELO,
  MENSAGEM_VEICULO_ROTULO_CATEGORIA,
  MENSAGEM_VEICULO_ROTULO_CHASSI,
  MENSAGEM_VEICULO_ROTULO_COR,
  MENSAGEM_VEICULO_ROTULO_MARCA,
  MENSAGEM_VEICULO_ROTULO_MODELO,
  MENSAGEM_VEICULO_ROTULO_PLACA,
  MENSAGEM_VEICULO_ROTULO_RENAVAM,
  MENSAGEM_VEICULO_SECAO_IDENTIFICACAO,
} from '@/lib/mensagensVeiculos';
import { CampoAfixado } from './CampoAfixado';
import { CartaoSecaoVeiculo, ID_SECAO_IDENTIFICACAO } from './CartaoSecaoVeiculo';
import { SeletorStatusInicialVeiculo } from './SeletorStatusInicialVeiculo';
import type { PropsCamposVeiculo } from './tiposBlocosVeiculo';

export interface CamposIdentificacaoVeiculoProps extends PropsCamposVeiculo {
  /** Modo leitura: o seletor de cor não parece clicável. */
  somenteLeitura?: boolean;
  /**
   * Categorias do seletor (a tela monta com a lista da API, o nome e a descrição). Quem chama inclui a categoria gravada
   * do veículo, mesmo desativada, para a edição não perder o valor.
   */
  opcoesCategoria: readonly OpcaoSelect[];
  /** Aviso abaixo do seletor de categoria (carregando, erro com "Tentar de novo" ou lista vazia). Opcional. */
  apoioCategoria?: ReactNode;
  /** Trava o seletor de categoria enquanto a lista não está pronta. */
  categoriaIndisponivel?: boolean;
  /** Modo leitura: status atual do veículo, no lugar do status inicial de entrada. */
  statusAtual?: StatusVeiculo;
}

/**
 * Seção 1 da tela 05, "Identificação técnica do veículo" (protótipo): placa com o emblema BR, chassi, renavam, marca,
 * modelo, anos, cor, grupo operacional e status inicial. As linhas são flex com quebra, como o `.fr` do protótipo.
 */
export function CamposIdentificacaoVeiculo({
  valores,
  erros,
  aoMudar,
  somenteLeitura = false,
  opcoesCategoria,
  apoioCategoria,
  categoriaIndisponivel = false,
  statusAtual,
}: CamposIdentificacaoVeiculoProps) {
  return (
    <CartaoSecaoVeiculo
      id={ID_SECAO_IDENTIFICACAO}
      titulo={MENSAGEM_VEICULO_SECAO_IDENTIFICACAO}
      etiqueta={MENSAGEM_VEICULO_ETIQUETA_OBRIGATORIOS}
    >
      <div className="flex flex-wrap gap-x-4 gap-y-5">
        <div className="min-w-0 flex-[1_1_220px]">
          <CampoAfixado
            name="placa"
            rotulo={MENSAGEM_VEICULO_ROTULO_PLACA}
            prefixo={MENSAGEM_VEICULO_EMBLEMA_PLACA}
            dica={MENSAGEM_VEICULO_APOIO_PLACA}
            obrigatorio
            placeholder={MENSAGEM_VEICULO_PLACEHOLDER_PLACA}
            maxLength={7}
            autoComplete="off"
            mascara={normalizarPlacaDigitada}
            value={valores.placa}
            onChange={(evento) => aoMudar('placa', evento.target.value)}
            erro={erros.placa}
          />
        </div>
        <div className="min-w-0 flex-[1_1_220px]">
          <Campo
            name="chassi"
            rotulo={MENSAGEM_VEICULO_ROTULO_CHASSI}
            obrigatorio
            maxLength={17}
            autoComplete="off"
            mascara={normalizarChassiDigitado}
            value={valores.chassi}
            onChange={(evento) => aoMudar('chassi', evento.target.value)}
            erro={erros.chassi}
          />
        </div>
        <div className="min-w-0 flex-[1_1_220px]">
          <Campo
            name="renavam"
            rotulo={MENSAGEM_VEICULO_ROTULO_RENAVAM}
            obrigatorio
            maxLength={11}
            inputMode="numeric"
            autoComplete="off"
            mascara={normalizarRenavamDigitado}
            value={valores.renavam}
            onChange={(evento) => aoMudar('renavam', evento.target.value)}
            erro={erros.renavam}
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-5">
        <div className="min-w-0 flex-[1_1_220px]">
          <Select
            name="marca"
            rotulo={MENSAGEM_VEICULO_ROTULO_MARCA}
            opcoes={opcoesMarcaVeiculo(valores.marca)}
            obrigatorio
            value={valores.marca}
            onChange={(evento) => aoMudar('marca', evento.target.value)}
            erro={erros.marca}
          />
        </div>
        <div className="min-w-0 flex-[1_1_220px]">
          <Campo
            name="modelo"
            rotulo={MENSAGEM_VEICULO_ROTULO_MODELO}
            obrigatorio
            autoComplete="off"
            mascara={normalizarTextoDigitado}
            value={valores.modelo}
            onChange={(evento) => aoMudar('modelo', evento.target.value)}
            erro={erros.modelo}
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-5">
        <div className="min-w-0 flex-[1_1_160px]">
          <Campo
            name="anoFabricacao"
            type="number"
            rotulo={MENSAGEM_VEICULO_ROTULO_ANO_FABRICACAO}
            obrigatorio
            inputMode="numeric"
            mascara={normalizarAnoDigitado}
            value={valores.anoFabricacao}
            onChange={(evento) => aoMudar('anoFabricacao', evento.target.value)}
            erro={erros.anoFabricacao}
          />
        </div>
        <div className="min-w-0 flex-[1_1_160px]">
          <Campo
            name="anoModelo"
            type="number"
            rotulo={MENSAGEM_VEICULO_ROTULO_ANO_MODELO}
            obrigatorio
            inputMode="numeric"
            mascara={normalizarAnoDigitado}
            value={valores.anoModelo}
            onChange={(evento) => aoMudar('anoModelo', evento.target.value)}
            erro={erros.anoModelo}
          />
        </div>
        <div className="min-w-0 flex-[1_1_220px]">
          <Select
            name="cor"
            rotulo={MENSAGEM_VEICULO_ROTULO_COR}
            opcoes={opcoesCorVeiculo(valores.cor)}
            ocultarAsterisco
            disabled={somenteLeitura}
            value={valores.cor.trim()}
            onChange={(evento) => aoMudar('cor', evento.target.value)}
            erro={erros.cor}
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-5">
        <div className="flex min-w-0 flex-[1_1_220px] flex-col gap-2">
          <Select
            name="idCategoria"
            rotulo={MENSAGEM_VEICULO_ROTULO_CATEGORIA}
            opcoes={opcoesCategoria}
            obrigatorio
            disabled={categoriaIndisponivel}
            value={valores.idCategoria}
            onChange={(evento) => aoMudar('idCategoria', evento.target.value)}
            erro={erros.idCategoria}
          />
          {apoioCategoria}
        </div>
        <div className="min-w-0 flex-[1_1_220px]">
          <SeletorStatusInicialVeiculo statusAtual={statusAtual} />
        </div>
      </div>
    </CartaoSecaoVeiculo>
  );
}
