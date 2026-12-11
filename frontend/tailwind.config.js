import plugin from 'tailwindcss/plugin';

/** Utilitário `largura-125`: Archivo na largura expandida (font-stretch 125%), para títulos, nomes de modelo, preços e números grandes. */
const larguraExpandida = plugin(({ addUtilities }) => {
  addUtilities({
    '.largura-125': { fontStretch: '125%' },
  });
});

/**
 * Design system da AutoVia (DESIGN.md).
 *
 * Os tokens de cor têm nomes em português (preto, sobre-preto, cinza-*, linha, borda-campo, texto-secundario, acento,
 * erro, placa-azul, etapa-borda, situacao-*). Componentes em `src/components/ui`: ver o JSDoc de cada um.
 *
 * A paleta padrão do Tailwind foi SUBSTITUÍDA (theme.colors, não theme.extend.colors):
 * só existem as cores abaixo. Use sempre o token (bg-preto, text-texto-secundario,
 * bg-situacao-disponivel-fundo...) e nunca uma cor literal no componente.
 *
 * Espaçamento: grade de 8px. Prefira as classes pares do Tailwind
 * (2 = 8px, 4 = 16px, 6 = 24px, 8 = 32px, 12 = 48px).
 *
 * @type {import('tailwindcss').Config}
 */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
      inherit: 'inherit',

      /** Fundo dos cartões. */
      branco: '#FFFFFF',

      /** Preto da marca: cabeçalhos, botão principal e texto principal. Uso: bg-preto, text-preto, border-preto. */
      preto: {
        DEFAULT: '#0C0D0F',
        /** Superfície sobre preto (cabeçalho em camadas, painel escuro). Uso: bg-preto-superficie. */
        superficie: '#1B1D21',
        /** Hover do botão principal e superfície sobre preto mais clara. Uso: hover:bg-preto-superficie-alta. */
        'superficie-alta': '#2B2E35',
        /** Linha e borda sobre preto. Uso: border-preto-borda. */
        borda: '#3F444D',
        /** Campo de texto sobre preto (fundo e borda do formulário do painel escuro). Uso: bg-preto-campo-fundo, border-preto-campo-borda. */
        'campo-fundo': '#16181C',
        'campo-borda': '#7A808B',
        /** Placeholder do campo sobre preto (tela de acesso e recuperação, protótipo `.fd::placeholder`). Uso: placeholder:text-preto-campo-placeholder. */
        'campo-placeholder': '#9AA0AA',
      },
      /** Verde de "conferido" sobre preto (check do cronômetro da locação). Uso: text-sucesso-sobre-preto. */
      'sucesso-sobre-preto': '#5FD39A',
      /** Verde do check e do texto "concluída" na faixa preta da confirmação de locadora. Uso: text-sucesso-faixa. */
      'sucesso-faixa': '#7BD8A9',
      /** Texto sobre preto. Uso: text-sobre-preto (principal), text-sobre-preto-secundario, text-sobre-preto-apagado. */
      'sobre-preto': {
        DEFAULT: '#FFFFFF',
        /** Texto secundário sobre preto. */
        secundario: '#C4C8CF',
        /** Texto mais apagado sobre preto (apoio e legendas). */
        apagado: '#A9AFB9',
        /** Rótulo de campo sobre preto (um degrau acima do secundário). Uso: text-sobre-preto-rotulo. */
        rotulo: '#D7DAE0',
        /** Trilha de navegação sobre preto, texto de 14 px. Uso: text-sobre-preto-trilha. */
        trilha: '#8D939D',
      },
      /** Cinza claro de fundo: hover de linha, bloco de apoio e campo desabilitado. Uso: bg-cinza-claro. */
      'cinza-claro': '#F6F7F8',
      /** Cinza médio de fundo: aviso (nota), linha selecionada, ícone de estado vazio. Uso: bg-cinza-medio. */
      'cinza-medio': '#F1F2F4',
      /** Cinza de faixa: área de apoio entre blocos. Uso: bg-cinza-faixa. */
      'cinza-faixa': '#F3F4F6',
      /** Linhas e bordas. Uso: border-linha (divisor fino 1px), border-linha-clara (separador de tabela), border-linha-cinza (chip e controle secundário). */
      linha: {
        DEFAULT: '#DCDFE4',
        clara: '#E6E8EC',
        cinza: '#C9CDD3',
      },
      /** Borda de campo de formulário (1,5 px). Uso: border-borda-campo. */
      'borda-campo': '#8A9099',
      /** Texto secundário: legendas, textos de apoio e cabeçalho de tabela. Uso: text-texto-secundario. */
      'texto-secundario': '#5A606B',
      /** Texto de apoio escuro, entre o corpo e o secundário. Uso: text-texto-apoio-escuro. */
      'texto-apoio-escuro': '#3F444D',
      /**
       * Acento (laranja-avermelhado): barras do logo, sublinhado do menu ativo e anel de foco. NÃO é cor de botão nem de
       * alerta. Uso: text-acento, outline-acento.
       */
      acento: {
        DEFAULT: '#E1401A',
        /** Anel de foco sobre preto. Uso: outline-acento-foco-sobre-preto. */
        'foco-sobre-preto': '#FF7A4D',
        /** Aviso de pendência sobre preto (linha "Você possui 1 cobrança pendente."). Uso: text-acento-sobre-preto. */
        'sobre-preto': '#FFB199',
        /** Brilho da linha de destaque do painel escuro da tela de acesso. Uso: from-acento-brilho. */
        brilho: '#FFB37A',
      },
      /** Erro e ação destrutiva. Uso: text-erro-texto (mensagem), border-erro e hover:bg-erro (botão destrutivo), bg-erro-fundo (ícone de erro). */
      erro: {
        DEFAULT: '#B3261E',
        /** Texto de mensagem de erro e de ação destrutiva. */
        texto: '#8E1B15',
        /** Fundo suave atrás do ícone de erro. */
        fundo: '#FBE4E2',
      },
      /** Botão desabilitado (`.bp[disabled]` do protótipo): fundo cinza e texto cinza-escuro. Uso: disabled:bg-desabilitado-fundo, disabled:text-desabilitado-texto. */
      desabilitado: {
        fundo: '#C9CDD3',
        texto: '#4A4F58',
      },
      /** Fundo suave de bloco confirmado (opção marcada e campo com dado válido). Uso: bg-sucesso-suave. */
      'sucesso-suave': '#F3FAF6',
      /** Faixa azul no topo da placa do veículo. Uso: border-t-placa-azul. */
      'placa-azul': '#1D4FB8',
      /** Borda do círculo de etapa ainda não feita. Uso: border-etapa-borda. */
      'etapa-borda': '#B9BEC6',
      /**
       * As cinco situações do DESIGN.md. Cada uma tem bolinha, fundo do selo e texto do selo. Cor nunca é o único sinal:
       * o selo sempre tem texto. `barra` (só reservada) é a cor da faixa proporcional. Uso: bg-situacao-disponivel-bolinha,
       * bg-situacao-disponivel-fundo, text-situacao-disponivel-texto.
       */
      situacao: {
        /** Disponível, ativo, aprovado, pago. */
        disponivel: { bolinha: '#1F9D63', fundo: '#E3F4EB', texto: '#0F5D39' },
        /** Locado, neutro, inativo. */
        neutra: { bolinha: '#0C0D0F', fundo: '#E9EAEE', texto: '#0C0D0F' },
        /** Reservado. */
        reservada: { bolinha: '#5E76A6', barra: '#8FA0BD', fundo: '#E6EBF5', texto: '#2F4470' },
        /** Manutenção, pendente, atenção. */
        pendente: { bolinha: '#D9541E', fundo: '#FCE9E0', texto: '#8A3208' },
        /** Atraso, recusado, bloqueado. */
        atraso: { bolinha: '#B3261E', fundo: '#FBE4E2', texto: '#8E1B15' },
      },
    },
    extend: {
      fontFamily: {
        sans: ['Archivo', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      /** Espaçamentos com nome próprio (medidas fixas de telas e blocos). */
      spacing: {
        /** Margem lateral das páginas do back office: 16 px no celular, 3,5% da largura no meio, 48 px no máximo. Uso: px-margem-pagina. */
        'margem-pagina': 'clamp(16px, 3.5vw, 48px)',
        /** Selo circular do voucher da reserva, de 52 px. Uso: h-selo-voucher w-selo-voucher. */
        'selo-voucher': '52px',
        /** Coluna lateral fixa de 360 px ao lado do conteúdo do back office. Uso: lg:grid-cols-[minmax(0,1fr)_coluna-lateral-backoffice]. */
        'coluna-lateral-backoffice': '360px',
        /** Preenchimento da folha do contrato digital, de 20 a 44 px. Uso: p-folha-contrato. */
        'folha-contrato': 'clamp(20px, 4vw, 44px)',
        /** Altura da área de assinatura do contrato digital, 170 px. Uso: h-altura-quadro-assinatura. */
        'altura-quadro-assinatura': '170px',
        /** Marcador de avaria no desenho do veículo, 26 px. Uso: h-marcador-avaria w-marcador-avaria. */
        'marcador-avaria': '26px',
        /** Coluna lateral de 460 px do painel de detalhe de locadora. Uso: xl:grid-cols-[minmax(0,1fr)_theme(spacing.coluna-painel-locadora)]. */
        'coluna-painel-locadora': '460px',
      },
      /** Largura de borda de 1,5 px dos botões e campos (largura, não cor). Uso: border-1.5. */
      borderWidth: {
        '1.5': '1.5px',
      },
      /** Deslocamento do sublinhado do nome em link, 3 px. Uso: underline-offset-link. */
      textUnderlineOffset: {
        link: '3px',
      },
      fontSize: {
        /** Título de página: semibold grande. */
        titulo: ['1.75rem', { lineHeight: '2.25rem', fontWeight: '600', letterSpacing: '-0.01em' }],
        /** Título de seção: médio. */
        secao: ['1.25rem', { lineHeight: '1.75rem', fontWeight: '600' }],
        /** Corpo confortável (área pública). */
        corpo: ['1rem', { lineHeight: '1.5rem' }],
        /** Corpo denso (tabelas e formulários do back office). */
        'corpo-denso': ['0.875rem', { lineHeight: '1.25rem' }],
        /** Legendas, rótulos de coluna e etiquetas. */
        legenda: ['0.75rem', { lineHeight: '1rem' }],
        /** Marca AutoVia na tela de acesso: 22/28, bold. */
        marca: ['1.375rem', { lineHeight: '1.75rem', fontWeight: '700', letterSpacing: '-0.01em' }],
        /** Microtexto de 11 px (11/14, peso 500). Uso: text-micro. */
        micro: ['0.6875rem', { lineHeight: '0.875rem', fontWeight: '500', letterSpacing: '0.03em' }],
        /** Rótulo curto e link de apoio (12/16, semibold). */
        rotulo: ['0.75rem', { lineHeight: '1rem', fontWeight: '600', letterSpacing: '0.02em' }],
        /** Nome do veículo no cartão de reserva (18/24, negrito). */
        'nome-veiculo': ['1.125rem', { lineHeight: '1.5rem', fontWeight: '700' }],
        /** Título de campo do cadastro de veículo: placa (16/22, semibold). */
        'titulo-md': ['1rem', { lineHeight: '1.375rem', fontWeight: '600', letterSpacing: '0em' }],
        /** Dados tabulares do cadastro de veículo: chassi, renavam, anos e quilometragem (13/18, medium). */
        'dado-tabular': ['0.8125rem', { lineHeight: '1.125rem', fontWeight: '500', letterSpacing: '0.02em' }],
        /** Texto de ajuda sob os campos (12/16, com respiro de letra). */
        apoio: ['0.75rem', { lineHeight: '1rem', fontWeight: '400', letterSpacing: '0.01em' }],
        /** Emblema "BR" da placa (9 px). */
        emblema: ['0.5625rem', { lineHeight: '0.875rem', fontWeight: '700' }],
        /** Valor da cobrança e do cartão nos pagamentos do cliente (18/24, bold). */
        'valor-destaque': ['1.125rem', { lineHeight: '1.5rem', fontWeight: '700', letterSpacing: '-0.005em' }],
        /** Título de cada metade da tela de tipo de conta, 24 a 32 px, peso 600, entrelinha 1,15. Uso: text-titulo-metade. */
        'titulo-metade': ['clamp(24px, 2.4vw, 32px)', { lineHeight: '1.15', fontWeight: '600' }],
        /** Título de página (DESIGN.md), 26 a 34 px, peso 600, entrelinha 1,15. Uso: text-titulo-pagina. */
        'titulo-pagina': ['clamp(26px, 2.5vw, 34px)', { lineHeight: '1.15', fontWeight: '600', letterSpacing: '-0.015em' }],
        /** Título de seção, 20 px, peso 700. Uso: text-titulo-secao. */
        'titulo-secao': ['1.25rem', { lineHeight: '1.3', fontWeight: '700' }],
        /** Subtítulo de bloco, 16 px, peso 700. Uso: text-subtitulo. */
        subtitulo: ['1rem', { lineHeight: '1.4', fontWeight: '700' }],
        /** Texto de apoio de 15 px, entrelinha 1,5. Uso: text-apoio-leitura. (Texto corrido: text-corpo; apoio curto e tabela: text-corpo-denso, 14 px.) */
        'apoio-leitura': ['0.9375rem', { lineHeight: '1.5' }],
        /** Número de 56 px do painel escuro "Veículos parados" do back office, peso 600. Use com a classe largura-125. Uso: text-numero-painel. */
        'numero-painel': ['3.5rem', { lineHeight: '1', fontWeight: '600' }],
        /** Nome do modelo no cartão de veículo, 24 px, peso 600. Use com a classe largura-125. Uso: text-nome-modelo. */
        'nome-modelo': ['1.5rem', { lineHeight: '1.2', fontWeight: '600', letterSpacing: '-0.01em' }],
        /** Número do cronômetro da devolução, de 30 px no celular a 44 px no computador, peso 600. Use com a classe largura-125. Uso: text-numero-cronometro. */
        'numero-cronometro': ['clamp(30px, 3.2vw, 44px)', { lineHeight: '1', fontWeight: '600' }],
        /** Número grande (indicador, preço), 34 px, peso 600. Use com a classe largura-125. */
        'numero-grande': ['2.125rem', { lineHeight: '1.1', fontWeight: '600' }],
        /** Número de cada linha da seção Agora da visão da plataforma, 30 px, peso 600. Use com a classe largura-125. Uso: text-numero-linha. */
        'numero-linha': ['1.875rem', { lineHeight: '1', fontWeight: '600' }],
        /** Valor do total da lista chave e valor, 26 px, peso 600. Use com a classe largura-125. */
        'valor-total': ['1.625rem', { lineHeight: '1.1', fontWeight: '600' }],
        /** Marca AutoVia no portal do cliente: 19 px, peso 700, espaçamento de 0,06 em. Uso: text-marca-portal. */
        'marca-portal': ['1.1875rem', { lineHeight: '1.2', fontWeight: '700', letterSpacing: '0.06em' }],
        /** Marca AutoVia no back office: 17 px, peso 700, espaçamento de 0,06 em. Uso: text-marca-backoffice. */
        'marca-backoffice': ['1.0625rem', { lineHeight: '1.2', fontWeight: '700', letterSpacing: '0.06em' }],
        /** Título do evento da linha do tempo: 19 px, peso 700. Uso: text-titulo-evento. */
        'titulo-evento': ['1.1875rem', { lineHeight: '1.3', fontWeight: '700' }],
        /** Contador do filtro em cartões: 18 px, peso 700. Uso: text-contagem-filtro. */
        'contagem-filtro': ['1.125rem', { lineHeight: '1.2', fontWeight: '700' }],
        /** Título da tela de acesso sobre a garagem: de 30 a 46 px, peso 600, entrelinha 1,1. Uso: text-titulo-garagem. */
        'titulo-garagem': ['clamp(30px, 3.4vw, 46px)', { lineHeight: '1.1', fontWeight: '600', letterSpacing: '-0.015em' }],
        /** Subtítulo da tela de acesso sobre a garagem: 18 px, entrelinha 1,5. Uso: text-subtitulo-garagem. */
        'subtitulo-garagem': ['1.125rem', { lineHeight: '1.5' }],
        /** Texto do botão principal da tela de acesso sobre a garagem: 17 px, peso 600. Uso: text-botao-garagem. */
        'botao-garagem': ['1.0625rem', { lineHeight: '1.5', fontWeight: '600' }],
        /** Rodapé da tela de acesso sobre a garagem: 13,5 px. Uso: text-rodape-garagem. */
        'rodape-garagem': ['0.84375rem', { lineHeight: '1.4' }],
        /** Frase de resumo da visão geral do back office: 22 px, entrelinha 1,4. Uso: text-frase-visao. */
        'frase-visao': ['1.375rem', { lineHeight: '1.4' }],
        /** Número do indicador do back office: 28 px, peso 600, usado com largura-125. Uso: text-indicador-backoffice. */
        'indicador-backoffice': ['1.75rem', { lineHeight: '1.15', fontWeight: '600' }],
        /** Título de linha de lista ou cabeçalho de livro do back office, 17 px, peso 700. Uso: text-destaque-linha. */
        'destaque-linha': ['1.0625rem', { lineHeight: '1.3', fontWeight: '700' }],
        /** Nome do veículo nas telas de checkout e confirmação do portal do cliente, 22 px, peso 600. Uso: text-modelo-destaque. */
        'modelo-destaque': ['1.375rem', { lineHeight: '1.25', fontWeight: '600' }],
        /** Preço da diária no checkout do portal do cliente, 24 px, peso 600, usado com largura-125. Uso: text-preco-diaria. */
        'preco-diaria': ['1.5rem', { lineHeight: '1.1', fontWeight: '600' }],
        /** Código da reserva no voucher, 30 px, peso 600, espaçamento de 0,02 em. Uso: text-codigo-reserva. */
        'codigo-reserva': ['1.875rem', { lineHeight: '1.15', fontWeight: '600', letterSpacing: '0.02em' }],
        /** Título da página inicial do portal do cliente, de 30 a 48 px, peso 600, entrelinha 1,1. Uso: text-titulo-inicio. */
        'titulo-inicio': ['clamp(30px, 3.5vw, 48px)', { lineHeight: '1.1', fontWeight: '600', letterSpacing: '-0.015em' }],
        /** Título de lista e de seção de página do portal do cliente, de 24 a 30 px, peso 600. Uso: text-titulo-lista. */
        'titulo-lista': ['clamp(24px, 2.3vw, 30px)', { lineHeight: '1.2', fontWeight: '600', letterSpacing: '-0.01em' }],
        /** Título de bloco (ficha e locadora) do portal do cliente, 24 px, peso 600. Uso: text-titulo-bloco. */
        'titulo-bloco': ['1.5rem', { lineHeight: '1.2', fontWeight: '600', letterSpacing: '-0.01em' }],
        /** Nome do veículo na faixa preta do portal do cliente, de 28 a 44 px, peso 600. Uso: text-titulo-detalhe. */
        'titulo-detalhe': ['clamp(28px, 3.2vw, 44px)', { lineHeight: '1.1', fontWeight: '600', letterSpacing: '-0.015em' }],
        /** Subtítulo de 17 px na faixa preta do portal do cliente. Uso: text-apoio-faixa. */
        'apoio-faixa': ['1.0625rem', { lineHeight: '1.5' }],
        /** Texto de apoio do título do início do portal do cliente, 18 px. Uso: text-apoio-hero. */
        'apoio-hero': ['1.125rem', { lineHeight: '1.5' }],
        /** Nome da categoria no portal do cliente, 19 px, peso 600. Uso: text-nome-categoria. */
        'nome-categoria': ['1.1875rem', { lineHeight: '1.25', fontWeight: '600' }],
        /** Preço do cartão do veículo na busca do portal do cliente, 23 px, peso 600, usado com largura-125. Uso: text-preco-cartao. */
        'preco-cartao': ['1.4375rem', { lineHeight: '1.1', fontWeight: '600' }],
        /** Preço da diária na faixa preta do detalhe do veículo, de 26 a 32 px, peso 600, usado com largura-125. Uso: text-preco-detalhe. */
        'preco-detalhe': ['clamp(26px, 2.4vw, 32px)', { lineHeight: '1.1', fontWeight: '600' }],
        /** Selo da categoria sobre a foto, 14 px (mínimo de leitura), peso 600. Uso: text-etiqueta-foto. */
        'etiqueta-foto': ['0.875rem', { lineHeight: '1.2', fontWeight: '600' }],
        /** Valor da ficha do veículo e nome da locadora, 18 px, peso 600. Uso: text-valor-ficha. */
        'valor-ficha': ['1.125rem', { lineHeight: '1.4', fontWeight: '600' }],
        /** Iniciais da locadora no círculo, 17 px, peso 600. Uso: text-iniciais-locadora. */
        'iniciais-locadora': ['1.0625rem', { lineHeight: '1.2', fontWeight: '600' }],
      },
      borderRadius: {
        /** Controles (botões e campos), 6 px. Uso: rounded-controle. */
        controle: '6px',
        /** Cartões e painéis, 12 px. Uso: rounded-painel. */
        painel: '12px',
        /** Selos e pílulas, 999 px. Uso: rounded-pilula. */
        pilula: '999px',
        /** Notas e blocos de filtro, 8 px. Uso: rounded-bloco. */
        bloco: '8px',
        /** Zona de envio de arquivo do cadastro, 10 px. Uso: rounded-zona. */
        zona: '10px',
        /** Placa do veículo, 4 px. Uso: rounded-miudo. */
        miudo: '4px',
        /** Barra escura com os campos da tela de acesso sobre a garagem, 14 px. Uso: rounded-barra. */
        barra: '14px',
        /** Palco da foto do carrossel da proposta de compra, 14 px. Uso: rounded-palco. */
        palco: '14px',
        /** Barra dos indicadores de foto do carrossel, 3 px. Uso: rounded-indicador. */
        indicador: '3px',
        /** Fio de brilho no topo da barra de campos da tela de acesso, 2 px. Uso: rounded-brilho. */
        brilho: '2px',
      },
      transitionDuration: {
        /** Troca de foto do carrossel da proposta (0,55 s). Uso: duration-carrossel. */
        carrossel: '550ms',
      },
      transitionTimingFunction: {
        /** Curva de esmaecimento do carrossel da proposta. Uso: ease-carrossel. */
        carrossel: 'cubic-bezier(.16,1,.3,1)',
      },
      /** Entrada suave da foto de fundo da tela de acesso (2,4 s). Uso: motion-safe:animate-assentar. */
      keyframes: {
        assentar: {
          from: { transform: 'scale(1.05)' },
          to: { transform: 'scale(1)' },
        },
      },
      animation: {
        assentar: 'assentar 2.4s cubic-bezier(.16,1,.3,1) both',
      },
      boxShadow: {
        /** Brilho do painel escuro da tela de acesso (0 0 18px 1px, laranja de 55%). Uso: shadow-brilho-acento. */
        'brilho-acento': '0 0 18px 1px rgb(255 150 80 / 0.55)',
        /** Painel de busca do início do portal do cliente, uma das três exceções de sombra do DESIGN.md. Uso: shadow-painel-busca. */
        'painel-busca': '0 16px 40px rgba(12, 13, 15, 0.14)',
        /** Caixa de resumo fixa da locação, uma das três exceções de sombra do DESIGN.md. Uso: shadow-resumo-fixo. */
        'resumo-fixo': '0 16px 40px rgb(12 13 15 / 0.08)',
        /** Folha do contrato digital, uma das três exceções de sombra do DESIGN.md. Uso: shadow-folha-contrato. */
        'folha-contrato': '0 12px 32px rgba(12, 13, 15, 0.06)',
      },
    },
  },
  plugins: [larguraExpandida],
}
