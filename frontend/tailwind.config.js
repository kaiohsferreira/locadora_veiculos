import plugin from 'tailwindcss/plugin';

/** Utilitário `largura-125`: Archivo na largura expandida (font-stretch 125%), para títulos, nomes de modelo, preços e números grandes. */
const larguraExpandida = plugin(({ addUtilities }) => {
  addUtilities({
    '.largura-125': { fontStretch: '125%' },
  });
});

/**
 * Design system da AutoVia.
 *
 * Redesign (DESIGN.md): os tokens com nomes em português (preto, sobre-preto, cinza-*, linha, borda-campo,
 * texto-secundario, acento, erro, placa-azul, etapa-borda, situacao-*) são os únicos de cor de texto, borda e status.
 * Na limpeza de 11/12/2026 saíram os tokens antigos (navy, steel, orange.acao, texto.suave, texto.apoio, borda.forte,
 * status.sucesso, status.perigo, frota.oficina, manutencao.alerta-trilho e os demais), sem nenhuma referência em src/
 * (produção, e testes que não citem o nome como presença), index.html e index.css.
 * Componentes em `src/components/ui`: ver o JSDoc de cada um.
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

      // ---- Redesign (DESIGN.md): tokens de cor ----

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
        /** Placeholder do campo sobre preto (tela de acesso e recuperação, protótipo `.fd::placeholder`). Acrescentado em 11/12/2026. Uso: placeholder:text-preto-campo-placeholder. */
        'campo-placeholder': '#9AA0AA',
      },
      /**
       * Verde de "conferido" sobre preto (check do cronômetro da locação, protótipo Locacoes.html). Valor novo, acrescentado
       * em 11/12/2026 para o redesign do portal do cliente. Uso: text-sucesso-sobre-preto.
       */
      'sucesso-sobre-preto': '#5FD39A',
      /** Verde do check e do texto "concluída" na faixa preta da confirmação de locadora (protótipo LocadoraConfirmacao). Valor novo, acrescentado em 11/12/2026. Uso: text-sucesso-faixa. */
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
        /** Trilha de navegação sobre preto (Veiculo.html, texto de 14 px). Valor novo, acrescentado em 11/12/2026. Uso: text-sobre-preto-trilha. */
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
       * Acento único (cor laranja-avermelhada do DESIGN.md): barras do logo, sublinhado do menu ativo, anel de foco. NÃO é cor de
       * botão nem de alerta. Uso: text-acento, outline-acento. Nome próprio: `destaque` é o nome do boxShadow antigo do cadastro.
       */
      acento: {
        DEFAULT: '#E1401A',
        /** Anel de foco sobre preto. Uso: outline-acento-foco-sobre-preto. */
        'foco-sobre-preto': '#FF7A4D',
        /** Aviso de pendência sobre preto (linha "Você possui 1 cobrança pendente.", protótipo). Uso: text-acento-sobre-preto. */
        'sobre-preto': '#FFB199',
        /** Brilho da linha de destaque do painel escuro da tela de acesso (protótipo, gradiente de `#FFB37A`). Acrescentado em 11/12/2026. Uso: from-acento-brilho. */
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
      /** Botão desabilitado do protótipo (`.bp[disabled]`): fundo cinza e texto cinza-escuro. Uso: disabled:bg-desabilitado-fundo, disabled:text-desabilitado-texto. */
      desabilitado: {
        fundo: '#C9CDD3',
        texto: '#4A4F58',
      },
      /** Fundo suave de bloco confirmado (opção marcada e campo com dado válido do protótipo). Uso: bg-sucesso-suave. */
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
      /**
       * Margem lateral das páginas do back office (backoffice.css, `.bo` e `.ab`): 16 px em celular, 3,5% da largura no meio,
       * 48 px no máximo. Uso: px-margem-pagina. Acrescentado em 11/12/2026 (O1).
       */
      spacing: {
        'margem-pagina': 'clamp(16px, 3.5vw, 48px)',
        /** Redesign (voucher da reserva): selo circular de 52 px. Uso: h-selo-voucher w-selo-voucher. Acrescentado em 11/12/2026. */
        'selo-voucher': '52px',
        /** Back office (backoffice.css, `.two > .side`): coluna lateral fixa de 360 px ao lado do conteúdo. Uso: lg:grid-cols-[minmax(0,1fr)_coluna-lateral-backoffice]. Acrescentado em 11/12/2026 (O5). */
        'coluna-lateral-backoffice': '360px',
        /** Contrato digital (`.pp` do protótipo BoContrato.html): preenchimento da folha do contrato, de 20 a 44 px. Uso: p-folha-contrato. Acrescentado em 11/12/2026 (O5). */
        'folha-contrato': 'clamp(20px, 4vw, 44px)',
        /** Contrato digital (protótipo BoContrato.html, `.fu`): altura da área de assinatura, 170 px. Uso: h-altura-quadro-assinatura. Acrescentado em 11/12/2026 (O5). */
        'altura-quadro-assinatura': '170px',
        /** Vistoria (protótipo BoVistoria.html, `.mk`): marcador de avaria no desenho, 26 px. Uso: h-marcador-avaria w-marcador-avaria. Acrescentado em 11/12/2026 (O5). */
        'marcador-avaria': '26px',
        /** Plataforma (painel de detalhe de locadora, protótipo PlLocadoras.html): coluna lateral de 460 px. Uso: xl:grid-cols-[minmax(0,1fr)_theme(spacing.coluna-painel-locadora)]. Acrescentado em 11/12/2026. */
        'coluna-painel-locadora': '460px',
      },
      /**
       * Largura de borda de 1,5 px dos botões e campos do protótipo (largura, não cor: a cor `contorno` é outro token).
       * Uso: border-1.5. Acrescentado em 11/12/2026.
       */
      borderWidth: {
        '1.5': '1.5px',
      },
      /** Deslocamento do sublinhado do nome em link (protótipo, 3 px). Uso: underline-offset-link. Acrescentado em 11/12/2026. */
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
        /** Tela de acesso: nome da marca (22/28, bold). */
        marca: ['1.375rem', { lineHeight: '1.75rem', fontWeight: '700', letterSpacing: '-0.01em' }],
        /** Tela de acesso: microtexto em caixa alta (11/14). */
        micro: ['0.6875rem', { lineHeight: '0.875rem', fontWeight: '500', letterSpacing: '0.03em' }],
        /** Tela de acesso: rótulo curto e link de apoio (12/16, semibold). */
        rotulo: ['0.75rem', { lineHeight: '1rem', fontWeight: '600', letterSpacing: '0.02em' }],
        /** Minhas reservas (design 29): nome do veículo no cartão (18/24, negrito). Autorizado pelo Kaio em 16/11/2026. */
        'nome-veiculo': ['1.125rem', { lineHeight: '1.5rem', fontWeight: '700' }],
        /** Cadastro de veículo (tela 05): placa no campo (16/22, semibold). Autorizado pelo Kaio em 16/11/2026. */
        'titulo-md': ['1rem', { lineHeight: '1.375rem', fontWeight: '600', letterSpacing: '0em' }],
        /** Cadastro de veículo (tela 05): chassi, renavam, anos e quilometragem (13/18, medium). Autorizado pelo Kaio em 16/11/2026. */
        'dado-tabular': ['0.8125rem', { lineHeight: '1.125rem', fontWeight: '500', letterSpacing: '0.02em' }],
        /** Cadastro de veículo (tela 05): texto de ajuda sob os campos (12/16, com respiro de letra). Autorizado pelo Kaio em 16/11/2026. */
        apoio: ['0.75rem', { lineHeight: '1rem', fontWeight: '400', letterSpacing: '0.01em' }],
        /** Cadastro de veículo (tela 05): emblema "BR" da placa (9px). Autorizado pelo Kaio em 16/11/2026. */
        emblema: ['0.5625rem', { lineHeight: '0.875rem', fontWeight: '700' }],
        /** Pagamentos do cliente (tela 30): valor da cobrança e do cartão (18/24, bold). Valor novo da tela 30, listado para o Kaio. */
        'valor-destaque': ['1.125rem', { lineHeight: '1.5rem', fontWeight: '700', letterSpacing: '-0.005em' }],
        /** Redesign (tipo de conta, protótipo `.half h2`): título de cada metade, 24 a 32 px, peso 600, entrelinha 1,15. Valor novo, acrescentado em 11/12/2026. Uso: text-titulo-metade. */
        'titulo-metade': ['clamp(24px, 2.4vw, 32px)', { lineHeight: '1.15', fontWeight: '600' }],
        /** Redesign: título de página (DESIGN.md), 26 a 34 px, peso 600, entrelinha 1,15. Uso: text-titulo-pagina. */
        'titulo-pagina': ['clamp(26px, 2.5vw, 34px)', { lineHeight: '1.15', fontWeight: '600', letterSpacing: '-0.015em' }],
        /** Redesign: título de seção, 20 px, peso 700. Uso: text-titulo-secao. */
        'titulo-secao': ['1.25rem', { lineHeight: '1.3', fontWeight: '700' }],
        /** Redesign: subtítulo de bloco, 16 px, peso 700. Uso: text-subtitulo. */
        subtitulo: ['1rem', { lineHeight: '1.4', fontWeight: '700' }],
        /** Redesign: texto de apoio de 15 px, entrelinha 1,5. Uso: text-apoio-leitura. (Texto corrido: text-corpo; apoio curto e tabela: text-corpo-denso, 14 px.) */
        'apoio-leitura': ['0.9375rem', { lineHeight: '1.5' }],
        /** Redesign, back office (BoCustos.html, `.dkb` do painel escuro): número de 56 px do painel "Veículos parados", peso 600. Valor novo, acrescentado em 12/12/2026 para a tela 10. Use com a classe largura-125. Uso: text-numero-painel. */
        'numero-painel': ['3.5rem', { lineHeight: '1', fontWeight: '600' }],
        /** Redesign: nome do modelo no cartão (Locacoes.html e Reservas.html, 24 px, peso 600). Valor novo, acrescentado em 11/12/2026. Use com a classe largura-125. Uso: text-nome-modelo. */
        'nome-modelo': ['1.5rem', { lineHeight: '1.2', fontWeight: '600', letterSpacing: '-0.01em' }],
        /** Redesign: número do cronômetro da devolução (Locacoes.html), de 30 px no celular a 44 px no computador, peso 600. Valor novo, acrescentado em 11/12/2026. Use com a classe largura-125. Uso: text-numero-cronometro. */
        'numero-cronometro': ['clamp(30px, 3.2vw, 44px)', { lineHeight: '1', fontWeight: '600' }],
        /** Redesign: número grande (indicador, preço), 34 px, peso 600. Use com a classe largura-125. */
        'numero-grande': ['2.125rem', { lineHeight: '1.1', fontWeight: '600' }],
        /** Redesign, plataforma (PlVisao.html, `.sr b.n`): número de cada linha da seção Agora, 30 px, peso 600. Valor novo, acrescentado em 11/12/2026 para a visão da plataforma. Use com a classe largura-125. Uso: text-numero-linha. */
        'numero-linha': ['1.875rem', { lineHeight: '1', fontWeight: '600' }],
        /** Redesign: valor do total da lista chave e valor, 26 px, peso 600. Use com a classe largura-125. */
        'valor-total': ['1.625rem', { lineHeight: '1.1', fontWeight: '600' }],
        /** Marca AutoVia no portal do cliente: 19 px, peso 700, espaçamento de 0,06 em (protótipo). Uso: text-marca-portal. */
        'marca-portal': ['1.1875rem', { lineHeight: '1.2', fontWeight: '700', letterSpacing: '0.06em' }],
        /** Marca AutoVia no back office: 17 px, peso 700, espaçamento de 0,06 em (protótipo). Uso: text-marca-backoffice. */
        'marca-backoffice': ['1.0625rem', { lineHeight: '1.2', fontWeight: '700', letterSpacing: '0.06em' }],
        /** Título do evento da linha do tempo (`.rt b`): 19 px, peso 700. Uso: text-titulo-evento. */
        'titulo-evento': ['1.1875rem', { lineHeight: '1.3', fontWeight: '700' }],
        /** Contador do filtro em cartões (`.fl b`): 18 px, peso 700. Uso: text-contagem-filtro. */
        'contagem-filtro': ['1.125rem', { lineHeight: '1.2', fontWeight: '700' }],
        /** Tela de acesso sobre a garagem (protótipo Acesso.html): título de 30 a 46 px, peso 600, entrelinha 1,1. Uso: text-titulo-garagem. Acrescentado em 11/12/2026. */
        'titulo-garagem': ['clamp(30px, 3.4vw, 46px)', { lineHeight: '1.1', fontWeight: '600', letterSpacing: '-0.015em' }],
        /** Tela de acesso sobre a garagem: subtítulo de 18 px, entrelinha 1,5. Uso: text-subtitulo-garagem. Acrescentado em 11/12/2026. */
        'subtitulo-garagem': ['1.125rem', { lineHeight: '1.5' }],
        /** Tela de acesso sobre a garagem: texto do botão principal de 17 px, peso 600. Uso: text-botao-garagem. Acrescentado em 11/12/2026. */
        'botao-garagem': ['1.0625rem', { lineHeight: '1.5', fontWeight: '600' }],
        /** Tela de acesso sobre a garagem: rodapé de 13,5 px. Uso: text-rodape-garagem. Acrescentado em 11/12/2026. */
        'rodape-garagem': ['0.84375rem', { lineHeight: '1.4' }],
        /** Back office, visão geral (VisaoGeral.html, `.br p`): frase de resumo de 22 px, entrelinha 1,4. Uso: text-frase-visao. Acrescentado em 11/12/2026 (O1). */
        'frase-visao': ['1.375rem', { lineHeight: '1.4' }],
        /** Back office (backoffice.css, `.fig dd`): número do indicador de 28 px, peso 600, usado com largura-125. Uso: text-indicador-backoffice. Acrescentado em 11/12/2026 (O1). */
        'indicador-backoffice': ['1.75rem', { lineHeight: '1.15', fontWeight: '600' }],
        /** Back office (backoffice.css, `.lg .h`, `.qn`): título de linha de lista ou cabeçalho de livro, 17 px, peso 700. Uso: text-destaque-linha. Acrescentado em 11/12/2026 (O1). */
        'destaque-linha': ['1.0625rem', { lineHeight: '1.3', fontWeight: '700' }],
        /** Redesign, portal do cliente (protótipos Checkout.html e Confirmacao.html): nome do veículo, 22 px, peso 600. Uso: text-modelo-destaque. Acrescentado em 11/12/2026. */
        'modelo-destaque': ['1.375rem', { lineHeight: '1.25', fontWeight: '600' }],
        /** Redesign, portal do cliente (Checkout.html, `.pr strong`): preço da diária, 24 px, peso 600, usado com largura-125. Uso: text-preco-diaria. Acrescentado em 11/12/2026. */
        'preco-diaria': ['1.5rem', { lineHeight: '1.1', fontWeight: '600' }],
        /** Redesign, portal do cliente (Confirmacao.html): código da reserva no voucher, 30 px, peso 600, espaçamento de 0,02 em. Uso: text-codigo-reserva. Acrescentado em 11/12/2026. */
        'codigo-reserva': ['1.875rem', { lineHeight: '1.15', fontWeight: '600', letterSpacing: '0.02em' }],
        /** Redesign, portal do cliente (Main.html): título da página inicial, de 30 a 48 px, peso 600, entrelinha 1,1. Uso: text-titulo-inicio. Acrescentado em 11/12/2026. */
        'titulo-inicio': ['clamp(30px, 3.5vw, 48px)', { lineHeight: '1.1', fontWeight: '600', letterSpacing: '-0.015em' }],
        /** Redesign, portal do cliente (Main.html e Busca.html): título de lista e de seção de página, de 24 a 30 px, peso 600. Uso: text-titulo-lista. Acrescentado em 11/12/2026. */
        'titulo-lista': ['clamp(24px, 2.3vw, 30px)', { lineHeight: '1.2', fontWeight: '600', letterSpacing: '-0.01em' }],
        /** Redesign, portal do cliente (Veiculo.html): título de bloco (ficha e locadora), 24 px, peso 600. Uso: text-titulo-bloco. Acrescentado em 11/12/2026. */
        'titulo-bloco': ['1.5rem', { lineHeight: '1.2', fontWeight: '600', letterSpacing: '-0.01em' }],
        /** Redesign, portal do cliente (Veiculo.html): nome do veículo na faixa preta, de 28 a 44 px, peso 600. Uso: text-titulo-detalhe. Acrescentado em 11/12/2026. */
        'titulo-detalhe': ['clamp(28px, 3.2vw, 44px)', { lineHeight: '1.1', fontWeight: '600', letterSpacing: '-0.015em' }],
        /** Redesign, portal do cliente (Veiculo.html): subtítulo de 17 px na faixa preta. Uso: text-apoio-faixa. Acrescentado em 11/12/2026. */
        'apoio-faixa': ['1.0625rem', { lineHeight: '1.5' }],
        /** Redesign, portal do cliente (Main.html): texto de apoio do título do início, 18 px. Uso: text-apoio-hero. Acrescentado em 11/12/2026. */
        'apoio-hero': ['1.125rem', { lineHeight: '1.5' }],
        /** Redesign, portal do cliente (Main.html): nome da categoria, 19 px, peso 600. Uso: text-nome-categoria. Acrescentado em 11/12/2026. */
        'nome-categoria': ['1.1875rem', { lineHeight: '1.25', fontWeight: '600' }],
        /** Redesign, portal do cliente (Busca.html): preço do cartão do veículo, 23 px, peso 600, usado com largura-125. Uso: text-preco-cartao. Acrescentado em 11/12/2026. */
        'preco-cartao': ['1.4375rem', { lineHeight: '1.1', fontWeight: '600' }],
        /** Redesign, portal do cliente (Veiculo.html): preço da diária na faixa preta, de 26 a 32 px, peso 600, usado com largura-125. Uso: text-preco-detalhe. Acrescentado em 11/12/2026. */
        'preco-detalhe': ['clamp(26px, 2.4vw, 32px)', { lineHeight: '1.1', fontWeight: '600' }],
        /** Redesign, portal do cliente (Busca.html): selo da categoria sobre a foto, 14 px (mínimo de leitura), peso 600. Uso: text-etiqueta-foto. Acrescentado em 11/12/2026. */
        'etiqueta-foto': ['0.875rem', { lineHeight: '1.2', fontWeight: '600' }],
        /** Redesign, portal do cliente (Veiculo.html): valor da ficha do veículo e nome da locadora, 18 px, peso 600. Uso: text-valor-ficha. Acrescentado em 11/12/2026. */
        'valor-ficha': ['1.125rem', { lineHeight: '1.4', fontWeight: '600' }],
        /** Redesign, portal do cliente (Veiculo.html): iniciais da locadora no círculo, 17 px, peso 600. Uso: text-iniciais-locadora. Acrescentado em 11/12/2026. */
        'iniciais-locadora': ['1.0625rem', { lineHeight: '1.2', fontWeight: '600' }],
      },
      borderRadius: {
        cartao: '8px',
        /** Redesign: controles (botões e campos), 6 px. Uso: rounded-controle. */
        controle: '6px',
        /** Redesign: cartões e painéis, 12 px. Uso: rounded-painel. */
        painel: '12px',
        /** Redesign: selos e pílulas, 999 px. Uso: rounded-pilula. */
        pilula: '999px',
        /** Redesign: notas e blocos de filtro do protótipo, 8 px (`.note`, `.sgm`, `.fl`). Uso: rounded-bloco. */
        bloco: '8px',
        /** Redesign (cadastro, protótipo `.up2`): zona de envio de arquivo, 10 px. Valor novo, acrescentado em 11/12/2026. Uso: rounded-zona. */
        zona: '10px',
        /** Redesign: placa do veículo (`.pl`), 4 px. Uso: rounded-miudo. */
        miudo: '4px',
        /** Tela de acesso sobre a garagem: barra escura com os campos, 14 px (protótipo `.ac` da tela de acesso). Uso: rounded-barra. Acrescentado em 11/12/2026. */
        barra: '14px',
        /** Carrossel da proposta de compra (`.car` do protótipo, DESIGN.md): palco da foto, 14 px. Uso: rounded-palco. */
        palco: '14px',
        /** Redesign (carrossel da proposta, `.pt` do protótipo): barra dos indicadores de foto, 3 px. Uso: rounded-indicador. Acrescentado em 11/12/2026. */
        indicador: '3px',
        /** Redesign (tela de acesso, protótipo Acesso.html:68): fio de brilho no topo da barra de campos, 2 px. Uso: rounded-brilho. Acrescentado em 11/12/2026. */
        brilho: '2px',
      },
      transitionDuration: {
        /** Troca de foto do carrossel da proposta (0,55 s, DESIGN.md). Uso: duration-carrossel. */
        carrossel: '550ms',
      },
      transitionTimingFunction: {
        /** Curva de esmaecimento do carrossel da proposta (DESIGN.md). Uso: ease-carrossel. */
        carrossel: 'cubic-bezier(.16,1,.3,1)',
      },
      /** Entrada suave da foto de fundo da tela de acesso (protótipo `.bgk`, 2,4 s). Uso: motion-safe:animate-assentar. Acrescentado em 11/12/2026. */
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
        /** Brilho do painel escuro da tela de acesso (protótipo: 0 0 18px 1px rgba(255,150,80,.55)). Acrescentado em 11/12/2026. Uso: shadow-brilho-acento. */
        'brilho-acento': '0 0 18px 1px rgb(255 150 80 / 0.55)',
        cartao: '0 1px 2px 0 rgb(16 36 62 / 0.06), 0 1px 3px 0 rgb(16 36 62 / 0.10)',
        /** Cadastro (design 20): sombra larga e suave do cartão principal. */
        destaque: '0 12px 40px -8px rgb(16 36 62 / 0.08), 0 2px 8px -2px rgb(16 36 62 / 0.04)',
        /** Redesign, portal do cliente (Main.html): painel de busca do início, uma das exceções de sombra do DESIGN.md. Uso: shadow-painel-busca. Acrescentado em 11/12/2026. */
        'painel-busca': '0 16px 40px rgba(12, 13, 15, 0.14)',
        /** Caixa de resumo fixa da locação (sombra do protótipo Checkout.html: 0 16px 40px, 8% de preto). Uma das três exceções de sombra do DESIGN.md. Acrescentado em 11/12/2026. Uso: shadow-resumo-fixo. */
        'resumo-fixo': '0 16px 40px rgb(12 13 15 / 0.08)',
        /** Folha do contrato (`.pp` do protótipo BoContrato.html: 0 12px 32px, 6% de preto). Uma das três exceções de sombra do DESIGN.md. Acrescentado em 11/12/2026 (O5). Uso: shadow-folha-contrato. */
        'folha-contrato': '0 12px 32px rgba(12, 13, 15, 0.06)',
      },
    },
  },
  plugins: [larguraExpandida],
}
