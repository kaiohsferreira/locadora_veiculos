# src/api

Há `client.ts` (a instância única do Axios, com os dois interceptadores: token na
requisição e conversão do ProblemDetails em `ErroApi` na resposta) e um arquivo por
módulo da API (ex.: `veiculos.ts`, `reservas.ts`, `plataformaCompras.ts`). A maior parte dos módulos tem o teste ao lado (`*.test.ts`).

## Regra: nenhum endpoint inventado

Cada módulo tem o seu arquivo, com as funções tipadas para as rotas do contrato dele.
Nenhuma rota é inventada. Os tipos dos DTOs ficam em `src/types/`, com o nome do módulo
(ex.: `src/types/reservas.ts`).

## Modelo de cada módulo

```ts
// src/api/<modulo>.ts  (funções tipadas, usando a instância única)
import { api } from './client';
import type { Pagina } from '@/types/api';
import type { MeuDto } from '@/types/<modulo>';

export async function listarAlgo(): Promise<Pagina<MeuDto>> {
  const { data } = await api.get<Pagina<MeuDto>>('<rota exata do contrato>');
  return data;
}
```

```ts
// src/features/<processo>/hooks/useAlgo.ts  (único ponto de acesso das telas)
import { useQuery } from '@tanstack/react-query';
import { listarAlgo } from '@/api/<modulo>';

export function useAlgo() {
  return useQuery({ queryKey: ['<modulo>', 'lista'], queryFn: listarAlgo });
}
```

A chave da consulta começa por uma constante da família, como em
`CHAVE_PLATAFORMA_CATEGORIAS` (`src/features/plataforma/categorias/hooks/useCategoriasPlataforma.ts`),
que também inclui o filtro na chave.

- Nenhum componente importa `client.ts` nem chama o Axios direto. As telas (`.tsx`) só
  usam os hooks.
- Toda falha chega como `ErroApi` (`status`, `mensagem`, `erros?`). Para exibir, use
  `obterMensagemErro(erro)` de `@/lib/erros` com `useAviso().erro(...)` ou o componente
  `EstadoErro`.
- Mutação que muda dado já mostrado em outra consulta chama `queryClient.invalidateQueries`
  no `onSuccess`. Exemplo: `invalidarCategorias` (`useCategoriasPlataforma.ts`),
  usado nas mutações `useCriarCategoria`, `useEditarCategoria` e `useAlterarSituacaoCategoria`.
- Para o retorno de sucesso, use `useAviso().sucesso(...)`, como em
  `src/features/plataforma/categorias/pages/CategoriasPlataformaPagina.tsx` (no retorno de desativar e reativar).
