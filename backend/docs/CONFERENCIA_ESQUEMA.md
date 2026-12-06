# Conferência do esquema: migration `Inicial` x especificação (T-BE-02)

Data: 04/11/2026 · Responsável: Kaio Henrique dos Santos Ferreira

Atualizado em 04/12/2026 (T-BE-02, RF-44; migration 29, `AdicionarTipoFuncionario`) · Estado: **entregue com ressalva**

## Regra de equivalência e estado (19/11/2026)

"Equivalente ao Apêndice A" é lido neste projeto como "Apêndice A mais as diferenças aprovadas pelo dono do projeto". Cada diferença está registrada em `docs/especificacao/desvios_aprovados.json`, com data, motivo e migration, e aparece no quadro abaixo. A especificação não prevê diferença aprovada; por isso o RF-44 está entregue com ressalva até o professor aceitar esta leitura.

- Estado: **entregue com ressalva**. A conversa com o professor sobre essa leitura é do Kaio.
- Rodada em banco vazio: **pendente do Kaio** (decisão dele de 19/11/2026: rodar num banco vazio e separado do da equipe, e repetir no fim do projeto). Este documento não traz resultado dela.
- Esta conferência não roda sozinha: não há CI. Quem gera a migration roda o script antes do commit.
- O script `tools/compare_schema.py`, no modo com o arquivo de decisões, liga cada diferença a um item `cobre` de um bloco do JSON. Acusa erro quando aparece diferença sem decisão registrada, ou decisão sem diferença. O modo literal (sem o 4º argumento) não mudou. O formato de `cobre` está no cabeçalho do script.

Regra das próximas migrations: toda migration nova que muda o esquema entra, no mesmo commit, em `docs/especificacao/desvios_aprovados.json` (com os campos `migration` e `cobre`) e no quadro deste documento. Rode o comando de conferência antes de commitar: ele tem de terminar sem diferença não registrada.

## O que o script prova e o que não prova

O script prova que nenhuma diferença do modelo em relação ao Apêndice ficou sem decisão registrada.

Limites: o script compara expressões em minúsculas (um CHECK com texto em caixa diferente passa), não confere o nome das chaves primárias e trata toda FK que não é CASCADE como NO ACTION. Ele NÃO prova o tipo de cada coluna das tabelas novas: isso só é conferido em alguns testes pontuais (por exemplo `SchemaModelTests.cs` e `ClienteDocumentoSchemaModelTests.cs`), não em todas as colunas. Ele também NÃO prova que as migrations criam esse modelo num banco de verdade (isso é a rodada em banco vazio).
Além disso, o casamento é só pelo nome: um item de `cobre` aceita qualquer tipo, expressão ou destino que tenha o mesmo nome. Um CHECK, FK ou índice com o mesmo nome e outro conteúdo passa como registrado. Um item `tabela:<nome>` cobre a tabela nova sem comparar as colunas dela, então uma coluna acrescentada depois a essa tabela não aparece. Item `falta:` não pode ser registrado. Item repetido em `cobre` conta como erro.

## Quadro: Apêndice A -> hoje

Números do modo literal (Apêndice A, sem decisões) e do modelo atual com as decisões, conferidos em 30/11/2026 e atualizados em 04/12/2026 (migration 29, `AdicionarTipoFuncionario`: +1 coluna e +1 CHECK; a coluna "Hoje" é o modelo atual):

| Item | Apêndice A | Hoje (Apêndice + decisões) |
|---|---|---|
| Tabelas | 16 | 26 (+10: `redefinicao_senha`, `empresa`, `cliente_locadora`, `sinistro_historico`, `veiculo_foto`, `cliente_documento`, `configuracao_cobranca_extra`, `apuracao_cobranca_extra`, `contrato_locacao`, `proposta_compra`) |
| Colunas | 148 | 341 |
| CHECK | 32 | 57 |
| Chaves estrangeiras | 22 | 48 |
| Índices | 11 | 44 (11 do Apêndice + 15 que eram UNIQUE + 18 novos) |
| UNIQUE | 15 | 0 |

Uma linha por decisão registrada (em `desvios_aprovados.json`):

| Bloco | Data da decisão | Migration(s) | O que acrescenta ou muda |
|---|---|---|---|
| `colunas_auditoria` | 04/11/2026 | `20261104221220_AuditoriaSoftDelete` | `created_at`, `updated_at` e `disabled_at` em todas as tabelas (script aplica) |
| `unique_para_indice` | 04/11/2026 | `20261104221220_AuditoriaSoftDelete` | 15 UNIQUE viram índices comuns (script aplica) |
| `colunas_acesso` | 05/11/2026 | `20261105094843_AdicionarSenhaHashAcesso` | `senha_hash` em `cliente` e `funcionario` (script aplica) |
| `recuperacao_senha_e_login_google` | 12/11/2026 | `20261112050622_AdicionarRecuperacaoSenhaEVinculoGoogle`; dados: `20261112050640_AdicionarIntegracaoGoogleEChavesEmail` | tabela `redefinicao_senha` (2 FKs, CHECK `ck_redefinicao_titular`, índice `idx_redefinicao_token`); `cliente.google_sub` e `idx_cliente_google_sub`; dados das integrações GOOGLE e EMAIL |
| `empresa_locadora` | 13/11/2026 | `20261114021446_AdicionarEmpresaLocadora` | tabela `empresa` (CHECK `ck_empresa_cnpj`, 2 índices); `id_empresa` em `funcionario` e `veiculo` (2 FKs, 2 índices); `ck_funcionario_cargo` aceita ADMINISTRADOR |
| `cliente_locadora` | 14/11/2026 | `20261114202316_AdicionarClienteLocadora` | tabela `cliente_locadora` (CHECK de status, 3 FKs, 2 índices); sem índice único |
| `sinistro_acompanhamento` | 16/11/2026 | `20261116204240_SinistroHistorico`; dados: `20261116204317_SeguradoraProvedor` | `sinistro.protocolo_seguradora`; tabela `sinistro_historico` (4 CHECK, 2 FKs, 1 índice) |
| `seguro_apolice_por_locadora` | 16/11/2026 | nenhuma (não muda esquema) | número da apólice único por locadora, validado no serviço |
| `veiculo_foto` | 16/11/2026 | `20261116233935_AdicionarVeiculoFoto` | tabela `veiculo_foto` (CHECK de ordem, 3 FKs, 1 índice) |
| `veiculo_fornecedor_nota_fiscal_compra` | 16/11/2026 | `20261117025802_AdicionarFornecedorNotaFiscalCompraVeiculo` | `veiculo.fornecedor` e `veiculo.numero_nota_fiscal_compra`; `veiculo.modelo` de 40 para 60 |
| `cliente_documento` | 19/11/2026 | `20261119142116_AdicionarClienteDocumento` | tabela `cliente_documento` (CHECK de tipo, 1 FK, 1 índice) |
| `pagamento_id_transacao` | 19/11/2026 | `20261119162522_AdicionarIdTransacaoPagamento` | `pagamento.id_transacao` VARCHAR(40) NULL |
| `pagamento_pix_qr_copia_validade` | 20/11/2026 | `20261121000527_AdicionarPixPagamento` | `pagamento.qr_code_base64` TEXT NULL; `pagamento.pix_copia_e_cola` VARCHAR(512) NULL; `pagamento.pix_expira_em` TIMESTAMP NULL (3 colunas, sem indice e sem CHECK) |
| `vistoria_saida_comparacao` | 20/11/2026 | `20261118163147_VincularAvariasVistoriaSaida` | `vistoria.comparacao_realizada` BOOLEAN NOT NULL DEFAULT FALSE; `avaria.id_avaria_entrada` INT NULL (FK `fk_avaria_entrada`, índice `idx_avaria_entrada`) |
| `cobrancas_extras_configuradas` | 20/11/2026 | `20261119023757_CadastrarRegrasEApurarCobrancasExtras` | tabelas `configuracao_cobranca_extra` (5 CHECK, 2 FK, 1 índice) e `apuracao_cobranca_extra` (2 CHECK, 5 FK, 1 índice); `cobranca_extra.id_apuracao` (FK `fk_cobranca_apuracao`, índice `idx_cobranca_apuracao`) |
| `proposta_compra` | 21/11/2026 | `20261121151200_AdicionarPropostaCompra` | tabela `proposta_compra` (12 colunas, 5 CHECK, 2 FKs `fk_proposta_compra_veiculo` e `fk_proposta_compra_cliente`, índices comuns `idx_proposta_compra_veiculo` e `idx_proposta_compra_cliente`; sem índice único). Entrou no projeto em 27/11/2026, pela junção da branch da Maria |
| `avaria_angulo_posicao` | 26/11/2026 | `20261126222013_AdicionarAnguloPosicaoAvaria` | `avaria.angulo` VARCHAR(20) NULL; `avaria.pos_x` e `avaria.pos_y` NUMERIC(5,2) NULL; CHECKs `ck_avaria_angulo`, `ck_avaria_pos_x` e `ck_avaria_pos_y` (3 colunas e 3 CHECK, sem índice) |
| `contrato_locacao` | 26/11/2026 | `20261126225459_AdicionarContratoLocacao` | tabela `contrato_locacao` (13 colunas, 2 FKs `fk_contrato_locacao_locacao` e `fk_contrato_locacao_funcionario`, índice comum `idx_contrato_locacao_locacao`; sem CHECK e sem índice único) |
| `multas_locacao_identidade` | 30/11/2026 | `20261129192255_AdicionarIdentidadeMultasLocacao` | `cobranca_extra`: 5 colunas anuláveis (`identificador_provedor`, `provedor_multa`, `ambiente_multa`, `data_hora_infracao`, `codigo_infracao`); sem CHECK, FK ou índice |

Os três blocos antigos (`colunas_auditoria`, `unique_para_indice` e `colunas_acesso`) não têm o campo `migration` no JSON: o script os aplica pelo código e não precisam de `cobre`.

Os 16 do Apêndice A estão em dois arquivos: 14 tabelas de negócio em `apendice_A_tabelas_negocio.sql` e 2 de integração (a parte A.2 do Apêndice A) em `apendice_B_tabelas_integracoes.sql`. O título da T-BE-02 chama o segundo de "Apêndice B".

A especificação diz "dez índices" num ponto e 11 em outro. O Apêndice tem 11, e é esse número que o quadro usa.

Os números 148 colunas e 11 índices são do Apêndice A puro. Os números 193 e 26 da saída do segundo comando são o Apêndice com os desvios: 148 + 43 colunas de auditoria + 2 `senha_hash` = 193, e 11 + 15 UNIQUE convertidos em índice = 26. O quadro mostra o número de hoje (341 colunas e 44 índices).

Números da cadeia de migrations (`dotnet ef migrations script 0`, sem banco), medidos em 20/11/2026: 24 CREATE TABLE além do histórico, 0 DROP TABLE, 56 CREATE INDEX (15 únicos) e 15 DROP INDEX; no fim, 41 índices e nenhum único. O histórico tem 21 registros. (Medição de 19/11/2026, antes das migrations do Eduardo: 22, 52, 37 e 18.) Em 26/11/2026 entraram as migrations `AdicionarAnguloPosicaoAvaria` (só 3 colunas e 3 CHECK) e `AdicionarContratoLocacao` (1 tabela e 1 índice comum): o histórico passa a 23 registros. A cadeia inteira não foi medida de novo nessa data. Em 27/11/2026 entrou, pela junção da branch da Maria, a migration `AdicionarPropostaCompra` (1 tabela, 5 CHECK, 2 FKs e 2 índices comuns): o histórico passa a 24 registros. A cadeia inteira também não foi medida de novo nessa data. Em 30/11/2026 entrou a migration `AdicionarIdentidadeMultasLocacao` (5 colunas, sem CHECK, FK ou índice): a lista passa a 25 migrations. A cadeia inteira não foi medida de novo nessa data. Em 01/12/2026 entrou a migration `AdicionarFotoCategoria` (uma coluna, `chave_foto` em `categoria`, sem CHECK, FK ou índice): a lista passa a 26 migrations. A cadeia inteira não foi medida de novo nessa data. Em 01/12/2026, pelo desvio `cliente_ativo`, entrou a migration `AdicionarAtivoCliente` (uma coluna, `cliente.ativo`, sem CHECK, FK ou índice): a lista passa a 27 migrations. A cadeia inteira não foi medida de novo nessa data. Em 01/12/2026, pela decisão de encerrar a sessão antiga do cliente, entrou a migration `AdicionarVersaoSessaoCliente` (uma coluna, `cliente.versao_sessao`, sem CHECK, FK ou índice): a lista passa a 28 migrations. A cadeia inteira não foi medida de novo nessa data. Em 04/12/2026 entrou a migration `AdicionarTipoFuncionario` (uma coluna, `funcionario.tipo`, com o CHECK `ck_funcionario_tipo` e um UPDATE de dados): a lista passa a 29 migrations. A cadeia inteira não foi medida de novo nessa data.

## Migrations do projeto (29)

Lista das 29 migrations, na ordem. "Esquema" muda tabela, coluna, CHECK, FK ou índice; "dados" só mexe em linhas. A coluna "Script" é o arquivo em `docs/sql`.

| Nº | MigrationId | Esquema ou dados | Script |
|---|---|---|---|
| 01 | `20261104080642_Inicial` | esquema | `01_Inicial.sql` |
| 02 | `20261104080647_SeedIntegracoes` | dados | `02_SeedIntegracoes.sql` |
| 03 | `20261104221220_AuditoriaSoftDelete` | esquema | `03_AuditoriaSoftDelete.sql` |
| 04 | `20261105094843_AdicionarSenhaHashAcesso` | esquema | `04_AdicionarSenhaHashAcesso.sql` |
| 05 | `20261105103740_AjustarIntegracoesProvedores` | dados | `05_AjustarIntegracoesProvedores.sql` |
| 06 | `20261110134348_AdicionarChavesCaucao` | dados | `06_AdicionarChavesCaucao.sql` |
| 07 | `20261112050622_AdicionarRecuperacaoSenhaEVinculoGoogle` | esquema | `07_AdicionarRecuperacaoSenhaEVinculoGoogle.sql` |
| 08 | `20261112050640_AdicionarIntegracaoGoogleEChavesEmail` | dados | `08_AdicionarIntegracaoGoogleEChavesEmail.sql` |
| 11 | `20261114021446_AdicionarEmpresaLocadora` | esquema e dados | `11_AdicionarEmpresaLocadora.sql` |
| 12 | `20261114202316_AdicionarClienteLocadora` | esquema e dados | `12_AdicionarClienteLocadora.sql` |
| 13 | `20261116204240_SinistroHistorico` | esquema | `13_SinistroHistorico.sql` |
| 14 | `20261116204317_SeguradoraProvedor` | dados | `14_SeguradoraProvedor.sql` |
| 15 | `20261116204428_MultasProvedor` | dados | `15_MultasProvedor.sql` |
| 16 | `20261116233935_AdicionarVeiculoFoto` | esquema | `16_AdicionarVeiculoFoto.sql` |
| 17 | `20261117025802_AdicionarFornecedorNotaFiscalCompraVeiculo` | esquema | `17_AdicionarFornecedorNotaFiscalCompraVeiculo.sql` |
| 18 | `20261118180936_ArmazenamentoDiscoLocal` | dados | `18_ArmazenamentoDiscoLocal.sql` |
| 19 | `20261119142116_AdicionarClienteDocumento` | esquema | `19_AdicionarClienteDocumento.sql` |
| 20 | `20261119162522_AdicionarIdTransacaoPagamento` | esquema | `20_AdicionarIdTransacaoPagamento.sql` |
| 21 | `20261118163147_VincularAvariasVistoriaSaida` | esquema | `21_VincularAvariasVistoriaSaida.sql` |
| 22 | `20261119023757_CadastrarRegrasEApurarCobrancasExtras` | esquema | `22_CadastrarRegrasEApurarCobrancasExtras.sql` |
| 23 | `20261121000527_AdicionarPixPagamento` | esquema | `23_AdicionarPixPagamento.sql` |
| 25 | `20261126222013_AdicionarAnguloPosicaoAvaria` | esquema | `25_AdicionarAnguloPosicaoAvaria.sql` |
| 26 | `20261126225459_AdicionarContratoLocacao` | esquema | `26_AdicionarContratoLocacao.sql` |
| 27 | `20261121151200_AdicionarPropostaCompra` | esquema | `27_AdicionarPropostaCompra.sql` |
| 28 | `20261129192255_AdicionarIdentidadeMultasLocacao` | esquema | `28_AdicionarIdentidadeMultasLocacao.sql` |
| 29 | `20261201165948_AdicionarFotoCategoria` | esquema | `29_AdicionarFotoCategoria.sql` |
| 30 | `20261201213646_AdicionarAtivoCliente` | esquema | `30_AdicionarAtivoCliente.sql` |
| 31 | `20261202021859_AdicionarVersaoSessaoCliente` | esquema | `31_AdicionarVersaoSessaoCliente.sql` |
| 32 | `20261204045754_AdicionarTipoFuncionario` | esquema e dados | `32_AdicionarTipoFuncionario.sql` |

Os números 09 e 10 não existem (ver "Números 09 e 10 dos scripts"). Os números 21 e 22 são as migrations do Eduardo (ids 20261118163147 e 20261119023757): seguem a ordem de chegada ao projeto, por isso a tabela não está em ordem de id. O número 24 é script de dado do PIX (não é migration), por isso a tabela pula de 23 para 25. O número 27 é a migration da Maria (id 20261121151200, gerada em 21/11/2026): chegou ao projeto em 27/11/2026, depois da 25 e da 26, e por isso também fica fora da ordem de id. O EF aplica pela ordem de id, então num banco sem as três ela roda antes da 25 e da 26. O número 28 é a migration do Eduardo (id 20261129192255, tarefa P5-BE-03), juntada em 30/11/2026; tem o maior id da lista, então não muda a ordem de aplicação.

## Como conferir de novo (20/11/2026)

Na pasta `backend/`, com `python -I` (o script usa só a biblioteca padrão):

```bash
python -I tools/compare_schema.py docs/especificacao/apendice_A_tabelas_negocio.sql docs/especificacao/apendice_B_tabelas_integracoes.sql docs/sql/01_Inicial.sql
dotnet ef dbcontext script --project AutoVia.Infrastructure --startup-project AutoVia.Api -o docs/sql/00_ModeloAtual.sql
python -I tools/compare_schema.py docs/especificacao/apendice_A_tabelas_negocio.sql docs/especificacao/apendice_B_tabelas_integracoes.sql docs/sql/00_ModeloAtual.sql docs/especificacao/desvios_aprovados.json
```

Nas linhas `gerado=`, o número vem de um arquivo: `docs/sql/01_Inicial.sql` ou `docs/sql/00_ModeloAtual.sql`. Nenhuma delas lê o banco. O `00_ModeloAtual.sql` é gerado pelo `dotnet ef dbcontext script` (sem banco) e foi ajustado à mão em 16/11/2026, em 19/11/2026, em 20/11/2026, em 26/11/2026, em 27/11/2026 e em 30/11/2026, como dizem os blocos de desvio abaixo. Em 20/11/2026 as adições das duas migrations do Eduardo foram acrescentadas à mão. Houve um movimento de bloco: `cobranca_extra` saiu de entre `locacao` e `pagamento` e foi para depois de `apuracao_cobranca_extra`, porque a FK `fk_cobranca_apuracao` fica dentro do `CREATE TABLE` (o `compare_schema.py` só lê CONSTRAINT dentro dele) e a apuração depende da vistoria. Nenhum outro bloco foi movido. Por isso a ordem das tabelas no arquivo não é a do EF, que reordena por dependência. O Kaio decide se aceita o movimento de `cobranca_extra`. Esta conferência compara arquivo com arquivo. Em 20/11/2026 o modelo foi gerado de novo pela ferramenta, num arquivo à parte, e o script deu a mesma saída para ele e para o `00_ModeloAtual.sql`. Em 26/11/2026, em 27/11/2026 e em 30/11/2026 o mesmo foi feito, com a mesma saída.

Saída real do primeiro comando (modo literal, 20/11/2026):

```text
Tabelas:  especificacao=16 gerado=16
Colunas:  especificacao=148 gerado=148
CHECK:    especificacao=32 gerado=32
FK:       especificacao=22 gerado=22
UNIQUE:   especificacao=15 gerado=15
Indices:  especificacao=11 gerado=11
Diferencas: 0
```

Resumo real do segundo comando (modo com decisões, 30/11/2026; a lista completa de cada diferença, com o bloco que a cobre, sai no terminal):

```text
Desvios aprovados aplicados a especificacao: 60
Tabelas:  especificacao=16 gerado=26
Colunas:  especificacao=193 gerado=337
CHECK:    especificacao=32 gerado=56
FK:       especificacao=22 gerado=48
UNIQUE:   especificacao=0 gerado=0
Indices:  especificacao=26 gerado=44
Diferencas registradas: 101
Diferencas nao registradas: 0
Registros sem diferenca: 0
Blocos sem registro: 0
```

Os 101 são as 10 tabelas novas, 22 colunas, 25 CHECK, 26 FKs e 18 índices (as três colunas do PIX, de 20/11/2026, as três da avaria, de 26/11/2026, e as cinco das multas, de 30/11/2026, estão entre as 22; os três CHECK da avaria e os cinco da proposta estão entre os 25; a tabela `contrato_locacao`, de 26/11/2026, com 2 FKs e 1 índice, e a `proposta_compra`, que entrou em 27/11/2026, com 2 FKs e 2 índices, estão entre as 10). Antes das multas, em 27/11/2026, eram 96; antes da proposta, em 26/11/2026, eram 86; antes do contrato, eram 82; em 20/11/2026 eram 76: 8 tabelas, 14 colunas, 17 CHECK, 22 FKs e 15 índices. As 8 linhas de "tabela diferente" repetem colunas e não contam em dobro. (Antes das migrations do Eduardo, em 19/11/2026, eram 48: 6 tabelas, 8 colunas, 10 CHECK, 13 FKs e 11 índices.)

## Números 09 e 10 dos scripts

Não existem arquivos 09 e 10 em `docs/sql`. Em 13/11/2026 esses números eram os scripts `SinistroHistorico` e `SeguradoraProvedor` de outro integrante. No merge de 16/11/2026 os dois saíram, e as mesmas migrations foram geradas de novo sobre o modelo de várias locadoras, com os números 13 e 14. Os números 11 e 12 já estavam em uso.

## Armazenamento em pasta (migration 18)

`20261118180936_ArmazenamentoDiscoLocal` (script `docs/sql/18_ArmazenamentoDiscoLocal.sql`) é só de dados: troca o valor de `provedor` da integração ARMAZENAMENTO para `DISCO_LOCAL` (qualquer valor que não seja `DISCO_LOCAL`, e não só `S3_COMPATIVEL`) e insere a chave `provedor` se ela não existir. Não muda o esquema e não tem bloco no JSON.

## Histórico

Os trechos marcados como HISTORICO abaixo são de datas anteriores. Não foram apagados. O critério atual é o de "Regra de equivalência e estado".

## Arquivos

| Arquivo | O que é |
|---|---|
| `especificacao/apendice_A_tabelas_negocio.sql` | Especificação das 14 tabelas de negócio (cópia do Prompt 1, sem alteração) |
| `especificacao/apendice_B_tabelas_integracoes.sql` | Especificação das 2 tabelas da biblioteca de integrações |
| `sql/01_Inicial.sql` | SQL gerado pela migration `Inicial` |
| `sql/02_SeedIntegracoes.sql` | SQL gerado pela migration `SeedIntegracoes` |
| `sql/00_ModeloAtual.sql` | SQL do modelo atual, gerado pelo `dotnet ef dbcontext script` (sem banco) e ajustado à mão em 16/11, 19/11, 20/11, 26/11, 27/11, 30/11 e 01/12/2026 (a coluna `chave_foto` da migration 26 entrou no fim da tabela `categoria`) |
| `sql/21_VincularAvariasVistoriaSaida.sql` | SQL da migration `VincularAvariasVistoriaSaida` (Eduardo), gerado pelo `dotnet ef migrations script` (sem banco) |
| `sql/22_CadastrarRegrasEApurarCobrancasExtras.sql` | SQL da migration `CadastrarRegrasEApurarCobrancasExtras` (Eduardo), gerado pelo `dotnet ef migrations script` (sem banco) |
| `sql/23_AdicionarPixPagamento.sql` | SQL da migration `AdicionarPixPagamento`, gerado pelo `dotnet ef migrations script` (sem banco) |
| `sql/24_ConfigurarExpiracaoPix900.sql` | Script de DADO (nao e migration, sem linha no historico): chave `pix_expiracao_segundos` da integracao PAGAMENTO para 900 |
| `sql/25_AdicionarAnguloPosicaoAvaria.sql` | SQL da migration `AdicionarAnguloPosicaoAvaria`, gerado pelo `dotnet ef migrations script` (sem banco) |
| `sql/26_AdicionarContratoLocacao.sql` | SQL da migration `AdicionarContratoLocacao`, gerado pelo `dotnet ef migrations script` (sem banco) |
| `sql/27_AdicionarPropostaCompra.sql` | SQL da migration `AdicionarPropostaCompra` (Maria), gerado pelo `dotnet ef migrations script` (sem banco) |
| `sql/28_AdicionarIdentidadeMultasLocacao.sql` | SQL da migration `AdicionarIdentidadeMultasLocacao` (Eduardo), gerado pelo `dotnet ef migrations script` (sem banco) |
| `sql/29_AdicionarFotoCategoria.sql` | SQL da migration `AdicionarFotoCategoria` (01/12/2026, 26ª migration); script escrito no molde dos anteriores |
| `sql/30_AdicionarAtivoCliente.sql` | SQL da migration `AdicionarAtivoCliente` (01/12/2026, 27ª migration): coluna `cliente.ativo` |
| `sql/31_AdicionarVersaoSessaoCliente.sql` | SQL da migration `AdicionarVersaoSessaoCliente` (01/12/2026, 28ª migration): coluna `cliente.versao_sessao` |
| `sql/32_AdicionarTipoFuncionario.sql` | SQL da migration `AdicionarTipoFuncionario` (04/12/2026, 29ª migration): coluna `funcionario.tipo`, CHECK `ck_funcionario_tipo` e UPDATE de dados; gerado com `dotnet ef migrations script` (sem banco) |
| `especificacao/desvios_aprovados.json` | Desvios aprovados pelo dono; cada bloco que muda o esquema tem `migration` e `cobre` |
| `../tools/compare_schema.py` | Script que compara a especificação com o SQL gerado |

## Como gerar e conferir de novo

Na pasta `backend/`:

```bash
dotnet tool restore
dotnet ef migrations script 0 Inicial --project AutoVia.Infrastructure --startup-project AutoVia.Api -o docs/sql/01_Inicial.sql
dotnet ef migrations script Inicial SeedIntegracoes --project AutoVia.Infrastructure --startup-project AutoVia.Api -o docs/sql/02_SeedIntegracoes.sql
python -I tools/compare_schema.py docs/especificacao/apendice_A_tabelas_negocio.sql docs/especificacao/apendice_B_tabelas_integracoes.sql docs/sql/01_Inicial.sql
```

O script compara tabela por tabela: nome, tipo, nulidade e DEFAULT de cada coluna; nome e expressão de cada CHECK; nome, coluna, tabela de destino e ação de exclusão de cada FK; nome e colunas de cada UNIQUE e de cada índice.

## Resultado (modo literal, medido em 20/11/2026)

```text
Tabelas:  especificacao=16 gerado=16
Colunas:  especificacao=148 gerado=148
CHECK:    especificacao=32 gerado=32
FK:       especificacao=22 gerado=22
UNIQUE:   especificacao=15 gerado=15
Indices:  especificacao=11 gerado=11
Diferencas: 0
```

Na primeira geração, apareceu uma única diferença: `locacao.valor_caucao` com `DEFAULT 0.0` em vez de `DEFAULT 0`. O mapeamento passou a usar `HasDefaultValueSql("0")` e a migration foi gerada de novo. Ela nunca tinha sido aplicada.

## Desvios aprovados em 04/11/2026 (migration `AuditoriaSoftDelete`)

HISTORICO (até 19/11/2026): o "Diferencas: 0" e os números deste bloco valem para a data de 04/11/2026. O critério atual está em "Regra de equivalência e estado", no começo.

Decisão do Kaio, depois da conferência acima:
- **Todas as entidades herdam `BaseEntities`.** As 16 tabelas passam a ter `created_at` e `updated_at` (`NOT NULL`, `DEFAULT CURRENT_TIMESTAMP`) e `disabled_at` (anulável). A `integration_setting`, que só tinha as duas primeiras, ganhou `disabled_at`.
- **Exclusão lógica.** Toda busca filtra `disabled_at` nulo.
- **Nenhum índice único no banco.** Os 15 UNIQUE da especificação viraram índices comuns (`idx_*`), e a unicidade passou a ser validada no serviço, só entre os registros ativos.
- **Relações Reserva→Locação e Veículo→Venda passam a ser 1:N no modelo.** O EF exige índice único na FK de uma relação 1:1. A regra "uma ativa por vez" fica no serviço.

Os apêndices A e B **não foram alterados**. Os desvios ficam descritos em `especificacao/desvios_aprovados.json`, e o script aplica esses desvios antes de comparar:

```bash
dotnet ef migrations script SeedIntegracoes AuditoriaSoftDelete --project AutoVia.Infrastructure --startup-project AutoVia.Api -o docs/sql/03_AuditoriaSoftDelete.sql
dotnet ef dbcontext script --project AutoVia.Infrastructure --startup-project AutoVia.Api -o docs/sql/00_ModeloAtual.sql
python -I tools/compare_schema.py docs/especificacao/apendice_A_tabelas_negocio.sql docs/especificacao/apendice_B_tabelas_integracoes.sql docs/sql/00_ModeloAtual.sql docs/especificacao/desvios_aprovados.json
```

Resultado (desvio de 13/11/2026, medido nessa data):

```text
Desvios aprovados aplicados a especificacao: 58   (43 colunas de auditoria + 15 unique -> indice)
Tabelas:  especificacao=16 gerado=16
Colunas:  especificacao=191 gerado=191
CHECK:    especificacao=32 gerado=32
FK:       especificacao=22 gerado=22
UNIQUE:   especificacao=0 gerado=0
Indices:  especificacao=26 gerado=26
Diferencas: 0
```

Sem o arquivo de desvios, a comparação literal contra os apêndices mostra exatamente esses 58 pontos (43 colunas a mais, 15 UNIQUE a menos e 15 índices a mais), e nada além disso.

A migration `AuditoriaSoftDelete` foi **gerada na data da geração**. Num banco que já tenha a `Inicial`, ela acrescenta as colunas com DEFAULT (as linhas existentes recebem a data atual) e troca os índices.

## Migrations 04 e 05 e desvio `colunas_acesso` (05/11/2026)

- **Migration `AdicionarSenhaHashAcesso` (04, `sql/04_AdicionarSenhaHashAcesso.sql`):** acrescenta `senha_hash VARCHAR(255) NULL` em `cliente` e `funcionario`, guardando somente o hash. O desvio está no bloco `colunas_acesso` de `desvios_aprovados.json` (decisão D1, aprovada pelo Kaio) e o script o aplica como faz com as colunas de auditoria.
- **Migration `AjustarIntegracoesProvedores` (05, `sql/05_AjustarIntegracoesProvedores.sql`):** migration só de dados, sem mudança de esquema. Acrescenta `provedor`, `access_token` (`DEFINIR_NO_BANCO`) e `pix_expiracao_segundos` em `integration_setting`, por isso ela não aparece na conferência.
- HISTORICO (05/11/2026; ver "Regra de equivalência e estado"): **Resultado atual** (com `colunas_acesso`): `Desvios aprovados aplicados a especificacao: 60`, `Colunas: especificacao=193 gerado=193`, `Diferencas: 0`. Sem esse bloco, o script mostra 2 diferenças (`senha_hash` em `cliente` e `funcionario`).

## Desvio de 12/11/2026: recuperação de senha e login Google (RF-49 e RF-51)

Aprovado pelo Kaio em 12/11/2026 (bloco `recuperacao_senha_e_login_google` em `especificacao/desvios_aprovados.json`):
- Tabela nova `redefinicao_senha`: guarda só o hash SHA-256 do token do link de recuperação, a validade e o titular (cliente OU funcionario, pelo CHECK `ck_redefinicao_titular`). Tem as colunas de auditoria do `BaseEntities`.
- Coluna nova `cliente.google_sub VARCHAR(255) NULL`: vínculo com a conta Google.
- Índices comuns, sem UNIQUE: `idx_redefinicao_token` e `idx_cliente_google_sub`. A unicidade fica no serviço.
- Migrations geradas na data da geração, nesta ordem depois da `AdicionarChavesCaucao` (06):
  - `20261112050622_AdicionarRecuperacaoSenhaEVinculoGoogle` (esquema), script `sql/07_AdicionarRecuperacaoSenhaEVinculoGoogle.sql`;
  - `20261112050640_AdicionarIntegracaoGoogleEChavesEmail` (dados: integration `GOOGLE`, settings `GOOGLE.client_id`, `GOOGLE.provedor` e `EMAIL.provedor`), script `sql/08_AdicionarIntegracaoGoogleEChavesEmail.sql`.

Contagens depois do desvio (conferidas pelo `SchemaModelTests`):

```text
Tabelas:  16 -> 17 (14 de negocio + redefinicao_senha + integration + integration_setting)
Colunas:  +9 (redefinicao_senha: 8; cliente.google_sub: 1)
CHECK:    32 -> 33 (ck_redefinicao_titular)
FK:       +2 (fk_redefinicao_cliente, fk_redefinicao_funcionario)
UNIQUE:   0 (inalterado)
Indices:  +2 (idx_redefinicao_token, idx_cliente_google_sub)
```

## Diferenças de forma, que não mudam o esquema

Estes pontos não aparecem como diferença porque são equivalentes. Vale registrar mesmo assim, para ninguém se surpreender ao abrir o banco:

1. **Tabela `__EFMigrationsHistory`.** O EF Core a cria para registrar quais migrations já rodaram. Ela não faz parte do domínio.
2. **UNIQUE vira índice único.** Na especificação, `cpf ... UNIQUE` cria uma *constraint* UNIQUE. O EF cria um *índice* único com o mesmo nome (`cliente_cpf_key`) e o mesmo efeito: o banco recusa duplicados. A única diferença prática: `ON CONFLICT ON CONSTRAINT <nome>` exige constraint. Com índice, use `ON CONFLICT (coluna)`. HISTORICO (até 04/11/2026): desde 04/11/2026 não há índice único no banco; a unicidade é regra do serviço.
3. **Nomes iguais aos do PostgreSQL.** As chaves primárias foram nomeadas `<tabela>_pkey`, e os UNIQUE escritos na própria linha da coluna, `<tabela>_<coluna>_key`. São exatamente os nomes que o PostgreSQL daria rodando o SQL da especificação. Os nomes declarados na especificação (`fk_*`, `ck_*`, `uq_*`, `idx_*`) foram mantidos.
4. **`SERIAL`.** O mapeamento usa `UseSerialColumns()`. Sem isso, o Npgsql geraria `GENERATED BY DEFAULT AS IDENTITY`. Por isso a migration não tem nenhuma anotação `Npgsql:IdentitySequenceOptions` para limpar.
5. **Ação de exclusão.** O `ON DELETE CASCADE` ficou só onde a especificação pede (`fk_vistoria_locacao`, `fk_avaria_vistoria`, `fk_cobranca_locacao` e `fk_setting_integration`). O restante ficou sem cláusula, ou seja, `NO ACTION`, que é o padrão do PostgreSQL e o mesmo comportamento do SQL da especificação.
6. **Nenhum índice automático de FK.** Por convenção, o EF cria um índice para cada chave estrangeira. Essa convenção foi desligada no `AutoViaDbContext`, então, na migration `Inicial`, existiam só os 11 índices da especificação mais os UNIQUE. Hoje o modelo tem 41 índices e nenhum UNIQUE (ver o quadro acima).

## Pontos da especificação que merecem atenção (não alterados)

O Prompt 1 diz para apontar, e não corrigir por conta própria:

- ~~**`integration_setting` não tem `disabled_at`**~~ Resolvido em 04/11/2026: a coluna entrou na migration `AuditoriaSoftDelete` (ver "Desvios aprovados").
- **`pagamento.forma` não tem CHECK** e continua `string`. Se a equipe quiser restringir a PIX, CARTAO e BOLETO, isso vira uma migration nova.
- **`locacao.id_reserva` é anulável**, o que permite uma locação sem reserva de origem. A regra "a reserva de origem passa para CONCLUIDA" vale só quando existe reserva.
- ~~**Não há colunas para autenticação** (senha ou hash) em `cliente` nem em `funcionario`. A tarefa P2-BE-01 (login e token) vai precisar de uma decisão: tabela nova ou ASP.NET Identity. Nos dois casos, é uma migration nova.~~ Resolvido em 05/11/2026: a coluna `senha_hash` entrou pelo desvio `colunas_acesso` (decisão D1; ver "Migrations 04 e 05 e desvio `colunas_acesso`").

## Desvio de 13/11/2026: multi-locadora (T-BE-03a)

Aprovado pelo Kaio em 13/11/2026 (bloco `empresa_locadora` em `especificacao/desvios_aprovados.json`). Cada locadora se cadastra na plataforma, tem equipe própria e só vê os seus dados.

- Tabela nova `empresa` (18 colunas, incluindo as de auditoria do `BaseEntities`), com o CHECK `ck_empresa_cnpj` (CNPJ com exatamente 14 dígitos) e os índices comuns `idx_empresa_cnpj` e `idx_empresa_email`. Nenhum é único: unicidade de CNPJ e e-mail é validada no serviço.
- Colunas novas `funcionario.id_empresa` e `veiculo.id_empresa`, `INT NOT NULL`, sem DEFAULT, com `fk_funcionario_empresa` e `fk_veiculo_empresa` (NO ACTION) e os índices comuns `idx_funcionario_empresa` e `idx_veiculo_empresa`.
- `ck_funcionario_cargo` passa a aceitar `ADMINISTRADOR` (seis valores). ADMINISTRADOR é o último membro do enum `CargoFuncionario`.
- Migration `AdicionarEmpresaLocadora` (`20261114021446_AdicionarEmpresaLocadora`), script `sql/11_AdicionarEmpresaLocadora.sql` (sobre os números 09 e 10, ver "Números 09 e 10 dos scripts"). Ordem do `Up`: cria `empresa`; troca o CHECK de cargo; cria as colunas nulas; cria a empresa inicial; aponta todo funcionário e veículo existentes (inclusive desativados) para ela; promove o administrador inicial a ADMINISTRADOR somente quando há exatamente 1 candidato (ADMINISTRATIVO, ativo, sem e-mail, não desativado) — tabela vazia não faz nada, e 0 ou mais de 1 candidato dispara `RAISE EXCEPTION` com a contagem e o SELECT de conferência, abortando a migration sem promover ninguém (A1, revisão de segurança); torna `id_empresa` NOT NULL; cria as FKs e os índices. O `Down` volta ADMINISTRADOR para ADMINISTRATIVO antes de restaurar o CHECK antigo.
- **Dados da empresa inicial são PROVISÓRIOS** (razão social "AutoVia (empresa inicial)", CNPJ `00000000000000`, demais campos "a definir"/valores válidos). Estão em constantes no topo da migration e devem ser trocados pelos reais antes de aplicar.
- **`docs/sql/00_ModeloAtual.sql` foi regenerado.** A versão anterior estava defasada: não tinha `redefinicao_senha`, `cliente.google_sub` nem os índices `idx_redefinicao_token` e `idx_cliente_google_sub` (desvio de 12/11). A nova versão traz tudo isso mais a empresa.
- Resultado do `compare_schema.py` depois do desvio de 13/11: `Tabelas: especificacao=16 gerado=18`, `CHECK: 32 -> 34`, `FK: 22 -> 26`, `Indices: 26 -> 32`, `Diferencas: 21`. As 21 diferenças são só os itens dos desvios de 12/11 (`redefinicao_senha`, `cliente.google_sub` e seus índices e FKs) e de 13/11 (`empresa`, `id_empresa`, FKs, índices e CHECK de cargo). HISTORICO (até 19/11/2026; hoje o script lê os blocos novos, ver "Regra de equivalência e estado"): o script ainda não lia as entradas `tabelas_novas` e `colunas_novas` dos blocos de desvio, por isso listava esses itens como sobra. Ajustar o script era um passo à parte (feito em 19/11/2026).

## Desvio de 14/11/2026: aprovação do cadastro por locadora (T-BE-05)

Aprovado pelo Kaio em 14/11/2026 (bloco `cliente_locadora` em `especificacao/desvios_aprovados.json`):
- Tabela nova `cliente_locadora`: um vínculo por par cliente x locadora, com `status` (PENDENTE, APROVADO ou RECUSADO; enum gravado como texto, CHECK `ck_cliente_locadora_status`), `justificativa_recusa` (motivo interno da recusa), `id_funcionario_verificador`, `data_solicitacao` e `data_verificacao`. Colunas de auditoria do `BaseEntities`.
- FKs `fk_cliente_locadora_cliente`, `fk_cliente_locadora_empresa` e `fk_cliente_locadora_funcionario`, todas NO ACTION.
- Índices comuns, sem UNIQUE: `idx_cliente_locadora_empresa_cliente` e `idx_cliente_locadora_cliente`. A unicidade do vínculo ativo de menor id fica no serviço (T-BE-06).
- `cliente.status_cadastro` fica congelada: o cadastro continua gravando PENDENTE, nenhum código novo a lê ou atualiza, e não há migração destrutiva.
- Migration `20261114202316_AdicionarClienteLocadora`: gerada na data da geração. Depois da `AdicionarEmpresaLocadora` (11). Preenche um vínculo por par (cliente ativo com status APROVADO ou RECUSADO, locadora) com reserva, locação ou venda ativa em veículo dela, com o mesmo status global do cliente. Cliente PENDENTE não ganha vínculo (RF-83, decisão do QA de 14/11); verificador e justificativa ficam nulos. Script `sql/12_AdicionarClienteLocadora.sql`.

Contagens que o `SchemaModelTests` passa a conferir: tabelas 18 -> 19, CHECK 34 -> 35, +3 FKs, +2 índices comuns, +11 colunas (8 de negócio e 3 de auditoria), UNIQUE 0 (inalterado).

## Desvio de 16/11/2026: sinistro_acompanhamento (P9-INT-01, RF-43)

Aprovado pelo Kaio em 16/11/2026. O registro original foi escrito pela Maria em 13/11/2026, na branch dela, e a redação abaixo segue esse registro. O desvio entra no merge S1 de 16/11/2026.

- Coluna nova `sinistro.protocolo_seguradora VARCHAR(40) NULL`: protocolo devolvido pela seguradora na abertura do sinistro.
- Tabela nova `sinistro_historico` (11 colunas: 8 de negócio e 3 de auditoria do `BaseEntities`): linha do tempo do sinistro, com status anterior e novo, origem (FUNCIONARIO ou SEGURADORA), funcionário (obrigatório quando a origem é FUNCIONARIO), observação e data da alteração.
- CHECK: `ck_sinistro_historico_status_anterior` (anulável), `ck_sinistro_historico_status_novo`, `ck_sinistro_historico_origem` e `ck_sinistro_historico_funcionario`.
- FKs NO ACTION: `fk_sinistro_historico_sinistro` e `fk_sinistro_historico_funcionario`.
- Índice comum `idx_sinistro_historico_sinistro (id_sinistro, data_alteracao)`. Nenhum índice único.
- Migration `20261116204240_SinistroHistorico`: gerada na data da geração. Só muda o esquema. Script `sql/13_SinistroHistorico.sql`.
- Migrations de dados que vêm depois, sem DDL e sem mudança de esquema:
  - `20261116204317_SeguradoraProvedor` (script `sql/14_SeguradoraProvedor.sql`): `SEGURADORA.provedor = FAKE`;
  - `20261116204428_MultasProvedor` (script `sql/15_MultasProvedor.sql`): `MULTAS.provedor = FAKE` e `ARMAZENAMENTO.provedor = S3_COMPATIVEL`.
  - Ambas inserem com `WHERE NOT EXISTS` (idempotentes). O `Down` faz exclusão lógica (`disabled_at`), nunca DELETE. Ressalva: a chave desativada continua sendo lida pelo repositório de integrações, que não filtra `disabled_at` (pendência conhecida, item L13 da síntese do Eduardo).
- Os números 09 e 10 ficaram sem uso (ver "Números 09 e 10 dos scripts"). A numeração segue 13, 14 e 15.

Contagens depois do desvio (`sql/00_ModeloAtual.sql` regenerado em 16/11/2026):

```text
Tabelas:  19 -> 20 (+ sinistro_historico)
Colunas:  +12 (sinistro.protocolo_seguradora: 1; sinistro_historico: 11)
CHECK:    35 -> 39 (+4, todos em sinistro_historico)
FK:       29 -> 31 (+2)
UNIQUE:   0 (inalterado)
Indices:  34 -> 35 (+1: idx_sinistro_historico_sinistro)
```

Notas sobre a conferência:
- HISTORICO (até 19/11/2026; ver "Regra de equivalência e estado"): `tools/compare_schema.py` não lia as entradas `tabelas_novas` nem `colunas_novas` dos blocos de desvio. Por isso "Diferencas: 0" não era critério para este desvio. A conferência é feita pelas contagens acima e pelo diff do `00_ModeloAtual.sql`.
- O diff do `00_ModeloAtual.sql` traz só as adições de sinistro. O EF também reordena as tabelas do arquivo por dependência: nesta regeneração, o bloco `cliente_locadora` mudou de posição, sem mudança de conteúdo.
- O bloco do desvio (`sinistro_acompanhamento`) está em `especificacao/desvios_aprovados.json` desde o merge da branch da Maria: aprovado por Kaio em 16/11/2026, com o registro original de 13/11/2026.

## Desvio de 16/11/2026: fotos do veículo (RF-94 a RF-101 e RF-105)

Aprovado pelo Kaio em 16/11/2026 (bloco `veiculo_foto` em `especificacao/desvios_aprovados.json`). O sistema passa a guardar as fotos do veículo, até 15 ativas por veículo. O arquivo fica no armazenamento externo; o banco guarda só a chave do objeto, a ordem, quem enviou e quem removeu.
- Tabela nova `veiculo_foto` (10 colunas: 7 de negócio e 3 de auditoria do `BaseEntities`): `id_veiculo_foto` (SERIAL, PK `veiculo_foto_pkey`), `id_veiculo`, `ordem`, `chave_objeto` VARCHAR(200), `chave_miniatura` VARCHAR(200) anulável (reservada, nula nesta entrega), `id_funcionario_envio` (obrigatório) e `id_funcionario_remocao` (anulável).
- CHECK `ck_veiculo_foto_ordem` (`ordem >= 1`).
- FKs NO ACTION: `fk_veiculo_foto_veiculo`, `fk_veiculo_foto_funcionario_envio` e `fk_veiculo_foto_funcionario_remocao`.
- Índice comum `idx_veiculo_foto_veiculo (id_veiculo, ordem)`. Nenhum índice único: o teto de 15 fotos ativas fica no serviço.
- Migration `20261116233935_AdicionarVeiculoFoto`: gerada na data da geração. Só cria a tabela, o CHECK, as FKs e o índice, e a tabela nasce vazia. Script `sql/16_AdicionarVeiculoFoto.sql`.

Contagens depois do desvio (`sql/00_ModeloAtual.sql` regenerado em 16/11/2026):

```text
Tabelas:  20 -> 21 (+ veiculo_foto)
Colunas:  +10 (veiculo_foto: 7 de negócio e 3 de auditoria)
CHECK:    39 -> 40 (+1, ck_veiculo_foto_ordem)
FK:       31 -> 34 (+3)
UNIQUE:   0 (inalterado)
Indices:  35 -> 36 (+1: idx_veiculo_foto_veiculo)
```

HISTORICO (até 19/11/2026; ver "Regra de equivalência e estado"): como o `compare_schema.py` não lia as entradas `tabelas_novas`, a conferência era feita pelas contagens acima e pelo diff do `00_ModeloAtual.sql`, que traz só a tabela e o índice novos.


## Desvio de 16/11/2026: fornecedor e nota fiscal de compra do veículo (BE-05)

Aprovado pelo Kaio em 16/11/2026 (bloco `veiculo_fornecedor_nota_fiscal_compra` em `especificacao/desvios_aprovados.json`). O cadastro do veículo passa a guardar o fornecedor e o número da nota fiscal de compra (dados internos da locadora, nunca em retorno público nem de reserva), e o modelo passa a aceitar 60 caracteres.
- Coluna nova `veiculo.fornecedor` VARCHAR(100) anulável, sem índice.
- Coluna nova `veiculo.numero_nota_fiscal_compra` VARCHAR(20) anulável, sem índice. O nome diferencia da `venda.numero_nota_fiscal`, que já existe.
- Alargamento de `veiculo.modelo` de VARCHAR(40) para VARCHAR(60). Os dados existentes continuam válidos.
- Migration `20261117025802_AdicionarFornecedorNotaFiscalCompraVeiculo`: gerada na data da geração. Script `sql/17_AdicionarFornecedorNotaFiscalCompraVeiculo.sql`.

Contagens depois do desvio (`sql/00_ModeloAtual.sql` ajustado à mão em 16/11/2026, conferido contra o modelo do EF):

```text
Tabelas:  21 (inalterado)
Colunas:  +2 (veiculo.fornecedor e veiculo.numero_nota_fiscal_compra); veiculo.modelo VARCHAR(40) -> VARCHAR(60)
CHECK:    40 (inalterado)
FK:       34 (inalterado)
UNIQUE:   0 (inalterado)
Indices:  36 (inalterado)
```

HISTORICO (até 19/11/2026; ver "Regra de equivalência e estado"): como o `compare_schema.py` não lia as entradas `colunas_novas` nem `alteracao_de_tamanho` dos blocos de desvio, ele listava as duas colunas e o tamanho do modelo como diferença. A conferência é feita pelo diff do `00_ModeloAtual.sql` e por `dotnet ef migrations has-pending-model-changes`, que responde "No changes have been made to the model since the last migration".

## Desvio de 19/11/2026: documentos do cliente (RF-08, P2-BE-03)

Aprovado pelo Kaio em 19/11/2026 (bloco `cliente_documento` em `especificacao/desvios_aprovados.json`). O cliente envia a CNH e o comprovante de residência; o arquivo fica no armazenamento externo e o banco guarda só a chave do objeto, o nome limpo para a tela, o tipo do conteúdo e o tamanho.
- Tabela nova `cliente_documento` (10 colunas: 7 de negócio e 3 de auditoria do `BaseEntities`): `id_cliente_documento` (SERIAL, PK `cliente_documento_pkey`), `id_cliente`, `tipo` VARCHAR(30) com CHECK, `chave_objeto` VARCHAR(200), `nome_arquivo` VARCHAR(120), `tipo_conteudo` VARCHAR(50) e `tamanho_bytes`.
- CHECK `ck_cliente_documento_tipo` (`tipo IN ('CNH', 'COMPROVANTE_RESIDENCIA')`).
- FK NO ACTION: `fk_cliente_documento_cliente`.
- Índice comum `idx_cliente_documento_cliente_tipo (id_cliente, tipo)`. Nenhum índice único: um documento ativo por cliente e tipo fica no serviço.
- Migration `20261119142116_AdicionarClienteDocumento`: só gerada na data da geração. Script `sql/19_AdicionarClienteDocumento.sql`, conferido linha a linha contra a migration gerada em 19/11/2026 (tabela, colunas, CHECK, chave estrangeira e índice iguais).

Contagens depois do desvio (`sql/00_ModeloAtual.sql` ajustado à mão em 19/11/2026):

```text
Tabelas:  21 -> 22 (+ cliente_documento)
Colunas:  +10 (cliente_documento: 7 de negócio e 3 de auditoria)
CHECK:    40 -> 41 (+1, ck_cliente_documento_tipo)
FK:       34 -> 35 (+1, fk_cliente_documento_cliente)
UNIQUE:   0 (inalterado)
Indices:  36 -> 37 (+1: idx_cliente_documento_cliente_tipo)
```

HISTORICO (até 19/11/2026; ver "Regra de equivalência e estado"): como o `compare_schema.py` não lia as entradas `tabelas_novas`, a conferência era feita pelas contagens acima, pelo diff do `00_ModeloAtual.sql` e por `dotnet ef migrations has-pending-model-changes` depois de gerada a migration.

## Desvio de 19/11/2026: id da transação no pagamento (P7-INT-01, RF-20)

Aprovado pelo Kaio em 19/11/2026 (bloco `pagamento_id_transacao` em `especificacao/desvios_aprovados.json`). Sem o id da transação no provedor, a caucao não pode ser capturada nem cancelada depois. A coluna guarda esse identificador; nesta entrega nada a grava.
- Coluna nova `pagamento.id_transacao` VARCHAR(40) NULL, sem CHECK e sem índice.
- Migration `20261119162522_AdicionarIdTransacaoPagamento`: só gerada na data da geração. Script `sql/20_AdicionarIdTransacaoPagamento.sql`, conferido contra a migration gerada em 19/11/2026 (uma coluna nova, `id_transacao`, texto de 40, anulável; sem índice e sem CHECK).

Contagens depois do desvio (`sql/00_ModeloAtual.sql` ajustado à mão em 19/11/2026):

```text
Tabelas:  inalterado
Colunas:  +1 (pagamento.id_transacao)
CHECK:    inalterado
FK:       inalterado
UNIQUE:   0 (inalterado)
Indices:  inalterado
```

## Desvio de 20/11/2026: PIX no pagamento (P7-BE-02, RF-32)

Aprovado pelo Kaio em 20/11/2026 (decisão P1 do plano da semana 4, frase dele: "Aprovo P1 a P14"; bloco `pagamento_pix_qr_copia_validade` em `especificacao/desvios_aprovados.json`). O QR Code, o copia e cola e a validade do PIX ficam salvos com a cobrança, para a tela 30 reabrir o mesmo PIX sem chamar o provedor.
- Colunas novas em `pagamento`, todas anuláveis, sem valor padrão, sem índice e sem CHECK: `qr_code_base64` TEXT (PNG em base64, sem prefixo `data:`), `pix_copia_e_cola` VARCHAR(512) e `pix_expira_em` TIMESTAMP sem fuso (hora local do servidor).
- Migration `20261121000527_AdicionarPixPagamento`: só gerada na data da geração. O `Up` só acrescenta as três colunas e o `Down` só as remove. Script `sql/23_AdicionarPixPagamento.sql`, gerado com `dotnet ef migrations script` entre `20261119162522_AdicionarIdTransacaoPagamento` e a nova.
- Dado, não esquema: `sql/24_ConfigurarExpiracaoPix900.sql` troca a chave `pix_expiracao_segundos` da integração PAGAMENTO para 900 (decisão P14). Não é migration e não grava linha em `__EFMigrationsHistory`. Quem roda é o Kaio.

Contagens depois do desvio (`sql/00_ModeloAtual.sql` ajustado à mão em 20/11/2026, com as três colunas na tabela `pagamento` logo depois de `id_transacao`, na mesma ordem da saída de `dotnet ef dbcontext script`):

```text
Tabelas:  inalterado
Colunas:  +3 (pagamento.qr_code_base64, pagamento.pix_copia_e_cola, pagamento.pix_expira_em); 301 -> 304
CHECK:    inalterado
FK:       inalterado
UNIQUE:   0 (inalterado)
Indices:  inalterado
```

Medido em 20/11/2026: antes do bloco novo, o script acusava 3 diferenças não registradas (as três colunas). Depois do bloco, no modo com decisões: `Diferencas registradas: 76`, `Diferencas nao registradas: 0`, `Registros sem diferenca: 0`, `Blocos sem registro: 0`, código 0. O modo literal contra `01_Inicial.sql` continua com `Diferencas: 0`.

## Desvio de 26/11/2026: ângulo e posição da avaria (P4-BE-03, tela 19)

Aprovado pelo Kaio em 26/11/2026 (decisão D9 do plano, frase dele: "Aprovo D1 a D14"; regra de tudo-ou-nada na N8, frase dele: "Aprovo N1 a N14"; bloco `avaria_angulo_posicao` em `especificacao/desvios_aprovados.json`). A tela 19 marca cada avaria num dos quatro lados do carro e no ponto do desenho.
- Colunas novas em `avaria`, todas anuláveis, sem valor padrão e sem índice: `angulo` VARCHAR(20) (FRENTE, TRASEIRA, LATERAL_ESQUERDA ou LATERAL_DIREITA), `pos_x` e `pos_y` NUMERIC(5,2) (percentual de 0 a 100). Avarias antigas e as novas da vistoria de saída ficam sem os três valores; a avaria copiada da entrada para a saída leva os três.
- CHECKs novos: `ck_avaria_angulo`, `ck_avaria_pos_x` e `ck_avaria_pos_y` (nulo, ou dentro da lista e da faixa).
- Migration `20261126222013_AdicionarAnguloPosicaoAvaria`: só gerada na data da geração; quem aplica é o Kaio. O `Up` só acrescenta as três colunas e os três CHECKs e o `Down` só os remove. Script `sql/25_AdicionarAnguloPosicaoAvaria.sql`, gerado com `dotnet ef migrations script` entre `20261121000527_AdicionarPixPagamento` e a nova. `dotnet ef migrations has-pending-model-changes` respondeu "No changes have been made to the model since the last migration".

Contagens depois do desvio (`sql/00_ModeloAtual.sql` ajustado à mão em 26/11/2026, com as três colunas logo depois de `valor_estimado` e os CHECKs em ordem alfabética, como na saída de `dotnet ef dbcontext script`):

```text
Tabelas:  inalterado
Colunas:  +3 (avaria.angulo, avaria.pos_x, avaria.pos_y); 304 -> 307
CHECK:    +3 (ck_avaria_angulo, ck_avaria_pos_x, ck_avaria_pos_y); 48 -> 51
FK:       inalterado
UNIQUE:   0 (inalterado)
Indices:  inalterado
```

Medido em 26/11/2026: no modo com decisões, `Diferencas registradas: 82`, `Diferencas nao registradas: 0`, `Registros sem diferenca: 0`, `Blocos sem registro: 0`, código 0. O modelo gerado de novo pela ferramenta, num arquivo à parte, deu a mesma saída. Prova contrária numa cópia do JSON sem o item `check:ck_avaria_pos_y`: 1 diferença não registrada e código 1. O modo literal contra `01_Inicial.sql` continua com `Diferencas: 0`.

## Desvio de 26/11/2026: contrato digital da locação (P4-BE-05, RF-21, tela 08)

Aprovado pelo Kaio em 26/11/2026 (decisões D6 e D10 do plano, frase dele: "Aprovo D1 a D14"; N9 e N12, frase dele: "Aprovo N1 a N14"; bloco `contrato_locacao` em `especificacao/desvios_aprovados.json`). O RF-21 pede que o contrato assinado fique recuperável; a especificação não tem tabela para ele.
- Tabela nova `contrato_locacao`: `id_contrato_locacao` SERIAL PK; `id_locacao` e `id_funcionario` INT NOT NULL (FKs `fk_contrato_locacao_locacao` e `fk_contrato_locacao_funcionario`, NO ACTION); `documento_json` TEXT (cópia do documento assinado); `hash_sha256` VARCHAR(64); `nome_assinante` VARCHAR(100); `aceite_condicoes_gerais` e `aceite_politica_combustivel` BOOLEAN; `assinatura_png_base64` TEXT; `assinado_em` TIMESTAMP sem fuso; e as colunas de auditoria. Índice comum `idx_contrato_locacao_locacao` em `id_locacao`. Sem CHECK, sem índice único e sem coluna de IP.
- Um contrato ativo por locação é regra do serviço: a assinatura roda sob a trava da locação (FOR UPDATE) e recusa com 409 o que já foi assinado. Sem índice único, pela decisão de 04/11/2026.
- Migration `20261126225459_AdicionarContratoLocacao`: só gerada na data da geração; quem aplica é o Kaio. O `Up` só cria a tabela e o índice e o `Down` só apaga a tabela. Script `sql/26_AdicionarContratoLocacao.sql`, gerado com `dotnet ef migrations script` entre `20261126222013_AdicionarAnguloPosicaoAvaria` e a nova. `dotnet ef migrations has-pending-model-changes` respondeu "No changes have been made to the model since the last migration".

Contagens depois do desvio (`sql/00_ModeloAtual.sql` ajustado à mão em 26/11/2026, com a tabela logo depois de `locacao` e o índice entre `idx_configuracao_extra_empresa_categoria` e `idx_empresa_cnpj`, como na saída de `dotnet ef dbcontext script`):

```text
Tabelas:  +1 (contrato_locacao); 24 -> 25
Colunas:  +13; 307 -> 320
CHECK:    inalterado
FK:       +2 (fk_contrato_locacao_locacao, fk_contrato_locacao_funcionario); 44 -> 46
UNIQUE:   0 (inalterado)
Indices:  +1 (idx_contrato_locacao_locacao); 41 -> 42
```

Medido em 26/11/2026: no modo com decisões, `Diferencas registradas: 86`, `Diferencas nao registradas: 0`, `Registros sem diferenca: 0`, `Blocos sem registro: 0`, código 0. O modelo gerado de novo pela ferramenta, num arquivo à parte, deu a mesma saída. Prova contrária numa cópia do JSON sem o item `indice:idx_contrato_locacao_locacao`: 1 diferença não registrada e código 1. O modo literal contra `01_Inicial.sql` continua com `Diferencas: 0`.

## Desvio de 21/11/2026: proposta de compra de seminovo (P6-BE-02, RF-27)

Aprovado pelo Kaio em 21/11/2026 (plano da P6-BE-02 da Maria Eduarda, opção A: tabela nova; confirmado por ele em 24/11/2026: "Sim, aprovei"; bloco `proposta_compra` em `especificacao/desvios_aprovados.json`, escrito por ela). O RF-27 pede registrar a proposta de compra com a simulação de entrada e parcelas; a especificação só tem a tabela `venda`, da venda efetivada. A tabela entrou no projeto em 27/11/2026, pela junção da `branch_s2_maria`.
- Tabela nova `proposta_compra`: `id_proposta_compra` SERIAL PK; `id_veiculo` e `id_cliente` INT NOT NULL (FKs `fk_proposta_compra_veiculo` e `fk_proposta_compra_cliente`, NO ACTION); `valor_venda`, `valor_entrada`, `valor_parcela` e `valor_ultima_parcela` NUMERIC(12,2); `numero_parcelas` INT; `status` VARCHAR(20) com padrão `ENVIADA`; e as colunas de auditoria. Índices comuns `idx_proposta_compra_veiculo` e `idx_proposta_compra_cliente`. Sem índice único: o cliente pode mandar mais de uma proposta.
- CHECKs novos: `ck_proposta_compra_valor`, `ck_proposta_compra_entrada`, `ck_proposta_compra_parcelas` (de 1 a 60), `ck_proposta_compra_parcela` e `ck_proposta_compra_status` (ENVIADA, ACEITA, RECUSADA ou CANCELADA).
- Migration `20261121151200_AdicionarPropostaCompra`: gerada pela Maria em 21/11/2026 e só gerada; quem aplica é o Kaio. O `Up` só cria a tabela, os CHECKs e os índices e o `Down` só apaga a tabela. Script `sql/27_AdicionarPropostaCompra.sql`, gerado em 27/11/2026 com `dotnet ef migrations script` entre `20261121000527_AdicionarPixPagamento` e a nova. Depois da junção, `dotnet ef migrations has-pending-model-changes` respondeu "No changes have been made to the model since the last migration".

Contagens depois do desvio (`sql/00_ModeloAtual.sql` ajustado à mão em 27/11/2026, com a tabela entre `manutencao` e `reserva` e os dois índices entre `idx_pagamento_status` e `idx_redefinicao_token`, como na saída de `dotnet ef dbcontext script`):

```text
Tabelas:  +1 (proposta_compra); 25 -> 26
Colunas:  +12; 320 -> 332
CHECK:    +5 (ck_proposta_compra_valor, ck_proposta_compra_entrada, ck_proposta_compra_parcelas, ck_proposta_compra_parcela, ck_proposta_compra_status); 51 -> 56
FK:       +2 (fk_proposta_compra_veiculo, fk_proposta_compra_cliente); 46 -> 48
UNIQUE:   0 (inalterado)
Indices:  +2 (idx_proposta_compra_veiculo, idx_proposta_compra_cliente); 42 -> 44
```

Medido em 27/11/2026: no modo com decisões, `Diferencas registradas: 96`, `Diferencas nao registradas: 0`, `Registros sem diferenca: 0`, `Blocos sem registro: 0`, código 0. O modelo gerado de novo pela ferramenta, num arquivo à parte, deu a mesma saída. Prova contrária numa cópia do JSON sem o item `check:ck_proposta_compra_status`: 1 diferença não registrada e código 1. O modo literal contra `01_Inicial.sql` continua com `Diferencas: 0`.

## Desvio de 30/11/2026: multas da locação (P5-BE-03, RF-24)

Aprovado pelo Kaio em 30/11/2026 (frase dele: "Aprovo as 11"; decisão 2 da conferência da semana 3 do Eduardo, "Esquema novo, 5 colunas em `cobranca_extra`"; bloco `multas_locacao_identidade` em `especificacao/desvios_aprovados.json`). A consulta de multas da locação precisa saber quais infrações já foram lançadas, para não lançar a mesma duas vezes. A especificação não tem essas colunas.
- Colunas novas em `cobranca_extra`, todas anuláveis, sem valor padrão, sem índice e sem CHECK: `identificador_provedor` VARCHAR(100), `provedor_multa` VARCHAR(50), `ambiente_multa` VARCHAR(20), `data_hora_infracao` TIMESTAMP sem fuso e `codigo_infracao` VARCHAR(50).
- Migration `20261129192255_AdicionarIdentidadeMultasLocacao`: só gerada na data da geração; quem aplica é o Kaio. O `Up` só acrescenta as cinco colunas e o `Down` só as remove. Script `sql/28_AdicionarIdentidadeMultasLocacao.sql`, gerado sem banco com `dotnet ef migrations script 20261126225459_AdicionarContratoLocacao 20261129192255_AdicionarIdentidadeMultasLocacao`.
- A identidade de uma multa é o provedor, o ambiente e o identificador que o provedor devolveu. Infração já lançada não entra de novo. A mesma identidade com valor, descrição, código ou data e hora diferentes recusa com 409. Multa da locação sem identificador, provedor, ambiente ou data e hora também recusa a consulta com 409. Por isso, se houver multa antiga sem essa identidade na locação, a consulta recusa com 409.
- As cobranças que já existiam ficam com as cinco colunas nulas. Nenhuma linha muda.

Contagens depois do desvio (`sql/00_ModeloAtual.sql` ajustado à mão em 30/11/2026, com as cinco colunas logo depois de `id_apuracao`, na ordem da saída de `dotnet ef dbcontext script`):

```text
Tabelas:  inalterado
Colunas:  +5 (cobranca_extra); 332 -> 337
CHECK:    inalterado
FK:       inalterado
UNIQUE:   0 (inalterado)
Indices:  inalterado
```

Antes deste bloco existir, o modelo com as cinco colunas dava 5 diferenças não registradas e código 1 (medido em 30/11/2026).

Medido em 30/11/2026, com `python -I tools/compare_schema.py` no modo com decisões: `Diferencas registradas: 101`, `Diferencas nao registradas: 0`, `Registros sem diferenca: 0`, `Blocos sem registro: 0`, código 0. As 101 são as 10 tabelas novas, 22 colunas (eram 17), 25 CHECK, 26 FKs e 18 índices. Em 27/11/2026 eram 96. O modelo gerado de novo pela ferramenta, num arquivo à parte, deu a mesma saída. Prova contrária numa cópia do JSON sem o item `coluna:cobranca_extra.codigo_infracao`: 1 diferença não registrada e código 1. O modo literal contra `01_Inicial.sql` continua com `Diferencas: 0`.

## Desvio de 01/12/2026: foto da categoria (área do administrador geral, fatia 1, parte 2)

Bloco `categoria_foto` em `especificacao/desvios_aprovados.json`, aprovado pelo dono do projeto no plano da área do administrador geral (P6 a P9). Uma foto por categoria, guardada como a chave do objeto no armazenamento.
- Coluna nova: `categoria.chave_foto` VARCHAR(200) NULL. Nenhuma tabela, CHECK, FK ou índice muda.
- Migration `20261201165948_AdicionarFotoCategoria`: o `Up` só acrescenta a coluna e o `Down` só a remove. Script `sql/29_AdicionarFotoCategoria.sql`. O código desta versão lê e grava a coluna: em cada banco, a migration tem de ser aplicada antes de publicar o código. Quem aplica é o dono do projeto.
- Contagens depois do desvio: Tabelas 26 (inalterado); Colunas 337 -> 338; CHECK, FK, UNIQUE e índices inalterados.
- Medido em 01/12/2026, com `compare_schema.py` no modo com decisões: `Diferencas registradas: 102`, `Diferencas nao registradas: 0`, código 0.
- Migration `20261201213646_AdicionarAtivoCliente` (01/12/2026, 27ª migration): o `Up` só acrescenta `cliente.ativo BOOLEAN NOT NULL DEFAULT TRUE` e o `Down` só a remove. Script `sql/30_AdicionarAtivoCliente.sql`. O código desta versão lê e grava a coluna (login, Google, sessão, recuperação e bloqueio na plataforma): aplicar antes de publicar o código. Quem aplica é o dono do projeto.
- Contagens depois do desvio `cliente_ativo` (desvios_aprovados.json): Tabelas 26 (inalterado); Colunas 338 -> 339; CHECK, FK, UNIQUE e índices inalterados; medido em 01/12/2026 com `python -I tools/compare_schema.py` no modo com decisões: `Diferencas registradas: 103`, `Diferencas nao registradas: 0`, `Registros sem diferenca: 0`, `Blocos sem registro: 0`.
- Desvio de 01/12/2026, segunda coluna do bloqueio de cliente na plataforma: `cliente.versao_sessao` (bloco `cliente_versao_sessao` em `desvios_aprovados.json`). Migration `20261202021859_AdicionarVersaoSessaoCliente`: o `Up` só acrescenta `cliente.versao_sessao INTEGER NOT NULL DEFAULT 0` e o `Down` só a remove. Script `sql/31_AdicionarVersaoSessaoCliente.sql`. O código desta versão lê e grava a coluna (sessão e bloqueio): aplicar antes de publicar o código, junto com `AdicionarAtivoCliente`. Quem aplica é o dono do projeto.
- Contagens depois do desvio `cliente_versao_sessao`: Tabelas 26 (inalterado); Colunas 339 -> 340; CHECK, FK, UNIQUE e índices inalterados. Medido em 01/12/2026 com `python -I tools/compare_schema.py` no modo com decisões: `Diferencas registradas: 104`, `Diferencas nao registradas: 0`, `Registros sem diferenca: 0`, `Blocos sem registro: 0`.
- O teste de banco vazio (`BancoVazioTests`) passou depois do desvio `funcionario_tipo`. Em 04/12/2026, às 16:11, a suíte `AutoVia.Tests.Postgres` inteira rodou num PostgreSQL 18.7 descartável, com 257 de 257 aprovados e 0 ignorados. `MigrationsAplicamNumBancoVazio_HistoricoComVinteENove` aplicou as 29 migrations num banco vazio. `EsquemaTemOsNumerosDaConferencia` achou 26 tabelas, 341 colunas, 57 CHECK, 48 chaves estrangeiras, 44 índices e nenhum UNIQUE.

## Desvio de 04/12/2026: tipo do funcionário (equipe de suporte da plataforma)

Bloco `funcionario_tipo` em `especificacao/desvios_aprovados.json`, aprovado pelo dono do projeto no plano da coluna Locadora (decisão D1: atributo AUTOVIA no funcionário). Marca a equipe de suporte da plataforma: funcionário de empresa operadora com tipo AUTOVIA.
- Coluna nova: `funcionario.tipo` VARCHAR(20) NOT NULL DEFAULT 'LOCADORA', com o CHECK `ck_funcionario_tipo` (`tipo IN ('LOCADORA', 'AUTOVIA')`). O enum C# `TipoFuncionario` é gravado como texto. Nenhuma tabela, FK ou índice muda.
- Migration `20261204045754_AdicionarTipoFuncionario` (04/12/2026, 29ª migration): o `Up` acrescenta a coluna, acrescenta o CHECK e roda um UPDATE de dados. Esse UPDATE marca AUTOVIA só o funcionário que cumpre três condições: cargo ADMINISTRADOR; `ativo = TRUE` e `disabled_at` nulo; empresa operadora (`operadora = TRUE`) com `disabled_at` nulo. O `Down` remove o CHECK e a coluna. Script `sql/32_AdicionarTipoFuncionario.sql`. O código desta versão lê e grava a coluna (login, sessão e contexto): aplicar a migration em cada banco antes de publicar o código. Quem aplica é o dono do projeto.
- Contagens depois do desvio `funcionario_tipo`: Tabelas 26 (inalterado); Colunas 340 -> 341; CHECK 56 -> 57; FK, UNIQUE e índices inalterados. Medido em 04/12/2026, às 17:03, com `python -I tools/compare_schema.py` no modo com decisões sobre `sql/00_ModeloAtual.sql`: `Desvios aprovados aplicados a especificacao: 60`, `Tabelas: especificacao=16 gerado=26`, `Colunas: especificacao=193 gerado=341`, `CHECK: especificacao=32 gerado=57`, `FK: especificacao=22 gerado=48`, `UNIQUE: especificacao=0 gerado=0`, `Indices: especificacao=26 gerado=44`, `Diferencas registradas: 106`, `Diferencas nao registradas: 0`, `Registros sem diferenca: 0`, `Blocos sem registro: 0`, código 0. Às 17:05, o modelo foi gerado de novo pelo `dotnet ef dbcontext script`, sem banco, num arquivo à parte, e deu a mesma saída.
