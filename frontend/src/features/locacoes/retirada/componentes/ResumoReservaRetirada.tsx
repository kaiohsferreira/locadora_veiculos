import { Etiqueta, Icone, ImagemVeiculo, ListaChaveValor, Placa, type ItemChaveValor } from '@/components/ui';
import { formatarPlaca, formatarQuilometragem } from '@/lib/formatters';
import { MENSAGENS_RETIRADA as M } from '@/lib/mensagensRetirada';
import type { ContextoRetirada } from '@/types/retirada';
import { caucaoPodeSerTentada, mostrarBlocoCaucao } from '../regrasCaucaoRetirada';
import { mostrarTotalPrevisto, textoDiarias, textoSituacaoReserva, tomSituacaoReserva } from '../regrasRetirada';

export interface ResumoReservaRetiradaProps { contexto: ContextoRetirada; }

/** Subtítulo dos blocos do resumo (protótipo BoRetirada, rótulo de seção em caixa normal, sem caixa alta). */
const TITULO_BLOCO = 'text-subtitulo text-preto';

/**
 * Caixa "Garantia / caução" (protótipo, dentro da tarifação): o valor e a situação antes do clique, ou, quando indisponível,
 * a versão curta (o texto inteiro fica só no item da pré-autorização). Não aparece com locação já aberta.
 */
function GarantiaCaucaoRetirada({ contexto }: ResumoReservaRetiradaProps) {
  const podeSerTentada = caucaoPodeSerTentada(contexto);
  return (
    <div className="flex flex-col gap-2 rounded-bloco bg-cinza-claro p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-corpo-denso font-semibold text-preto">{M.caucaoRotulo}</span>
        <span className="text-corpo-denso font-semibold text-preto">{contexto.valorCaucaoStr}</span>
      </div>
      <span className={`flex items-start gap-1.5 text-corpo-denso font-semibold ${podeSerTentada ? 'text-texto-apoio-escuro' : 'text-erro-texto'}`}>
        <Icone nome={podeSerTentada ? 'schedule' : 'block'} tamanho={16} />
        <span>{podeSerTentada ? M.caucaoSituacaoAoIniciar : M.caucaoIndisponivelCurto}</span>
      </span>
    </div>
  );
}

/**
 * Resumo da reserva (protótipo BoRetirada, coluna da direita, `aside` "Resumo da reserva"): código e situação, veículo com a
 * placa, condutor, período e local, tarifação e, com a caução exigida, a caixa da garantia. Só mostra o que a tela recebe; nada
 * de dado inventado (o protótipo tinha a fotografia do CNH e o total de caução cortados).
 */
export function ResumoReservaRetirada({ contexto }: ResumoReservaRetiradaProps) {
  const situacao = textoSituacaoReserva(contexto.statusReserva);
  const condutor: ItemChaveValor[] = [
    { chave: 'cpf', rotulo: M.cpf, valor: contexto.clienteCpfMascarado },
    { chave: 'cnh', rotulo: M.cnh, valor: M.cnhComCategoria(contexto.cnhNumero, contexto.cnhCategoria) },
    { chave: 'validade', rotulo: M.validade, valor: contexto.cnhValidadeStr },
    {
      chave: 'cadastro',
      rotulo: M.cadastroNaLocadora,
      valor: contexto.statusCadastroLocadora ? <Etiqueta status={contexto.statusCadastroLocadora} /> : M.semCadastro,
    },
  ];
  const tarifa: ItemChaveValor[] = [
    { chave: 'diaria', rotulo: M.diaria, valor: contexto.valorDiariaStr },
    ...(mostrarTotalPrevisto(contexto.valorEstimadoStr)
      ? [{ chave: 'total', rotulo: M.totalPrevisto, valor: contexto.valorEstimadoStr, total: true }]
      : []),
  ];
  return (
    <aside aria-labelledby="titulo-resumo-retirada" className="flex flex-col gap-6 rounded-painel border border-linha bg-branco p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-corpo-denso text-texto-apoio-escuro">{M.codigoReserva}</span>
          <span id="titulo-resumo-retirada" className="text-titulo-md font-semibold tabular-nums text-preto">{`#${contexto.codigoReserva}`}</span>
        </div>
        <Etiqueta rotulo={situacao} tom={tomSituacaoReserva(contexto.statusReserva)} />
      </div>

      <section aria-labelledby="titulo-veiculo-retirada" className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <h3 id="titulo-veiculo-retirada" className={TITULO_BLOCO}>{M.veiculoAtribuido}</h3>
          <span className="text-corpo-denso text-texto-apoio-escuro">{M.grupo(contexto.categoriaNome)}</span>
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <ImagemVeiculo
            url={contexto.fotoCapa?.url ?? null}
            alt={`${contexto.marca} ${contexto.modelo}`}
            className="h-20 w-full shrink-0 rounded-bloco sm:w-28"
          />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="break-words text-corpo font-semibold text-preto">{`${contexto.marca} ${contexto.modelo}`}</span>
            <span className="text-corpo-denso text-texto-secundario">
              {M.anoEKm(contexto.anoModelo, formatarQuilometragem(contexto.kmAtual))}
            </span>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <Placa placa={formatarPlaca(contexto.placa)} />
              <Etiqueta status={contexto.statusVeiculo} />
            </div>
          </div>
        </div>
        {contexto.erroFotoCapa && (
          <output className="flex items-center gap-2 text-corpo-denso text-situacao-pendente-texto">
            <Icone nome="image_not_supported" tamanho={18} />
            <span>{contexto.erroFotoCapa}</span>
          </output>
        )}
      </section>

      <section aria-labelledby="titulo-condutor-retirada" className="flex flex-col gap-2">
        <h3 id="titulo-condutor-retirada" className={TITULO_BLOCO}>{M.dadosCondutor}</h3>
        <p className="text-corpo font-semibold text-preto">{contexto.clienteNome}</p>
        <ListaChaveValor itens={condutor} />
      </section>

      <section aria-labelledby="titulo-periodo-retirada" className="flex flex-col gap-2">
        <h3 id="titulo-periodo-retirada" className={TITULO_BLOCO}>{M.periodo}</h3>
        <div className="flex flex-col gap-1 text-apoio-leitura">
          <span className="font-semibold text-preto">
            {M.periodoDeAte(contexto.dataRetiradaPrevistaStr, contexto.dataDevolucaoPrevistaStr)}
          </span>
          <span className="text-corpo-denso text-texto-secundario">{textoDiarias(contexto.diariasPrevistas)}</span>
          <span className="pt-2 font-semibold text-preto">{contexto.localRetiradaNome}</span>
          <span className="text-corpo-denso text-texto-secundario">{contexto.localRetiradaEndereco}</span>
        </div>
      </section>

      <section aria-labelledby="titulo-tarifacao-retirada" className="flex flex-col gap-2">
        <h3 id="titulo-tarifacao-retirada" className={TITULO_BLOCO}>{M.tarifacao}</h3>
        <ListaChaveValor itens={tarifa} />
        {mostrarBlocoCaucao(contexto) && <GarantiaCaucaoRetirada contexto={contexto} />}
      </section>
    </aside>
  );
}
