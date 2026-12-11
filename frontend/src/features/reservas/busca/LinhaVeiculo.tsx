import { useState } from 'react';
import { generatePath } from 'react-router-dom';
import { BotaoLink, Icone, ImagemVeiculo, LinkAcao } from '@/components/ui';
import { urlDaImagem, urlImagemExibida } from '@/lib/fotosVeiculo';
import { MENSAGENS_BUSCA as texto } from '@/lib/mensagensBusca';
import { CAMINHOS } from '@/routes/caminhos';
import type { VeiculoDisponivel } from '@/types/veiculos';

interface LinhaVeiculoProps {
  veiculo: VeiculoDisponivel;
  consulta: string;
  aoFalharFoto: () => void;
}

interface ItemFicha {
  rotulo: string;
  valor: string;
}

/**
 * Cartão de um veículo da busca (Busca.html): foto 4:3 com a categoria em pílula, nome, preço da diária, Ano e Cor entre
 * duas linhas, locadora com a cidade e as duas ações. Entra como item de uma lista (`li`). Ano ou cor vazios não aparecem.
 */
export function LinhaVeiculo({ veiculo, consulta, aoFalharFoto }: LinhaVeiculoProps) {
  const titulo = `${veiculo.marca} ${veiculo.modelo}`;
  const parametrosRota = { veiculoId: String(veiculo.idVeiculo) };
  const local = [veiculo.locadoraCidade, veiculo.locadoraUf].filter(Boolean).join(' – ');
  const locadora = [veiculo.locadoraNomeFantasia, local].filter(Boolean).join(', ');
  const itensFicha: ItemFicha[] = [
    { rotulo: texto.ano, valor: veiculo.anoModelo ? String(veiculo.anoModelo) : '' },
    { rotulo: texto.cor, valor: (veiculo.cor ?? '').trim() },
  ].filter((item) => item.valor !== '');
  const [urlComFalha, definirUrlComFalha] = useState<string | null>(null);
  const urlFoto = urlImagemExibida(veiculo.fotoCapa ? urlDaImagem(veiculo.fotoCapa) : null, urlComFalha);

  return (
    <li className="min-w-0">
      <article className="group flex h-full flex-col overflow-hidden rounded-painel border border-linha bg-branco transition-colors motion-reduce:transition-none hover:border-preto">
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-cinza-medio">
          <ImagemVeiculo
            url={urlFoto}
            alt={titulo}
            ajuste="cover"
            className="h-full w-full motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-[1.02]"
            aoFalhar={() => {
              definirUrlComFalha(urlFoto);
              aoFalharFoto();
            }}
          />
          <p className="absolute left-3 top-3 max-w-[calc(100%-1.5rem)] break-words rounded-pilula bg-branco px-3 py-1 text-etiqueta-foto text-preto">
            {veiculo.categoriaNome}
          </p>
        </div>

        <div className="flex flex-1 flex-col gap-4 p-5">
          <h2 className="break-words text-nome-veiculo text-preto">{titulo}</h2>
          <p className="break-words text-texto-secundario">
            <span className="text-preco-cartao largura-125 text-preto">{veiculo.valorDiariaStr}</span>{' '}
            <span className="whitespace-nowrap text-corpo-denso">{texto.porDia}</span>
          </p>
          {itensFicha.length > 0 && (
            <dl className="grid grid-cols-2 gap-x-4 border-y border-linha py-3 text-corpo-denso">
              {itensFicha.map((item) => (
                <div key={item.rotulo} className="flex min-w-0 flex-col gap-0.5">
                  <dt className="text-texto-secundario">{item.rotulo}</dt>
                  <dd className="break-words font-semibold text-preto">{item.valor}</dd>
                </div>
              ))}
            </dl>
          )}
          {locadora && (
            <p className="flex items-start gap-1.5 break-words text-corpo-denso text-texto-secundario">
              <Icone nome="location_on" tamanho={16} className="mt-0.5 shrink-0" />
              <span className="min-w-0">{locadora}</span>
            </p>
          )}

          <div className="mt-auto flex flex-col gap-2 pt-2">
            <BotaoLink
              to={{ pathname: generatePath(CAMINHOS.checkoutReserva, parametrosRota), search: consulta }}
              variante="primario"
              larguraTotal
              aria-label={texto.reservarVeiculo(titulo)}
            >
              {texto.reservar}
            </BotaoLink>
            <LinkAcao
              to={{ pathname: generatePath(CAMINHOS.detalheVeiculo, parametrosRota), search: consulta }}
              aria-label={texto.detalhesVeiculo(titulo)}
              className="justify-center"
            >
              {texto.detalhes}
            </LinkAcao>
          </div>
        </div>
      </article>
    </li>
  );
}
