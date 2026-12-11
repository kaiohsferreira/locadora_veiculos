import { Botao } from '@/components/ui';
import { formatarCnpj, formatarPlaca } from '@/lib/formatters';
import { MENSAGENS_CONTRATO_LOCACAO as M } from '@/lib/mensagensContratoLocacao';
import { MENSAGENS_RETIRADA } from '@/lib/mensagensRetirada';
import type { ContratoDadosLocacao, ContratoLocacao } from '@/types/contratoLocacao';
import { TITULO_CLAUSULA_VALORES, dadosDaClausula, valoresPrevistos } from './regrasContrato';

/**
 * Impressão pelo navegador (window.print) só do papel: o resto da tela fica oculto e o papel ocupa a página.
 * O bloco é fixo (sem interpolação) e se aplica à folha de impressão, não à tela.
 */
export const CSS_IMPRESSAO_CONTRATO = `@media print {
  body * { visibility: hidden !important; }
  #documento-contrato, #documento-contrato * { visibility: visible !important; }
  #documento-contrato { position: absolute; left: 0; top: 0; width: 100%; max-width: none; box-shadow: none; }
}`;

/** Estilo de impressão do papel do contrato. Fica dentro da página, ao lado do papel. */
export function EstiloImpressaoContrato() {
  return <style>{CSS_IMPRESSAO_CONTRATO}</style>;
}

interface PropsPapelContrato {
  contrato: ContratoLocacao;
}

/** Grade de dados dentro da folha (protótipo `.pp dl`): colunas que se ajustam à largura, com fundo cinza claro. */
const CLASSES_GRADE_DADOS = 'grid gap-x-4 gap-y-2.5 rounded-controle bg-cinza-claro p-3.5 text-corpo-denso grid-cols-[repeat(auto-fit,minmax(min(130px,100%),1fr))]';

/**
 * Minuta do contrato (protótipo BoContrato.html, coluna da esquerda): cabeçalho com o botão de imprimir e a folha com o
 * documento que o servidor devolve (o montado na hora enquanto não há assinatura, e a cópia guardada depois dela). Nenhum
 * texto de cláusula é escrito aqui.
 */
export function PapelContrato({ contrato }: PropsPapelContrato) {
  const { documento } = contrato;
  const { locadora, locatario, veiculo, locacao } = documento;
  const assinado = contrato.situacao === 'ASSINADO';

  return (
    <section aria-labelledby="titulo-papel-contrato" className="flex flex-col gap-4 rounded-painel bg-cinza-medio p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="titulo-papel-contrato" className="text-subtitulo text-preto">
          {assinado ? M.tituloPapelAssinado : M.tituloPapelPendente}
        </h2>
        <Botao type="button" variante="secundario" tamanho="medio" icone="print" onClick={() => window.print()}>
          {M.imprimir}
        </Botao>
      </div>

      <article
        id="documento-contrato"
        className="mx-auto flex w-full flex-col gap-4 rounded-miudo border border-linha bg-branco p-folha-contrato text-apoio-leitura text-preto shadow-folha-contrato"
      >
        <header className="flex flex-col items-center gap-1 text-center">
          <p className="text-destaque-linha text-preto">{locadora.razaoSocial.toUpperCase()}</p>
          <p className="text-corpo-denso text-texto-secundario">{M.cnpj(formatarCnpj(locadora.cnpj))}</p>
          <p className="mt-4 w-full bg-cinza-medio p-2.5 text-corpo font-semibold text-preto">
            {M.tituloContrato(locacao.numero)}
          </p>
        </header>

        <p>
          {M.preambulo(
            locadora.razaoSocial.toUpperCase(),
            formatarCnpj(locadora.cnpj),
            locatario.nome,
            locatario.cpfMascarado,
            locatario.cnhCategoria,
          )}
        </p>

        {documento.clausulas.map((clausula) => {
          const linhas = dadosDaClausula(clausula.titulo, documento);
          return (
            <div key={clausula.numero} className="flex flex-col gap-2">
              <h3 className="mt-3 font-bold text-preto">{M.tituloClausula(clausula.numero, clausula.titulo)}</h3>
              <p>{clausula.texto}</p>
              {clausula.numero === 1 && (
                <dl className={CLASSES_GRADE_DADOS}>
                  <div className="min-w-0">
                    <dt className="text-texto-secundario">{M.veiculoModelo}</dt>
                    <dd className="break-words font-semibold text-preto">{`${veiculo.marca} ${veiculo.modelo}`}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-texto-secundario">{M.veiculoPlaca}</dt>
                    <dd className="break-words font-bold text-preto">{formatarPlaca(veiculo.placa)}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-texto-secundario">{M.veiculoChassi}</dt>
                    <dd className="break-all font-semibold text-preto">{veiculo.chassi}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-texto-secundario">{M.veiculoRenavam}</dt>
                    <dd className="break-all font-semibold text-preto">{veiculo.renavam}</dd>
                  </div>
                </dl>
              )}
              {linhas.length > 0 && (
                <dl className={CLASSES_GRADE_DADOS}>
                  {linhas.map((linha) => (
                    <div key={linha.rotulo} className="min-w-0">
                      <dt className="text-texto-secundario">{linha.rotulo}</dt>
                      <dd className="break-words font-semibold text-preto">{linha.valor}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {clausula.titulo === TITULO_CLAUSULA_VALORES && <QuadroValoresPrevistos locacao={documento.locacao} />}
            </div>
          );
        })}

        {contrato.hashSha256 !== null && (
          <footer className="flex justify-between border-t border-linha pt-4 text-corpo-denso text-texto-secundario">
            <span className="break-all">{M.hashPapel(contrato.hashSha256)}</span>
          </footer>
        )}
      </article>
    </section>
  );
}

interface PropsQuadroValoresPrevistos {
  locacao: ContratoDadosLocacao;
}

/** Quadro de valores previstos da cláusula de valores: frase, linha de diárias e total. */
function QuadroValoresPrevistos({ locacao }: PropsQuadroValoresPrevistos) {
  const valores = valoresPrevistos(locacao);
  return (
    <div className="flex flex-col gap-2">
      <p>{valores.frase}</p>
      <div className="flex flex-col gap-1 rounded-controle bg-cinza-claro p-3 text-corpo-denso">
        <div className="flex items-start justify-between gap-2 py-0.5">
          <span className="min-w-0 break-words text-texto-secundario">{valores.linhaDiarias}</span>
          <span className="shrink-0 font-semibold text-preto">{valores.subtotal}</span>
        </div>
        <div className="flex items-start justify-between gap-2 border-t border-linha pt-1 font-semibold text-preto">
          <span>{MENSAGENS_RETIRADA.totalPrevisto}</span>
          <span className="shrink-0">{valores.total}</span>
        </div>
      </div>
      <p>{M.cobrancasForaDoTotal}</p>
    </div>
  );
}
