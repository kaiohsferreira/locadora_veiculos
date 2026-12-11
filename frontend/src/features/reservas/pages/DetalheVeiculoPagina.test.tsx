import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Route, Routes } from 'react-router-dom';
import { StaticRouter } from 'react-router-dom/server.js';
import { ErroApi } from '@/types/api';
import type { VeiculoLocacao } from '@/types/veiculos';
import { useDetalheVeiculo } from '../hooks/useDetalheVeiculo';
import DetalheVeiculoPagina from './DetalheVeiculoPagina';

vi.mock('../hooks/useDetalheVeiculo', () => ({ useDetalheVeiculo: vi.fn() }));

const CONSULTA = 'cidade=S%C3%A3o+Paulo&uf=SP&idCategoria=3&pagina=2&dataRetirada=2099-06-10&dataDevolucao=2099-06-14';
const VEICULO: VeiculoLocacao = {
  idVeiculo: 7,
  idCategoria: 3,
  categoriaNome: 'SUVs',
  marca: 'Jeep',
  modelo: 'Renegade',
  anoFabricacao: 2024,
  anoModelo: 2025,
  cor: 'Prata',
  valorDiaria: 229,
  valorDiariaStr: 'R$ 229,00',
  locadoraNomeFantasia: 'Locadora Paulista',
  locadoraCidade: 'São Paulo',
  locadoraUf: 'SP',
  disponivelNoPeriodo: true,
  fotos: [
    { url: 'https://fotos.example/principal', urlMiniatura: 'https://fotos.example/thumb', expiraEm: '2099-06-10T10:00:00Z' },
    { url: 'https://fotos.example/lateral', urlMiniatura: null, expiraEm: '2099-06-10T10:00:00Z' },
  ],
  erroFotos: null,
};

function simularConsulta(parcial: Partial<ReturnType<typeof useDetalheVeiculo>>) {
  vi.mocked(useDetalheVeiculo).mockReturnValue({
    isPending: false, isFetching: false, fetchStatus: 'idle', isError: false, refetch: vi.fn(), ...parcial,
  } as ReturnType<typeof useDetalheVeiculo>);
}

function renderizar(consulta = CONSULTA, id = '7') {
  return renderToStaticMarkup(
    <StaticRouter location={`/veiculos/${id}?${consulta}`}>
      <Routes>
        <Route path="/veiculos/:veiculoId" element={<DetalheVeiculoPagina />} />
      </Routes>
    </StaticRouter>,
  );
}

/** Trecho do HTML entre dois marcadores: ícones precisam estar DENTRO do bloco, não só em qualquer lugar da página. */
function trechoEntre(html: string, inicio: string, fim: string): string {
  const posicaoInicio = html.indexOf(inicio);
  expect(posicaoInicio).toBeGreaterThan(-1);
  const posicaoFim = html.indexOf(fim, posicaoInicio);
  expect(posicaoFim).toBeGreaterThan(posicaoInicio);
  return html.slice(posicaoInicio, posicaoFim);
}

beforeEach(() => {
  vi.clearAllMocks();
  simularConsulta({ data: VEICULO });
});

describe('DetalheVeiculoPagina', () => {
  it('consulta as datas da URL, exibe ficha e galeria e encaminha o período confirmado', () => {
    const html = renderizar();
    expect(useDetalheVeiculo).toHaveBeenCalledWith(7, { dataRetirada: '2099-06-10', dataDevolucao: '2099-06-14' });
    expect(html).toContain('<h1');
    expect(html).toContain('Jeep Renegade');
    expect(html).toContain('Ficha do veículo');
    expect(html).toContain('Ano de fabricação');
    expect(html).toContain('Locadora Paulista');
    expect(html).toContain('src="https://fotos.example/principal"');
    // A foto principal usa a imagem inteira, não a miniatura: a miniatura só aparece nas fotos das laterais.
    expect(html).not.toContain('src="https://fotos.example/thumb"');
    expect(html).toContain('src="https://fotos.example/lateral"');
    expect(html).toContain('aria-label="Exibir foto 2"');
    expect(html).toContain('Disponível no período selecionado.');
    expect(html).toContain('Diária (4x R$ 229,00)');
    expect(html).toMatch(/R\$\s916,00/);
    expect(html).toContain(`href="/reservas/checkout/7?${CONSULTA.replaceAll('&', '&amp;')}"`);
    expect(html).toContain(`href="/veiculos?${CONSULTA.replaceAll('&', '&amp;')}"`);
  });

  it('monta os itens do desenho: trilha, faixa com a descrição, passo, campos de retirada e devolução e a locadora', () => {
    const html = renderizar();
    expect(html).toContain('aria-label="Trilha de navegação"');
    expect(html).toContain('Aluguel de carros');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('SUVs, frota 2024');
    expect(html).toContain('Passo 1 de 3');
    expect(html).toContain('Retirada');
    expect(html).toContain('(4 diárias)');
    expect(html).toContain('São Paulo – SP');
    expect(html).toContain('value="2099-06-10"');
    expect(html).toContain('value="2099-06-14"');
    expect(trechoEntre(html, 'aria-labelledby="titulo-ficha"', '</section>')).toContain('Ano de fabricação');
    expect(trechoEntre(html, 'aria-labelledby="titulo-locadora"', '</section>')).toContain('Retirada em São Paulo – SP');
    expect(html).toContain('lg:sticky lg:top-24');
    expect(html).not.toContain('Voltar à busca');
  });

  it('usa só tokens do desenho nas classes da página (sem as cores e os nomes antigos)', () => {
    const html = renderizar();
    expect(html).toContain('text-sobre-preto-trilha');
    expect(html).not.toMatch(/class="[^"]*\b(navy|steel|orange|offwhite|frota-oficina|texto-apoio|contorno-suave)/);
    expect(html).not.toContain('border-b border-borda');
    expect(html).toContain('min-h-11');
  });

  it('torna a categoria um link para a lista da categoria deste veículo, com a consulta sem página', () => {
    const html = renderizar('cidade=Santos&uf=SP&idCategoria=4&valorDiariaMin=100&pagina=3&dataRetirada=2099-06-10&dataDevolucao=2099-06-14');
    const trilha = trechoEntre(html, 'aria-label="Trilha de navegação"', '</nav>');
    expect(trilha).toContain(
      'href="/veiculos?cidade=Santos&amp;uf=SP&amp;dataRetirada=2099-06-10&amp;dataDevolucao=2099-06-14&amp;idCategoria=3&amp;valorDiariaMin=100"',
    );
    // O primeiro item (voltar à busca) segue com a consulta inteira, página incluída; só o link da categoria perde a página.
    expect(trilha).toContain('href="/veiculos?cidade=Santos&amp;uf=SP&amp;idCategoria=4&amp;valorDiariaMin=100&amp;pagina=3');
    expect(trilha).toContain('aria-current="page"');
    expect(trilha).toContain('SUVs');
  });

  it('mostra a diária com o subtotal de 4 diárias de R$ 249,90 e o total em destaque', () => {
    simularConsulta({ data: { ...VEICULO, valorDiaria: 249.9, valorDiariaStr: 'R$ 249,90' } });
    const html = renderizar('dataRetirada=2099-06-10&dataDevolucao=2099-06-14');
    expect(html).toContain('Diária (4x R$ 249,90)');
    expect(html).toMatch(/R\$\s999,60/);
    expect(html).toContain('Total estimado');
  });

  it('diferencia períodos da URL e calcula o total usando a diária numérica em centavos', () => {
    simularConsulta({ data: { ...VEICULO, valorDiaria: 149.90, valorDiariaStr: 'R$ 149,90' } });
    const html = renderizar('dataRetirada=2099-07-01&dataDevolucao=2099-07-05');
    expect(useDetalheVeiculo).toHaveBeenCalledWith(7, { dataRetirada: '2099-07-01', dataDevolucao: '2099-07-05' });
    expect(html).toMatch(/R\$\s599,60/);
  });

  it('mostra diária e solicita as datas em acesso direto', () => {
    simularConsulta({ data: { ...VEICULO, disponivelNoPeriodo: null } });
    const html = renderizar('');
    expect(useDetalheVeiculo).toHaveBeenCalledWith(7, undefined);
    expect(html).toContain('R$ 229,00');
    expect(html).toContain('Informe as datas para consultar a disponibilidade.');
    expect(html).not.toContain('Total estimado');
    expect(html).not.toContain('/reservas/checkout');
  });

  it.each([
    'dataRetirada=2099-06-10',
    'dataRetirada=2099-06-14&dataDevolucao=2099-06-10',
    'dataRetirada=2099-06-31&dataDevolucao=2099-07-05',
    'dataRetirada=2000-06-10&dataDevolucao=2000-06-14',
  ])('ignora datas inválidas na consulta, exibe erro de campo e mantém a diária (%s)', (consulta) => {
    simularConsulta({ data: { ...VEICULO, disponivelNoPeriodo: null } });
    const html = renderizar(consulta);
    expect(useDetalheVeiculo).toHaveBeenCalledWith(7, undefined);
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('R$ 229,00');
    expect(html).not.toContain('/reservas/checkout');
  });

  it('preserva ficha e fotos em conflito e orienta ajustar as datas', () => {
    simularConsulta({ data: { ...VEICULO, disponivelNoPeriodo: false } });
    const html = renderizar();
    expect(html).toContain('Ficha do veículo');
    expect(html).toContain('https://fotos.example/principal');
    expect(html).toContain('Veículo indisponível nesse período. Consulte outras datas.');
    expect(html).not.toContain('/reservas/checkout');
  });

  it('mantém ficha, galeria e diária em reconsulta, sem exibir total ou disponibilidade enquanto busca', () => {
    simularConsulta({ data: VEICULO, isFetching: true, fetchStatus: 'fetching' });
    const html = renderizar();
    expect(html).toContain('Ficha do veículo');
    expect(html).toContain('https://fotos.example/principal');
    expect(html).toContain('Consultando disponibilidade');
    expect(html).toContain('R$ 229,00');
    expect(html).not.toContain('Total estimado');
    expect(html).not.toContain('/reservas/checkout');
  });

  it('mantém a ficha em cache e aguarda a conexão sem liberar checkout durante consulta pausada', () => {
    simularConsulta({ data: VEICULO, fetchStatus: 'paused', isPaused: true });
    const html = renderizar();
    expect(html).toContain('Aguardando conexão para concluir a consulta.');
    expect(html).toContain('Ficha do veículo');
    expect(html).not.toContain('Disponível no período selecionado.');
    expect(html).not.toContain('Total estimado');
    expect(html).not.toContain('/reservas/checkout');
  });

  it('leva ao checkout a consulta inteira do endereço, com filtros, faixa de preço e página', () => {
    const consulta = 'cidade=Santos&uf=SP&idCategoria=4&valorDiariaMin=100&valorDiariaMax=300&pagina=3&dataRetirada=2099-06-10&dataDevolucao=2099-06-14';
    const html = renderizar(consulta);
    expect(html).toContain(`href="/reservas/checkout/7?${consulta.replaceAll('&', '&amp;')}"`);
    expect(html).toContain(`href="/veiculos?${consulta.replaceAll('&', '&amp;')}"`);
  });

  it('permite seguir com exatamente 90 diárias e orienta ajustar 91 dias mantendo o extrato', () => {
    const comNoventa = renderizar('dataRetirada=2099-06-10&dataDevolucao=2099-09-08');
    expect(comNoventa).toContain('href="/reservas/checkout/7?');
    const comNoventaEUm = renderizar('dataRetirada=2099-06-10&dataDevolucao=2099-09-09');
    expect(useDetalheVeiculo).toHaveBeenCalledWith(7, { dataRetirada: '2099-06-10', dataDevolucao: '2099-09-09' });
    expect(comNoventaEUm).not.toContain('href="/reservas/checkout/');
    expect(comNoventaEUm).toContain('Diária (91x R$ 229,00)');
    expect(comNoventaEUm).toMatch(/R\$\s20\.839,00/);
    expect(comNoventaEUm).toContain('A reserva permite até 90 diárias. Ajuste as datas para continuar.');
  });

  it('preserva os centavos quando o total excede o limite inteiro seguro de Number', () => {
    simularConsulta({ data: { ...VEICULO, valorDiaria: 99_999_999.99, valorDiariaStr: 'R$ 99.999.999,99' } });
    const html = renderizar('dataRetirada=2099-06-10&dataDevolucao=9999-12-31');
    expect(html).toMatch(/R\$\s288\.561\.899\.971\.143,81/);
  });

  it('mostra ausência de fotos e mantém a ficha útil; avisa sobre falha parcial sem ocultar foto disponível', () => {
    simularConsulta({ data: { ...VEICULO, cor: null, fotos: [] } });
    const semFotos = renderizar();
    expect(semFotos).toContain('Nenhuma foto disponível.');
    expect(semFotos).toContain('directions_car');
    expect(semFotos).toContain('Ficha do veículo');
    expect(semFotos).not.toContain('>Cor</dt>');
    expect(semFotos).not.toContain('Exibir foto');

    simularConsulta({ data: { ...VEICULO, erroFotos: 'Algumas fotos não puderam ser carregadas.' } });
    const parcial = renderizar();
    expect(parcial).toContain('Algumas fotos não puderam ser carregadas.');
    expect(parcial).toContain('https://fotos.example/principal');
  });

  it('exibe carregamento e permite repetir a consulta em caso de falha', () => {
    simularConsulta({ isPending: true, isFetching: true });
    expect(renderizar()).toContain('Carregando detalhes do veículo');

    simularConsulta({ isError: true, error: new ErroApi({ status: 500, mensagem: 'Tente em instantes.' }) });
    const html = renderizar();
    expect(html).toContain('Não foi possível carregar os detalhes do veículo.');
    expect(html).toContain('Tentar novamente');
  });

  it('orienta voltar à busca para 404 e evita consultar identificadores inválidos', () => {
    simularConsulta({ isError: true, error: new ErroApi({ status: 404, mensagem: 'Falha.' }) });
    const html = renderizar();
    expect(html).toContain('Veículo indisponível para locação');
    expect(html).toContain('Voltar à busca');
    expect(html).not.toContain('Tentar novamente');

    vi.mocked(useDetalheVeiculo).mockClear();
    expect(renderizar('', '2147483648')).toContain('Veículo indisponível para locação');
    expect(useDetalheVeiculo).not.toHaveBeenCalled();
  });

  it('mostra duas miniaturas seguintes à foto atual e o selo com o total quando há mais de três fotos', () => {
    const fotos = [1, 2, 3, 4].map((numero) => ({
      url: `https://fotos.example/${numero}`, urlMiniatura: null, expiraEm: '2099-06-10T10:00:00Z',
    }));
    simularConsulta({ data: { ...VEICULO, fotos } });
    const html = renderizar();
    expect(html).toContain('aria-label="Exibir foto 2"');
    expect(html).toContain('aria-label="Exibir foto 3"');
    expect(html).not.toContain('aria-label="Exibir foto 4"');
    expect(html).toContain('Ver as 4 fotos');
  });

  it('não mostra o selo de total com três fotos ou menos', () => {
    const html = renderizar();
    expect(html).not.toContain('Ver as ');
  });
});
