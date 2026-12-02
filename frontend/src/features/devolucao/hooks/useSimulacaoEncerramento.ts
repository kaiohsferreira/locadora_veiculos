import { useQuery } from '@tanstack/react-query';
import { buscarApuracaoCobrancasExtras, simularCobrancasExtras } from '@/api/cobrancasExtras';
import type { CalculoCobrancasExtras } from '@/types/cobrancasExtras';
import { chaveSimulacaoEncerramento } from './chavesDevolucao';

/**
 * Detalhamento das cobranças extras para o cartão da tela 06. Prioriza a apuração registrada, inclusive com total zero;
 * só simula quando ainda não existe apuração. O total confirmado vem do contexto. Só roda com a vistoria de saída registrada e
 * para quem pode encerrar; a chave muda com a vistoria de saída, para não mostrar uma memória antiga.
 */
export function useSimulacaoEncerramento(id: number, versaoSaida: number | null, habilitada: boolean) {
  const consulta = useQuery<CalculoCobrancasExtras>({
    queryKey: [...chaveSimulacaoEncerramento(id), versaoSaida],
    queryFn: async ({ signal }) => {
      const apuracao = await buscarApuracaoCobrancasExtras(id, signal);
      return apuracao !== null ? apuracao.calculo : simularCobrancasExtras(id);
    },
    enabled: habilitada && versaoSaida !== null,
    retry: false,
    gcTime: 0,
  });
  // Durante a atualização, contexto e memória podem representar versões diferentes.
  // Todos os consumidores aguardam uma consulta bem-sucedida antes de exibir a memória.
  return { ...consulta, data: consulta.isFetching || consulta.isError ? undefined : consulta.data };
}
