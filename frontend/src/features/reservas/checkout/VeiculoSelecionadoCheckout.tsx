import { Icone } from '@/components/ui';
import { AvisoFotosReservas } from '@/features/area-cliente/reservas/componentes/AvisoFotosReservas';
import { FotoVeiculo } from '@/features/area-cliente/reservas/componentes/FotoVeiculo';
import { MENSAGENS_CHECKOUT_RESERVA as texto } from '@/lib/mensagensCheckoutReserva';
import type { VeiculoLocacao } from '@/types/veiculos';

const CARTAO = 'min-w-0 rounded-painel border border-linha bg-branco p-5 sm:p-6';

export interface VeiculoSelecionadoCheckoutProps {
  veiculo: VeiculoLocacao;
  /** Chamado quando a foto falha: a tela decide se consulta de novo. */
  aoFalharFoto: () => void;
}

/**
 * Cartão "Veículo selecionado" do checkout (`.cd` do protótipo): foto 4:3 à esquerda e, à direita, nome, categoria,
 * locadora e cidade, com o preço da diária na mesma faixa. No celular, a foto desce para baixo dos dados. O nome fica
 * antes da foto na ordem de leitura.
 */
export function VeiculoSelecionadoCheckout({ veiculo, aoFalharFoto }: VeiculoSelecionadoCheckoutProps) {
  const titulo = `${veiculo.marca} ${veiculo.modelo}`;
  const local = [veiculo.locadoraCidade, veiculo.locadoraUf].filter(Boolean).join(' – ');
  const descricao = [veiculo.categoriaNome, veiculo.anoModelo, veiculo.cor].filter(Boolean).join(', ');

  return (
    <section aria-labelledby="titulo-veiculo-checkout" className={CARTAO}>
      <h2 id="titulo-veiculo-checkout" className="text-titulo-secao text-preto">{texto.selecionado}</h2>
      <div className="mt-5 grid grid-cols-1 items-start gap-5 sm:grid-cols-[220px_minmax(0,1fr)] sm:gap-8">
        <div className="flex min-w-0 flex-wrap items-start justify-between gap-x-6 gap-y-3 sm:col-start-2 sm:row-start-1">
          <div className="min-w-0">
            <h3 className="largura-125 break-words text-modelo-destaque text-preto">{titulo}</h3>
            {descricao && <p className="mt-1 break-words text-corpo text-texto-secundario">{descricao}</p>}
            <p className="mt-2 flex items-start gap-2 text-apoio-leitura text-texto-secundario">
              <Icone nome="location_on" tamanho={18} />
              <span className="min-w-0 break-words">{[veiculo.locadoraNomeFantasia, local].filter(Boolean).join(', ')}</span>
            </p>
          </div>
          <p className="shrink-0 leading-none text-preto">
            <span className="largura-125 text-preco-diaria font-semibold">{veiculo.valorDiariaStr}</span>{' '}
            <span className="text-corpo-denso text-texto-secundario">{texto.porDia}</span>
          </p>
        </div>
        <div className="min-w-0 space-y-2 sm:col-start-1 sm:row-start-1">
          <FotoVeiculo
            fotoCapa={veiculo.fotos[0]}
            descricao={titulo}
            aoFalhar={aoFalharFoto}
            className="aspect-[4/3] w-full rounded-zona"
            tamanhoIcone={48}
          />
          {veiculo.erroFotos && (
            <div className="[&>output]:mb-0">
              <AvisoFotosReservas mensagem={veiculo.erroFotos} />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
