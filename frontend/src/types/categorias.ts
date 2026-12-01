/**
 * Foto da categoria (contrato categoria v4, parte 2): link assinado que vale alguns minutos. A chave do arquivo nunca sai.
 */
export interface FotoCategoria {
  url: string;
  /** Momento em que o link vence (texto de data e hora que o servidor mandou). */
  expiraEm: string;
}

/**
 * Categoria de veículo (contrato categoria.contract.json v4, ReturnCategoriaVO). A categoria é global, sem empresa:
 * a lista é pública, e a tela de veículo só usa o id e o nome dela.
 */
export interface CategoriaVeiculo {
  idCategoria: number;
  nome: string;
  descricao: string | null;
  /** Diária base em reais, como número. */
  valorDiariaBase: number;
  /** Diária base formatada pelo servidor (ex.: "R$ 150,00"). */
  valorDiariaBaseStr: string;
  /**
   * Foto da categoria (parte 2). Opcional no tipo: o servidor sempre manda o campo, mas as telas que só usam o nome
   * da categoria não precisam dele (e assim não se mexe nos dados de teste delas). Nulo quando não há foto.
   */
  fotoCategoria?: FotoCategoria | null;
  /** Frase pronta do servidor quando a categoria tem foto e ela não pôde ser assinada agora. Nulo nos demais. */
  erroFotoCategoria?: string | null;
}

/** Corpo de criar e editar categoria (contrato categoria v4: POST e PUT /api/categorias). */
export interface RequisicaoCategoria {
  nome: string;
  /** Null quando a descrição fica em branco. */
  descricao: string | null;
  valorDiariaBase: number;
}
