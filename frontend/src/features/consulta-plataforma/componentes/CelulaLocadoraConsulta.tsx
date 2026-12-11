import { Etiqueta } from '@/components/ui';
import { MENSAGEM_CONSULTA_LOCADORA_DESATIVADA } from '@/lib/mensagens';
import type { LocadoraDaLinha } from '@/types/consultaPlataforma';

/** Célula "Locadora": nome (com o título inteiro quando corta), cidade/UF e a marca de locadora desativada. */
export function CelulaLocadoraConsulta({ nomeFantasia, cidade, uf, desativada }: LocadoraDaLinha) {
  const cidadeUf = cidade && uf ? `${cidade}/${uf}` : cidade || uf;
  return (
    <div className="flex min-w-0 flex-col items-start gap-1">
      <span className="block max-w-[14rem] truncate font-semibold text-preto" title={nomeFantasia}>
        {nomeFantasia}
      </span>
      {cidadeUf && <span className="text-corpo-denso text-texto-secundario">{cidadeUf}</span>}
      {desativada && <Etiqueta rotulo={MENSAGEM_CONSULTA_LOCADORA_DESATIVADA} tom="pendente" />}
    </div>
  );
}
