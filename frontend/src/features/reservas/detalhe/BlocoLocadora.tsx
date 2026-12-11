import { Icone } from '@/components/ui';
import { MENSAGENS_BUSCA } from '@/lib/mensagensBusca';
import { MENSAGENS_DETALHE_VEICULO as texto } from '@/lib/mensagensDetalheVeiculo';
import type { VeiculoLocacao } from '@/types/veiculos';
import { iniciaisLocadora } from './iniciaisLocadora';

/**
 * Bloco "Locadora" (Veiculo.html): cartão cinza com as iniciais em círculo preto, o nome fantasia e a cidade de retirada.
 * Usa só os dados que a API já devolve no detalhe (nome fantasia, cidade e UF). Endereço de rua e telefone não vêm no contrato.
 */
export function BlocoLocadora({ veiculo }: { veiculo: VeiculoLocacao }) {
  const cidadeUf = MENSAGENS_BUSCA.cidadeUf(veiculo.locadoraCidade, veiculo.locadoraUf);
  const iniciais = iniciaisLocadora(veiculo.locadoraNomeFantasia);

  return (
    <section aria-labelledby="titulo-locadora" className="flex flex-col gap-5">
      <h2 id="titulo-locadora" className="text-titulo-bloco text-preto">{texto.locadora}</h2>
      <div className="flex items-center gap-4 rounded-painel bg-cinza-medio p-5">
        <span
          aria-hidden="true"
          className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full bg-preto text-iniciais-locadora text-branco"
        >
          {iniciais}
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <p className="break-words text-valor-ficha text-preto">{veiculo.locadoraNomeFantasia}</p>
          <p className="flex items-center gap-1.5 break-words text-corpo-denso text-texto-secundario">
            <Icone nome="location_on" tamanho={16} className="shrink-0" />
            <span className="min-w-0">{texto.retiradaEm(cidadeUf)}</span>
          </p>
        </div>
      </div>
    </section>
  );
}
