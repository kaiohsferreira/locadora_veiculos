import type { ReactNode } from 'react';
import { Campo, Icone, Select, type OpcaoSelect } from '@/components/ui';
import {
  MENSAGEM_FROTA_BUSCA_PLACEHOLDER,
  MENSAGEM_FROTA_BUSCA_ROTULO,
  MENSAGEM_FROTA_CATEGORIA_ROTULO,
  MENSAGEM_FROTA_CATEGORIA_TODAS,
  MENSAGEM_FROTA_LIMPAR_BOTAO,
  MENSAGEM_FROTA_LIMPAR_TITULO,
} from '@/lib/mensagens';
import { TAMANHO_MAXIMO_BUSCA_FROTA } from '@/features/frota/listagem/parametrosListagemFrota';
import { AvisoCategoriasFrota } from '@/features/frota/componentes/AvisoCategoriasFrota';

export interface BarraFiltrosListagemFrotaProps {
  /** Texto digitado na busca (o provedor decide quando ele vai para a consulta). */
  busca: string;
  aoMudarBusca: (busca: string) => void;
  /** Categorias já montadas em opções (valor = id). Vazio enquanto carregam. */
  opcoesCategoria: readonly OpcaoSelect[];
  /** Id da categoria escolhida, ou vazio para todas. */
  idCategoria: number | '';
  aoMudarCategoria: (idCategoria: number | '') => void;
  /** As categorias falharam ao carregar: o aviso aparece ao lado do filtro de categoria. */
  erroCategorias: boolean;
  /** Tenta carregar as categorias de novo (botão do aviso). */
  aoTentarCategorias: () => void;
  /** Há algum filtro aplicado: sem filtro, o botão Limpar fica desligado. */
  podeLimpar: boolean;
  aoLimpar: () => void;
  /** Filtro "Locadora" (só a equipe da plataforma), depois da categoria. Sem ele, a barra fica como antes. */
  filtroLocadora?: ReactNode;
}

/**
 * Barra de filtros da Lista da frota: busca, categoria e Limpar. A situação não está aqui: ela são as pílulas acima da
 * tabela (mesmo filtro de status da Painel).
 */
export function BarraFiltrosListagemFrota({
  busca,
  aoMudarBusca,
  opcoesCategoria,
  idCategoria,
  aoMudarCategoria,
  erroCategorias,
  aoTentarCategorias,
  podeLimpar,
  aoLimpar,
  filtroLocadora,
}: BarraFiltrosListagemFrotaProps) {
  const comFiltroLocadora = filtroLocadora !== undefined && filtroLocadora !== null;
  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
      <div className="grid w-full grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:max-w-3xl lg:flex-1 lg:grid-cols-3">
        <Campo
          type="search"
          rotulo={MENSAGEM_FROTA_BUSCA_ROTULO}
          ocultarRotulo
          placeholder={MENSAGEM_FROTA_BUSCA_PLACEHOLDER}
          maxLength={TAMANHO_MAXIMO_BUSCA_FROTA}
          autoComplete="off"
          value={busca}
          onChange={(evento) => aoMudarBusca(evento.target.value)}
        />
        <div>
          <Select
            rotulo={MENSAGEM_FROTA_CATEGORIA_ROTULO}
            ocultarRotulo
            opcaoVazia={MENSAGEM_FROTA_CATEGORIA_TODAS}
            opcoes={opcoesCategoria}
            value={idCategoria === '' ? '' : String(idCategoria)}
            onChange={(evento) => {
              const valor = evento.target.value;
              aoMudarCategoria(valor === '' ? '' : Number(valor));
            }}
          />
          {erroCategorias && <AvisoCategoriasFrota aoTentarNovamente={aoTentarCategorias} />}
        </div>
        {comFiltroLocadora && <div className="min-w-[180px]">{filtroLocadora}</div>}
      </div>

      <div className="flex items-center justify-end">
        <button
          type="button"
          onClick={aoLimpar}
          disabled={!podeLimpar}
          title={MENSAGEM_FROTA_LIMPAR_TITULO}
          aria-label={MENSAGEM_FROTA_LIMPAR_TITULO}
          className="inline-flex min-h-11 items-center gap-1 rounded-controle px-3 text-corpo-denso font-semibold text-texto-secundario transition-colors hover:bg-cinza-medio hover:text-preto focus-visible:outline-acento disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Icone nome="restart_alt" tamanho={18} />
          <span>{MENSAGEM_FROTA_LIMPAR_BOTAO}</span>
        </button>
      </div>
    </div>
  );
}
