import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { buscarVeiculoAVenda } from '@/api/vendas';
import type { ErroApi } from '@/types/api';
import type { VeiculoAVendaDetalhe } from '@/types/vendas';
import { chaveVeiculoAVenda } from './chavesVendas';

/** Detalhe público do seminovo, com a galeria, para o cartão do carro da proposta. Sem id válido, a consulta não roda. */
export function useVeiculoAVenda(idVeiculo: number | null): UseQueryResult<VeiculoAVendaDetalhe, ErroApi | Error> {
  return useQuery<VeiculoAVendaDetalhe, ErroApi | Error>({
    queryKey: chaveVeiculoAVenda(idVeiculo),
    queryFn: () => buscarVeiculoAVenda(idVeiculo as number),
    enabled: idVeiculo !== null,
  });
}
