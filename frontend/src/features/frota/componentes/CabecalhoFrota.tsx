import { CabecalhoPaginaBackOffice } from '@/components/backoffice';
import { BotaoLink } from '@/components/ui';
import { MENSAGEM_FROTA_BOTAO_CADASTRAR, MENSAGEM_FROTA_DESCRICAO, MENSAGEM_FROTA_TITULO_PAGINA } from '@/lib/mensagens';
import { CAMINHOS } from '@/routes/caminhos';
import { AlternanciaVisaoFrota } from './AlternanciaVisaoFrota';

export interface CabecalhoFrotaProps {
  /** Mostra o botão de cadastrar veículo. Só GESTOR_FROTA e ADMINISTRADOR (Z8); sem ele, o botão some. */
  podeCadastrar: boolean;
}

/**
 * Cabeçalho das duas telas da frota (Painel e Lista), sobre `CabecalhoPaginaBackOffice`: título e descrição à esquerda;
 * a alternância Painel | Lista e o botão primário de cadastrar (só com `podeCadastrar`) à direita. Textos iguais nas duas telas.
 */
export function CabecalhoFrota({ podeCadastrar }: CabecalhoFrotaProps) {
  return (
    <CabecalhoPaginaBackOffice
      titulo={MENSAGEM_FROTA_TITULO_PAGINA}
      descricao={MENSAGEM_FROTA_DESCRICAO}
      acoes={
        <>
          <AlternanciaVisaoFrota />
          {podeCadastrar && (
            <BotaoLink to={CAMINHOS.frotaNovoVeiculo} icone="add" variante="primario">
              {MENSAGEM_FROTA_BOTAO_CADASTRAR}
            </BotaoLink>
          )}
        </>
      }
    />
  );
}
