import { BotaoLink } from '@/components/ui';
import {
  MENSAGEM_LOCACOES_DESCRICAO,
  MENSAGEM_LOCACOES_NOVA_RESERVA,
  MENSAGEM_LOCACOES_TITULO_PAGINA,
} from '@/lib/mensagensLocacoesCliente';
import { CAMINHOS } from '@/routes/caminhos';

/**
 * Título "Minhas locações", a descrição e o botão "Nova reserva" à direita (Locacoes.html). O botão leva ao início, onde
 * a pessoa busca um veículo para reservar.
 */
export function CabecalhoLocacoes() {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div className="flex min-w-0 flex-col gap-1.5">
        <h1 className="largura-125 break-words text-titulo-pagina text-preto">{MENSAGEM_LOCACOES_TITULO_PAGINA}</h1>
        <p className="text-texto-secundario">{MENSAGEM_LOCACOES_DESCRICAO}</p>
      </div>
      <BotaoLink to={CAMINHOS.inicio} icone="add">
        {MENSAGEM_LOCACOES_NOVA_RESERVA}
      </BotaoLink>
    </header>
  );
}
