import { Etapas, ListaChaveValor, Placa, type EtapaFluxo, type ItemChaveValor } from '@/components/ui';
import { formatarPlaca } from '@/lib/formatters';
import { MENSAGENS_CONTRATO_LOCACAO as M } from '@/lib/mensagensContratoLocacao';
import { MENSAGENS_RETIRADA } from '@/lib/mensagensRetirada';
import { MENSAGEM_TRILHA_DESCRICOES } from '@/lib/mensagensVistoriaAvarias';
import type { ContratoDocumento, ContratoLocacao } from '@/types/contratoLocacao';
import { etapasDoContrato, percentualCombustivel, textoCartaoDiarias, textoFranquia } from './regrasContrato';

interface PropsTrilhaContrato {
  contrato: ContratoLocacao;
}

/**
 * Trilha de quatro etapas no cabeçalho do contrato (protótipo BoContrato.html, `.st`). A etapa ativa é a atual; sem etapa
 * ativa (contrato assinado), a atual é a última, a entrega. Só apresentação: os status vêm de `etapasDoContrato`.
 */
export function TrilhaContrato({ contrato }: PropsTrilhaContrato) {
  const etapas = etapasDoContrato(contrato);
  const indiceAtiva = etapas.findIndex((etapa) => etapa.status === 'ativa');
  const atual = indiceAtiva === -1 ? etapas.length - 1 : indiceAtiva;
  const itens: EtapaFluxo[] = etapas.map((etapa, indice) => ({ chave: `etapa-${indice + 1}`, rotulo: etapa.titulo }));
  return (
    <Etapas
      etapas={itens}
      atual={atual}
      rotuloLista={MENSAGENS_RETIRADA.etapasRotulo}
      descricoes={MENSAGEM_TRILHA_DESCRICOES}
      marcadorConcluida="numero"
    />
  );
}

interface PropsCartoesResumo {
  documento: ContratoDocumento;
}

/**
 * Resumo executivo dos termos (protótipo BoContrato.html, `.kv`): franquia, combustível da retirada, diárias e caução. Só
 * valores que o documento traz.
 */
export function CartoesResumo({ documento }: PropsCartoesResumo) {
  const itens: ItemChaveValor[] = [
    { chave: 'franquia', rotulo: M.franquiaRotulo, valor: textoFranquia(documento.tabelaCobrancas) },
    {
      chave: 'combustivel',
      rotulo: M.combustivelRotulo,
      // Sem nível na vistoria de entrada (nulo no contrato), mostra o texto aprovado de "não informada" (M.franquiaNaoInformada).
      valor:
        documento.vistoriaEntrada.nivelCombustivel === null
          ? M.franquiaNaoInformada
          : M.combustivelNaRetirada(percentualCombustivel(documento.vistoriaEntrada.nivelCombustivel)),
    },
    { chave: 'diarias', rotulo: M.diariasRotulo, valor: textoCartaoDiarias(documento.locacao) },
    { chave: 'caucao', rotulo: M.caucaoRotulo, valor: documento.locacao.valorCaucaoStr ?? M.semCaucao },
  ];
  return (
    <section aria-labelledby="titulo-resumo-contrato" className="flex flex-col gap-2 rounded-painel border border-linha p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="titulo-resumo-contrato" className="text-subtitulo text-preto">{M.resumoTitulo}</h2>
        <span className="text-corpo-denso text-texto-secundario">{M.valoresPrevistos}</span>
      </div>
      <ListaChaveValor itens={itens} />
    </section>
  );
}

interface PropsCartaoVeiculo {
  documento: ContratoDocumento;
}

/** Cartão do veículo e da locadora (protótipo: o dado do veículo fica na cláusula 1; este cartão é a referência da coluna). */
export function CartaoVeiculoContrato({ documento }: PropsCartaoVeiculo) {
  const { veiculo, locadora } = documento;
  return (
    <div className="flex flex-col gap-2 rounded-painel border border-linha p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="min-w-0 truncate text-corpo font-semibold text-preto">{`${veiculo.marca} ${veiculo.modelo}`}</span>
        <Placa placa={formatarPlaca(veiculo.placa)} />
      </div>
      <span className="truncate text-corpo-denso text-texto-secundario">{`${locadora.nomeFantasia}, ${locadora.cidade} - ${locadora.uf}`}</span>
    </div>
  );
}
