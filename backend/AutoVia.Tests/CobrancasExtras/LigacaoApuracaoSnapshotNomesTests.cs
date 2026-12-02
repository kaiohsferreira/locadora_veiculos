using AutoVia.Communication.ViewObjects.CobrancasExtras;
using AutoVia.Core.Regras;
using AutoVia.Infrastructure.Services;
using System.Text.Json;
using Xunit;

namespace AutoVia.Tests.CobrancasExtras
{
    /// <summary>Amarra as constantes do Core aos nomes que o servico serializa (nameof dos tipos reais): regra pura, sem banco.</summary>
    public sealed class LigacaoApuracaoSnapshotNomesTests
    {
        [Fact]
        public void ConstantesSaoOsNomesDosTiposQueOServicoSerializa()
        {
            Assert.Equal(nameof(ApuracaoCobrancasExtrasService.SnapshotApuracao.Resultado), LigacaoApuracaoSnapshot.NomeResultado);
            Assert.Equal(nameof(ReturnApuracaoCobrancasExtrasVO.IdPagamentoLancado), LigacaoApuracaoSnapshot.NomeIdPagamentoLancado);
        }

        [Fact]
        public void SerializacaoDoSnapshotComAsOpcoesDoServicoEhLidaPelasConstantes()
        {
            ApuracaoCobrancasExtrasService.SnapshotApuracao snapshot = new ApuracaoCobrancasExtrasService.SnapshotApuracao
            {
                Resultado = new ReturnApuracaoCobrancasExtrasVO { IdPagamentoLancado = 9 }
            };
            string json = JsonSerializer.Serialize(snapshot);

            Assert.Equal(9, LigacaoApuracaoSnapshot.LerIdPagamentoLancado(json));
        }
    }
}
