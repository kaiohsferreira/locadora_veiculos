import { BotaoLink, Botao, ImagemVeiculo } from '@/components/ui';
import { EtiquetaStatusFrota } from '@/features/frota/componentes/EtiquetaStatusFrota';
import { ChassiEAno, PlacaMercosul } from '@/features/frota/componentes/PlacaEChassiFrota';
import type { AcoesStatusTabelaVeiculos } from '@/features/frota/componentes/TabelaVeiculos';
import { montarMenuOperacional } from '@/features/frota/status/menuOperacional';
import { formatarQuilometragem } from '@/lib/formatters';
import {
  MENSAGEM_FROTA_COLUNA_KM,
  MENSAGEM_FROTA_DETALHE_VAZIO,
  MENSAGEM_FROTA_EDITAR,
  MENSAGEM_FROTA_LISTAGEM_COLUNA_CHASSI,
  MENSAGEM_FROTA_LISTAGEM_COLUNA_PLACA,
  MENSAGEM_FROTA_VER_DETALHES,
  mensagemFotoAlt,
} from '@/lib/mensagens';
import { urlDaImagem } from '@/lib/fotosVeiculo';
import { caminhoEditarVeiculo } from '@/routes/caminhos';
import type { VeiculoRetorno } from '@/types/veiculos';

export interface DetalheVeiculoFrotaProps {
  /** Veículo selecionado na tabela. Nulo quando a lista está vazia: o painel mostra a orientação. */
  veiculo: VeiculoRetorno | null;
  /** Quem cadastra e edita vê o botão Editar; os demais só têm Ver detalhes (modo leitura). */
  podeEditar: boolean;
  /** Ações de troca de status. Sem elas (quem só consulta), o painel não mostra o menu. */
  acoesStatus?: AcoesStatusTabelaVeiculos;
}

/**
 * Painel de detalhe do veículo selecionado (ao lado da tabela do Painel, como no protótipo): foto, nome, situação, placa,
 * quilometragem e chassi, os botões Ver detalhes e Editar, e as ações de troca de status como botões. A baixa é `perigo`
 * e pede confirmação pela tela (o `aoEscolher` abre a confirmação).
 */
export function DetalheVeiculoFrota({ veiculo, podeEditar, acoesStatus }: DetalheVeiculoFrotaProps) {
  if (veiculo === null) {
    return (
      <aside className="min-w-0 flex-[0_1_300px] rounded-painel border border-linha bg-branco p-5">
        <p className="text-corpo-denso text-texto-secundario">{MENSAGEM_FROTA_DETALHE_VAZIO}</p>
      </aside>
    );
  }

  const nome = `${veiculo.marca} ${veiculo.modelo}`;
  const menu = montarMenuOperacional(veiculo.status);
  const bloqueado = acoesStatus !== undefined && acoesStatus.idEmAndamento !== null;

  return (
    <aside
      aria-label={nome}
      className="flex min-w-0 flex-[0_1_300px] flex-col gap-4 rounded-painel border border-linha bg-branco p-5 lg:sticky lg:top-6"
    >
      <ImagemVeiculo
        url={veiculo.fotoCapa ? urlDaImagem(veiculo.fotoCapa) : null}
        alt={mensagemFotoAlt(nome)}
        className="h-40 w-full rounded-painel"
        tamanhoIcone={32}
      />

      <div className="flex flex-col gap-2">
        <h2 className="text-titulo-secao text-preto">{nome}</h2>
        <div className="flex flex-wrap items-center gap-2">
          <EtiquetaStatusFrota status={veiculo.status} />
          <span className="text-corpo-denso font-medium text-texto-secundario">{veiculo.categoriaNome}</span>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
        <div className="flex flex-col gap-1">
          <dt className="text-corpo-denso font-medium text-texto-secundario">{MENSAGEM_FROTA_LISTAGEM_COLUNA_PLACA}</dt>
          <dd>
            <PlacaMercosul placa={veiculo.placa} />
          </dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="text-corpo-denso font-medium text-texto-secundario">{MENSAGEM_FROTA_COLUNA_KM}</dt>
          <dd className="text-corpo-denso font-medium text-preto">{formatarQuilometragem(veiculo.kmAtual)}</dd>
        </div>
        <div className="col-span-2 flex flex-col gap-1">
          <dt className="text-corpo-denso font-medium text-texto-secundario">{MENSAGEM_FROTA_LISTAGEM_COLUNA_CHASSI}</dt>
          <dd>
            <ChassiEAno chassi={veiculo.chassi} anoFabricacao={veiculo.anoFabricacao} anoModelo={veiculo.anoModelo} />
          </dd>
        </div>
      </dl>

      <div className="flex flex-wrap gap-2">
        <BotaoLink to={caminhoEditarVeiculo(veiculo.idVeiculo)} variante="primario" icone="visibility">
          {MENSAGEM_FROTA_VER_DETALHES}
        </BotaoLink>
        {podeEditar && (
          <BotaoLink to={caminhoEditarVeiculo(veiculo.idVeiculo)} variante="secundario" icone="edit">
            {MENSAGEM_FROTA_EDITAR}
          </BotaoLink>
        )}
      </div>

      {acoesStatus && menu.itens.length > 0 && (
        <div className="flex flex-col gap-2 border-t border-linha pt-4">
          {menu.itens.map((item) => (
            <Botao
              key={item.chave}
              variante={item.perigoso ? 'perigo' : 'secundario'}
              larguraTotal
              disabled={bloqueado}
              onClick={() => acoesStatus.aoEscolher(veiculo, item)}
            >
              {item.rotulo}
            </Botao>
          ))}
        </div>
      )}
      {acoesStatus && menu.frase && <p className="text-corpo-denso text-texto-secundario">{menu.frase}</p>}
    </aside>
  );
}
