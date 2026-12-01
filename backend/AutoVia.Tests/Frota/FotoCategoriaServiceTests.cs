using AutoVia.Communication.ViewObjects.Frota;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;

namespace AutoVia.Tests.Frota
{
    /// <summary>
    /// Foto da categoria nas listas (FotoCategoriaService): categoria sem foto nao chama o armazenamento; com foto, uma assinatura em lote;
    /// falha do armazenamento responde sem foto e com erro so nos itens que tem foto; chave ausente no lote afeta so aquela categoria;
    /// excecao nao prevista e cancelamento sobem.
    /// </summary>
    public sealed class FotoCategoriaServiceTests
    {
        private static Categoria CriarCategoria(int id, string? chave)
        {
            return new Categoria
            {
                IdCategoria = id,
                Nome = "Categoria " + id,
                ValorDiariaBase = 100m,
                ChaveFoto = chave
            };
        }

        private static ReturnCategoriaVO CriarItem(int id)
        {
            return new ReturnCategoriaVO { IdCategoria = id, Nome = "Categoria " + id, ValorDiariaBaseStr = "R$ 100,00" };
        }

        [Fact]
        public async Task SemFoto_NaoChamaOArmazenamentoECamposFicamNulos()
        {
            FakeArmazenamentoGateway armazenamento = new FakeArmazenamentoGateway();
            FakeLogService log = new FakeLogService();
            FotoCategoriaService servico = new FotoCategoriaService(armazenamento, log);
            List<Categoria> categorias = new List<Categoria> { CriarCategoria(1, null) };
            List<ReturnCategoriaVO> itens = new List<ReturnCategoriaVO> { CriarItem(1) };

            await servico.PreencherAsync(categorias, itens);

            Assert.Equal(0, armazenamento.AssinaturaLoteCount);
            Assert.Null(itens[0].FotoCategoria);
            Assert.Null(itens[0].ErroFotoCategoria);
        }

        [Fact]
        public async Task ComFoto_AssinaEmLoteEPreencheAUrlSemErro()
        {
            FakeArmazenamentoGateway armazenamento = new FakeArmazenamentoGateway();
            FotoCategoriaService servico = new FotoCategoriaService(armazenamento, new FakeLogService());
            List<Categoria> categorias = new List<Categoria>
            {
                CriarCategoria(1, "categorias/1/foto/a.jpg"),
                CriarCategoria(2, "categorias/2/foto/b.jpg"),
                CriarCategoria(3, null)
            };
            List<ReturnCategoriaVO> itens = categorias.Select(c => CriarItem(c.IdCategoria)).ToList();

            await servico.PreencherAsync(categorias, itens);

            Assert.Equal(1, armazenamento.AssinaturaLoteCount);
            Assert.Equal(2, armazenamento.ChavesAssinadas.Count);
            Assert.NotNull(itens[0].FotoCategoria);
            Assert.False(string.IsNullOrWhiteSpace(itens[0].FotoCategoria!.Url));
            Assert.False(string.IsNullOrWhiteSpace(itens[0].FotoCategoria!.ExpiraEm));
            Assert.NotNull(itens[1].FotoCategoria);
            Assert.Null(itens[2].FotoCategoria);
            Assert.Null(itens[2].ErroFotoCategoria);
        }

        [Fact]
        public async Task ComFoto_CadaCategoriaRecebeAUrlDaPropriaChave()
        {
            const string chaveUm = "categorias/1/foto/aaaa.jpg";
            const string chaveTres = "categorias/3/foto/cccc.jpg";
            const string prefixoUrl = "https://storage.example/foto/";
            FakeArmazenamentoGateway armazenamento = new FakeArmazenamentoGateway();
            FotoCategoriaService servico = new FotoCategoriaService(armazenamento, new FakeLogService());
            List<Categoria> categorias = new List<Categoria>
            {
                CriarCategoria(1, chaveUm),
                CriarCategoria(2, null),
                CriarCategoria(3, chaveTres)
            };
            List<ReturnCategoriaVO> itens = categorias.Select(c => CriarItem(c.IdCategoria)).Reverse().ToList();

            await servico.PreencherAsync(categorias, itens);

            Assert.Equal(1, armazenamento.AssinaturaLoteCount);
            ReturnCategoriaVO itemUm = itens.Single(item => item.IdCategoria == 1);
            ReturnCategoriaVO itemTres = itens.Single(item => item.IdCategoria == 3);
            ReturnCategoriaVO itemDois = itens.Single(item => item.IdCategoria == 2);
            Assert.Equal(prefixoUrl + Uri.EscapeDataString(chaveUm), itemUm.FotoCategoria!.Url);
            Assert.Equal(prefixoUrl + Uri.EscapeDataString(chaveTres), itemTres.FotoCategoria!.Url);
            Assert.NotEqual(itemUm.FotoCategoria!.Url, itemTres.FotoCategoria!.Url);
            Assert.Null(itemDois.FotoCategoria);
            Assert.Null(itemDois.ErroFotoCategoria);
        }

        [Fact]
        public async Task FalhaDoArmazenamento_Responde200ComErroSoNosItensComFoto()
        {
            FakeArmazenamentoGateway armazenamento = new FakeArmazenamentoGateway { FalharAssinatura = true };
            FakeLogService log = new FakeLogService();
            FotoCategoriaService servico = new FotoCategoriaService(armazenamento, log);
            List<Categoria> categorias = new List<Categoria>
            {
                CriarCategoria(1, "categorias/1/foto/a.jpg"),
                CriarCategoria(2, null)
            };
            List<ReturnCategoriaVO> itens = categorias.Select(c => CriarItem(c.IdCategoria)).ToList();

            await servico.PreencherAsync(categorias, itens);

            Assert.Null(itens[0].FotoCategoria);
            Assert.Equal(ConstantsMessage.ErroFotoCapaIndisponivel, itens[0].ErroFotoCategoria);
            Assert.Null(itens[1].FotoCategoria);
            Assert.Null(itens[1].ErroFotoCategoria);
            Assert.Contains(log.Erros, erro => erro.Contains(ConstantsMessage.ErroMontarFotoCategoria, StringComparison.Ordinal));
        }

        [Fact]
        public async Task ChaveAusenteNoLote_AfetaSoAquelaCategoria()
        {
            FakeArmazenamentoGateway armazenamento = new FakeArmazenamentoGateway();
            armazenamento.ChavesOmitidasNaAssinatura.Add("categorias/1/foto/a.jpg");
            FakeLogService log = new FakeLogService();
            FotoCategoriaService servico = new FotoCategoriaService(armazenamento, log);
            List<Categoria> categorias = new List<Categoria>
            {
                CriarCategoria(1, "categorias/1/foto/a.jpg"),
                CriarCategoria(2, "categorias/2/foto/b.jpg")
            };
            List<ReturnCategoriaVO> itens = categorias.Select(c => CriarItem(c.IdCategoria)).ToList();

            await servico.PreencherAsync(categorias, itens);

            Assert.Null(itens[0].FotoCategoria);
            Assert.Equal(ConstantsMessage.ErroFotoCapaIndisponivel, itens[0].ErroFotoCategoria);
            Assert.NotNull(itens[1].FotoCategoria);
            Assert.Null(itens[1].ErroFotoCategoria);
            Assert.Contains(log.Entries, entrada => entrada.Contains(ConstantsMessage.ErroCategoriaFotoSemUrlAssinada, StringComparison.Ordinal));
        }

        [Fact]
        public async Task ExcecaoNaoPrevista_Sobe()
        {
            FakeArmazenamentoGateway armazenamento = new FakeArmazenamentoGateway { LancarExcecaoGenericaAssinatura = true };
            FakeLogService log = new FakeLogService();
            FotoCategoriaService servico = new FotoCategoriaService(armazenamento, log);
            List<Categoria> categorias = new List<Categoria> { CriarCategoria(1, "categorias/1/foto/a.jpg") };

            await Assert.ThrowsAsync<InvalidOperationException>(() => servico.PreencherAsync(categorias, new List<ReturnCategoriaVO> { CriarItem(1) }));

            Assert.Contains(log.Erros, erro => erro.Contains(ConstantsMessage.ErroMontarFotoCategoria, StringComparison.Ordinal));
        }

        [Fact]
        public async Task Cancelamento_Sobe_SemRegistroDeErro()
        {
            FakeArmazenamentoGateway armazenamento = new FakeArmazenamentoGateway { LancarCancelamentoAssinatura = true };
            FakeLogService log = new FakeLogService();
            FotoCategoriaService servico = new FotoCategoriaService(armazenamento, log);
            List<Categoria> categorias = new List<Categoria> { CriarCategoria(1, "categorias/1/foto/a.jpg") };
            using CancellationTokenSource cancelamento = new CancellationTokenSource();
            cancelamento.Cancel();

            await Assert.ThrowsAsync<OperationCanceledException>(() => servico.PreencherAsync(categorias, new List<ReturnCategoriaVO> { CriarItem(1) }, cancelamento.Token));

            Assert.Empty(log.Erros);
        }
    }
}
