import type { ReactNode } from 'react';
import { Campo, Select, type OpcaoSelect } from '@/components/ui';
import {
  MENSAGEM_FROTA_BUSCA_PLACEHOLDER,
  MENSAGEM_FROTA_BUSCA_ROTULO,
  MENSAGEM_FROTA_CATEGORIA_ROTULO,
  MENSAGEM_FROTA_CATEGORIA_TODAS,
} from '@/lib/mensagens';
import { TAMANHO_MAXIMO_BUSCA_FROTA } from '@/features/frota/listagem/parametrosListagemFrota';
import { AvisoCategoriasFrota } from '@/features/frota/componentes/AvisoCategoriasFrota';

export interface FiltrosListagemFrotaProps {
  /** Texto digitado na busca (o pai decide quando ele vai para a consulta). */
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
  /** Filtro "Locadora" (só a equipe da plataforma). Sem ele, a linha fica com busca e categoria como antes. */
  filtroLocadora?: ReactNode;
}

/**
 * Busca e categoria em linha no desktop, com o filtro de locadora ao lado quando a equipe da plataforma o usa. A busca
 * tem a largura do campo padrão do projeto; o status não está aqui (ele são as pílulas acima da tabela).
 */
export function FiltrosListagemFrota({
  busca,
  aoMudarBusca,
  opcoesCategoria,
  idCategoria,
  aoMudarCategoria,
  erroCategorias,
  aoTentarCategorias,
  filtroLocadora,
}: FiltrosListagemFrotaProps) {
  const comLocadora = filtroLocadora !== undefined && filtroLocadora !== null;
  return (
    <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-12">
      <div className={comLocadora ? 'md:col-span-5' : 'md:col-span-7'}>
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
      </div>
      <div className={comLocadora ? 'md:col-span-4' : 'md:col-span-5'}>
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
      {comLocadora && <div className="min-w-[180px] md:col-span-3">{filtroLocadora}</div>}
    </div>
  );
}
