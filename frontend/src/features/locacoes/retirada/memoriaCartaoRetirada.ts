import type { DadosCaucaoAbertura } from '@/types/retirada';
import type { UsuarioSessao } from '@/types/autenticacao';

export interface TentativaCartaoRetirada {
  vinculo: string;
  configuracao: string;
  payload: DadosCaucaoAbertura;
}
export interface MetadadosTentativaCartao { vinculo: string; configuracao: string; }

export function identidadeSessaoCartao(usuario: UsuarioSessao | null): string {
  return usuario ? [usuario.idUsuario, usuario.idEmpresa, usuario.perfil, usuario.cargo, usuario.expiraEm].join(':') : 'SEM_SESSAO';
}

/** Ownership requires the same attempt object AND its reservation/session/configuration namespace. */
export function tentativaAindaPertence(atual: TentativaCartaoRetirada | null, esperada: TentativaCartaoRetirada): boolean {
  return atual === esperada && atual.vinculo === esperada.vinculo && atual.configuracao === esperada.configuracao && atual.payload === esperada.payload;
}
