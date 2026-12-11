import type { ReactNode } from 'react';
import { BotaoLink, Icone } from '@/components/ui';
import { CabecalhoPaginaBackOffice } from '@/components/backoffice';
import { formatarData } from '@/lib/formatters';
import {
  mensagemPainelPeriodoAnunciado,
  mensagemPainelResumoDaOperacao,
} from '@/lib/mensagens';
import { MENSAGEM_VISAO_BOTAO_CADASTRAR } from '@/lib/mensagensPainel';
import { CAMINHOS } from '@/routes/caminhos';
import { usePermissoes } from '@/routes/autenticacao/usePermissoes';
import { podeCadastrarEditarVeiculo } from '@/features/frota/permissoes';
import type { PeriodoVisaoGeral } from '@/types/painel';
import { rotuloPeriodo } from '@/features/visao-geral/periodo';
import { SeletorPeriodo } from '@/features/visao-geral/componentes/SeletorPeriodo';

export interface CabecalhoVisaoProps {
  /** Saudação com o primeiro nome, já pela hora local. */
  saudacao: string;
  /** Data de hoje, para o subtítulo. */
  dataHoje: Date;
  periodo: PeriodoVisaoGeral;
  aoMudarPeriodo: (periodo: PeriodoVisaoGeral) => void;
  /** Filtro "Locadora" (só a equipe da plataforma), antes do seletor de período. */
  filtroLocadora?: ReactNode;
}

/**
 * Cabeçalho da visão geral (desenho da tela 39): saudação, "Resumo da operação em <data>", seletor de período e o botão
 * "Cadastrar veículo" (só para quem pode cadastrar, Z8). Usa a peça comum `CabecalhoPaginaBackOffice`. Fica montado
 * durante a troca de período (só os números são refeitos).
 */
export function CabecalhoVisao({
  saudacao,
  dataHoje,
  periodo,
  aoMudarPeriodo,
  filtroLocadora,
}: CabecalhoVisaoProps) {
  const { cargo, somenteConsulta } = usePermissoes();
  const podeCadastrar = podeCadastrarEditarVeiculo(cargo, somenteConsulta);
  return (
    <>
      <CabecalhoPaginaBackOffice
        titulo={saudacao}
        descricao={mensagemPainelResumoDaOperacao(formatarData(dataHoje))}
        acoes={
          <div className="flex flex-wrap items-center gap-3">
            {filtroLocadora}
            <SeletorPeriodo periodo={periodo} aoMudar={aoMudarPeriodo} />
            {podeCadastrar && (
              <BotaoLink to={CAMINHOS.frotaNovoVeiculo}>
                <Icone nome="add" tamanho={18} />
                {MENSAGEM_VISAO_BOTAO_CADASTRAR}
              </BotaoLink>
            )}
          </div>
        }
      />
      <output className="sr-only">{mensagemPainelPeriodoAnunciado(rotuloPeriodo(periodo))}</output>
    </>
  );
}
