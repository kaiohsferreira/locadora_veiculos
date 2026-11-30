import { Icone } from '@/components/ui';
import { MENSAGENS_BUSCA } from '@/lib/mensagensBusca';
import { MENSAGENS_DETALHE_VEICULO as texto } from '@/lib/mensagensDetalheVeiculo';
import type { VeiculoLocacao } from '@/types/veiculos';

interface CampoFicha {
  rotulo: string;
  valor: string | number | null;
  /** Ícone Material Symbols do desenho 26 (ou o mais próximo, quando o desenho não tem um para o campo). */
  icone: string;
}

export function FichaVeiculo({ veiculo }: { veiculo: VeiculoLocacao }) {
  const cidadeUf = MENSAGENS_BUSCA.cidadeUf(veiculo.locadoraCidade, veiculo.locadoraUf);
  const campos: CampoFicha[] = [
    { rotulo: texto.marca, valor: veiculo.marca, icone: 'directions_car' },
    { rotulo: texto.modelo, valor: veiculo.modelo, icone: 'directions_car' },
    { rotulo: texto.anoFabricacao, valor: veiculo.anoFabricacao, icone: 'calendar_today' },
    { rotulo: texto.anoModelo, valor: veiculo.anoModelo, icone: 'calendar_today' },
    { rotulo: texto.cor, valor: veiculo.cor, icone: 'directions_car' },
    { rotulo: texto.categoria, valor: veiculo.categoriaNome, icone: 'car_rental' },
    {
      rotulo: texto.locadora,
      valor: [veiculo.locadoraNomeFantasia, cidadeUf].filter(Boolean).join(' · '),
      icone: 'place',
    },
  ];

  return (
    <section aria-labelledby="titulo-ficha" className="rounded-cartao border border-borda bg-branco p-4 shadow-cartao sm:p-6">
      <h2 id="titulo-ficha" className="text-marca text-navy">{texto.ficha}</h2>
      <dl className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
        {campos.map((campo) => campo.valor && (
          <div key={campo.rotulo} className="flex min-w-0 items-start gap-2 rounded-cartao bg-steel-fundo p-3 transition-colors hover:bg-steel-suave">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-cartao bg-navy/10 text-navy-profundo">
              <Icone nome={campo.icone} tamanho={24} />
            </span>
            <div className="flex min-w-0 flex-col">
              <dt className="text-micro text-texto-apoio">{campo.rotulo}</dt>
              <dd className="break-words text-corpo-denso font-semibold text-navy-profundo">{campo.valor}</dd>
            </div>
          </div>
        ))}
      </dl>
    </section>
  );
}
