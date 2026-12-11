import { MENSAGENS_DETALHE_VEICULO as texto } from '@/lib/mensagensDetalheVeiculo';
import type { VeiculoLocacao } from '@/types/veiculos';

interface CampoFicha {
  rotulo: string;
  valor: string | number | null;
}

/** Ficha do veículo (Veiculo.html): seis campos em grade de linhas finas de 1 px. A locadora fica no bloco próprio. */
export function FichaVeiculo({ veiculo }: { veiculo: VeiculoLocacao }) {
  const campos: CampoFicha[] = [
    { rotulo: texto.marca, valor: veiculo.marca },
    { rotulo: texto.modelo, valor: veiculo.modelo },
    { rotulo: texto.anoFabricacao, valor: veiculo.anoFabricacao },
    { rotulo: texto.anoModelo, valor: veiculo.anoModelo },
    { rotulo: texto.cor, valor: veiculo.cor },
    { rotulo: texto.categoria, valor: veiculo.categoriaNome },
  ];

  return (
    <section aria-labelledby="titulo-ficha" className="flex flex-col gap-5">
      <h2 id="titulo-ficha" className="text-titulo-bloco text-preto">{texto.ficha}</h2>
      <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(240px,100%),1fr))] gap-px overflow-hidden rounded-painel border border-linha bg-linha">
        {campos.map((campo) => campo.valor && (
          <div key={campo.rotulo} className="flex min-w-0 flex-col gap-1 bg-branco px-5 py-[18px]">
            <dt className="text-corpo-denso text-texto-secundario">{campo.rotulo}</dt>
            <dd className="break-words text-valor-ficha text-preto">{campo.valor}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
