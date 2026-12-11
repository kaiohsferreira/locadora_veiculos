import { Etapas, type EtapaFluxo, type SituacaoEtapa } from '@/components/ui/Etapas';
import { DESCRICOES_ETAPAS_CADASTRO } from './descricoesEtapasCadastro';
import { PainelEscuroCadastro } from './PainelEscuroCadastro';

/** Item do bloco de apoio embaixo das etapas (`.pil` do protótipo): título em negrito e texto em 14 px. */
export interface ItemApoioTrilho {
  titulo: string;
  texto: string;
}

export interface TrilhoCadastroProps {
  /** Título da página. Vira o único h1 da tela. */
  titulo: string;
  /** Texto de apoio sob o título. Opcional. */
  descricao?: string;
  /** Etapas do cadastro, na ordem. Cada uma pode trazer `apoio` (linha de texto embaixo do nome). */
  etapas: readonly EtapaFluxo[];
  /** Índice (a partir de 0) da etapa atual. As anteriores ficam concluídas; as seguintes, pendentes. */
  atual: number;
  /** Nome da lista para leitores de tela (ex.: "Etapas do cadastro"). */
  rotuloLista: string;
  /** Itens do bloco de apoio (`.pil`) embaixo das etapas. Sem itens, o bloco não aparece. */
  apoio?: readonly ItemApoioTrilho[];
  /** Textos para leitores de tela das situações. Padrão: `DESCRICOES_ETAPAS_CADASTRO`. */
  descricoes?: Readonly<Record<SituacaoEtapa, string>>;
  /** Trilho sobre fundo preto (`.dkr` do protótipo de locadoras). Padrão: falso (fundo claro). */
  escuro?: boolean;
  className?: string;
}

/**
 * Trilho lateral do cadastro (`.rail` do protótipo): título da página, etapas em coluna e bloco de apoio.
 * Para que serve: mostrar a página e o passo em que a pessoa está, ao lado do formulário (`MoldituraFormulario`).
 * Em telas estreitas, o trilho desce para cima do formulário, porque o pai (`.two`) quebra a linha.
 * Exemplo:
 * `<TrilhoCadastro titulo="Crie sua conta AutoVia" etapas={[{ chave: 'dados', rotulo: 'Dados pessoais', apoio: 'Em preenchimento' }]} atual={0} rotuloLista="Etapas do cadastro" />`
 */
export function TrilhoCadastro({
  titulo,
  descricao,
  etapas,
  atual,
  rotuloLista,
  apoio,
  descricoes = DESCRICOES_ETAPAS_CADASTRO,
  escuro = false,
  className = '',
}: TrilhoCadastroProps) {
  if (escuro) {
    return (
      <PainelEscuroCadastro className={`flex min-w-0 max-w-[440px] flex-[1_1_320px] flex-col gap-8 ${className}`}>
        <div className="flex flex-col gap-2.5">
          <h1 className="largura-125 text-titulo-pagina text-branco">{titulo}</h1>
          {descricao && <p className="text-corpo text-sobre-preto-secundario">{descricao}</p>}
        </div>

        <Etapas
          etapas={etapas}
          atual={atual}
          rotuloLista={rotuloLista}
          descricoes={descricoes}
          orientacao="coluna"
          tema="sobrePreto"
          marcadorConcluida="numero"
        />

        {apoio && apoio.length > 0 && (
          <dl className="flex flex-col border-t border-preto-borda">
            {apoio.map((item) => (
              <div key={item.titulo} className="border-b border-preto-borda py-3.5">
                <dt className="font-semibold text-branco">{item.titulo}</dt>
                <dd className="text-corpo-denso text-sobre-preto-secundario">{item.texto}</dd>
              </div>
            ))}
          </dl>
        )}
      </PainelEscuroCadastro>
    );
  }

  return (
    <div className={`flex min-w-0 max-w-[440px] flex-[1_1_320px] flex-col gap-8 ${className}`}>
      <div className="flex flex-col gap-2.5">
        <h1 className="largura-125 text-titulo-pagina text-preto">{titulo}</h1>
        {descricao && <p className="text-corpo text-texto-secundario">{descricao}</p>}
      </div>

      <Etapas
        etapas={etapas}
        atual={atual}
        rotuloLista={rotuloLista}
        descricoes={descricoes}
        orientacao="coluna"
        marcadorConcluida="numero"
      />

      {apoio && apoio.length > 0 && (
        <dl className="flex flex-col border-t border-linha">
          {apoio.map((item) => (
            <div key={item.titulo} className="border-b border-linha py-3.5">
              <dt className="font-semibold text-preto">{item.titulo}</dt>
              <dd className="text-corpo-denso text-texto-secundario">{item.texto}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
