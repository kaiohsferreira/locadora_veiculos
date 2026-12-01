import { Select } from '@/components/ui';
import { MENSAGEM_VEICULO_ROTULO_STATUS_ATUAL, MENSAGEM_VEICULO_ROTULO_STATUS_INICIAL } from '@/lib/mensagensVeiculos';
import { STATUS_INICIAL_VEICULO_TRAVADO } from '@/lib/listasVeiculo';
import { ROTULO_STATUS_VEICULO, type StatusVeiculo } from '@/types/enums';

export interface SeletorStatusInicialVeiculoProps {
  /**
   * Modo leitura: o status atual do veículo, no lugar do status inicial de entrada. Sem ele (edição e cadastro), o campo
   * é o status inicial travado.
   */
  statusAtual?: StatusVeiculo;
}

/**
 * Status da tela 05, travado e desabilitado. No cadastro e na edição é o status inicial de entrada (RF-02): o veículo nasce
 * disponível e o servidor decide no cadastro, então nada é escolhido nem enviado. No modo leitura mostra o status atual do
 * veículo, com o rótulo do projeto, para quem só consulta não ler "Disponível" de um veículo em manutenção.
 */
export function SeletorStatusInicialVeiculo({ statusAtual }: SeletorStatusInicialVeiculoProps) {
  if (statusAtual !== undefined) {
    const opcaoAtual = { valor: statusAtual, rotulo: ROTULO_STATUS_VEICULO[statusAtual] };
    return (
      <Select
        variante="desenho"
        destaque
        name="statusAtual"
        rotulo={MENSAGEM_VEICULO_ROTULO_STATUS_ATUAL}
        opcoes={[opcaoAtual]}
        opcaoVazia={false}
        defaultValue={statusAtual}
        disabled
        ocultarAsterisco
      />
    );
  }
  return (
    <Select
      variante="desenho"
      destaque
      name="statusInicial"
      rotulo={MENSAGEM_VEICULO_ROTULO_STATUS_INICIAL}
      opcoes={[STATUS_INICIAL_VEICULO_TRAVADO]}
      opcaoVazia={false}
      defaultValue={STATUS_INICIAL_VEICULO_TRAVADO.valor}
      disabled
      ocultarAsterisco
    />
  );
}
