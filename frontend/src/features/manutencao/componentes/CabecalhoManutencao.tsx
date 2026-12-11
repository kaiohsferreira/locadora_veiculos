import { Botao, BotaoLink } from '@/components/ui';
import { CabecalhoPaginaBackOffice } from '@/components/backoffice';
import { MENSAGEM_MANUTENCAO_BOTAO_ABRIR_ORDEM, MENSAGEM_MANUTENCAO_DESCRICAO, MENSAGEM_MANUTENCAO_TITULO } from '@/lib/mensagens';
import { MENSAGEM_CUSTO_LINK_TELA_14 } from '@/lib/mensagensCustoResultadoFrota';
import { CAMINHOS } from '@/routes/caminhos';

export interface CabecalhoManutencaoProps {
  /** Abre o modal de abrir ordem sem veículo escolhido. */
  aoAbrirOrdem: () => void;
  /** Equipe da plataforma (só consulta): o botão Abrir ordem some; o link da tela 10 fica. Padrão falso. */
  somenteConsulta?: boolean;
}

/**
 * Cabeçalho da tela 14 (protótipo BoManutencao.html): título, descrição e, à direita, o botão preto "Abrir ordem" (com
 * ícone de mais). O link "Custos e resultado" (tela 10) continua ao lado, como função da tela; o protótipo não o desenha.
 */
export function CabecalhoManutencao({ aoAbrirOrdem, somenteConsulta = false }: CabecalhoManutencaoProps) {
  return (
    <CabecalhoPaginaBackOffice
      titulo={MENSAGEM_MANUTENCAO_TITULO}
      descricao={MENSAGEM_MANUTENCAO_DESCRICAO}
      acoes={
        <>
          <BotaoLink to={CAMINHOS.custoResultadoFrota} variante="secundario" tamanho="medio" icone="assessment">
            {MENSAGEM_CUSTO_LINK_TELA_14}
          </BotaoLink>
          {!somenteConsulta && (
            <Botao variante="primario" icone="add" onClick={aoAbrirOrdem}>
              {MENSAGEM_MANUTENCAO_BOTAO_ABRIR_ORDEM}
            </Botao>
          )}
        </>
      }
    />
  );
}
