import { BotaoLink } from '@/components/ui';
import { MENSAGEM_RESERVAS_BUSCAR_VEICULO, MENSAGEM_RESERVAS_TITULO_PAGINA, mensagemReservasCabecalho } from '@/lib/mensagens';
import { CAMINHOS } from '@/routes/caminhos';

export interface CabecalhoReservasProps {
  /** Nome do cliente, vindo da sessão. */
  nome: string;
}

/**
 * Título "Minhas reservas", o texto de boas-vindas e o botão "Buscar um veículo" à direita (Reservas.html). O botão leva
 * ao início, como o botão de busca do protótipo.
 */
export function CabecalhoReservas({ nome }: CabecalhoReservasProps) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div className="flex min-w-0 flex-col gap-1.5">
        <h1 className="largura-125 break-words text-titulo-pagina text-preto">{MENSAGEM_RESERVAS_TITULO_PAGINA}</h1>
        <p className="text-texto-secundario">{mensagemReservasCabecalho(nome)}</p>
      </div>
      <BotaoLink to={CAMINHOS.inicio}>{MENSAGEM_RESERVAS_BUSCAR_VEICULO}</BotaoLink>
    </header>
  );
}
