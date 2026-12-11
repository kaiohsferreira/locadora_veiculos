import { Placa } from '@/components/ui';
import { formatarPlaca } from '@/lib/formatters';

/**
 * Placa e chassi das listas da frota (telas Painel e Lista). A placa usa o componente `Placa` do projeto (`.pl` do
 * protótipo); o chassi fica em cima e os anos (fabricação / modelo) embaixo.
 */

/** Chassi em cima e os anos (fabricação / modelo) embaixo. */
export function ChassiEAno({ chassi, anoFabricacao, anoModelo }: { chassi: string; anoFabricacao: number; anoModelo: number }) {
  return (
    <span className="flex flex-col">
      <span className="text-corpo-denso font-medium text-preto">{chassi}</span>
      <span className="text-corpo-denso text-texto-secundario">{`${anoFabricacao} / ${anoModelo}`}</span>
    </span>
  );
}

/** Placa no padrão da frota (formatada) no componente `Placa`. */
export function PlacaMercosul({ placa }: { placa: string }) {
  return <Placa placa={formatarPlaca(placa)} />;
}
