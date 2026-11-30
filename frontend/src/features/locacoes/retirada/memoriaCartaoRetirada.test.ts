import { describe, expect, it } from 'vitest';
import type { DadosCaucaoAbertura } from '@/types/retirada';
import { tentativaAindaPertence, type TentativaCartaoRetirada } from './memoriaCartaoRetirada';

function dados(token: string): DadosCaucaoAbertura {
  return { caucaoTokenCartao: token, caucaoMetodoPagamentoId: 'visa', caucaoEmissorId: 12, caucaoIdentificadorDispositivo: 'device-test' };
}

describe('ownership da tentativa completa em memória', () => {
  it.each(['outra-reserva', 'outra-sessao', 'outra-configuracao'])('sucesso antigo não apaga tentativa de %s', async (mudanca) => {
    const tentativaA: TentativaCartaoRetirada = { vinculo: 'sessao-A:8', configuracao: 'public-A', payload: dados('token-antigo') };
    const tentativaB: TentativaCartaoRetirada = { vinculo: mudanca === 'outra-reserva' ? 'sessao-A:9' : mudanca === 'outra-sessao' ? 'sessao-B:8' : 'sessao-A:8', configuracao: mudanca === 'outra-configuracao' ? 'public-B' : 'public-A', payload: dados('token-novo') };
    let memoria: TentativaCartaoRetirada | null = tentativaA;
    let concluir: (() => void) | undefined;
    const respostaA = new Promise<void>((resolve) => { concluir = resolve; }).then(() => {
      if (tentativaAindaPertence(memoria, tentativaA)) memoria = null;
    });
    memoria = tentativaB;
    concluir?.(); await respostaA;
    expect(memoria).toBe(tentativaB);
    // An ambiguous B response retains all four fields for a manual retry.
    expect(memoria?.payload).toBe(tentativaB.payload);
  });
  it('outra tentativa do mesmo vínculo e configuração também está protegida', () => {
    const primeira: TentativaCartaoRetirada = { vinculo: 'sessao:8', configuracao: 'public-A', payload: dados('token-primeiro') };
    const segunda: TentativaCartaoRetirada = { ...primeira, payload: dados('token-segundo') };
    expect(tentativaAindaPertence(segunda, primeira)).toBe(false);
    expect(tentativaAindaPertence(primeira, primeira)).toBe(true);
    expect(tentativaAindaPertence(null, primeira)).toBe(false);
  });
});
