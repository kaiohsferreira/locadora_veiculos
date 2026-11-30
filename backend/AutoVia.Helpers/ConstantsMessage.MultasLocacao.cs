namespace AutoVia.Helpers;

public static partial class ConstantsMessage
{
    public const string ErroMultasLocacao = "Não foi possível processar as multas da locação.";
    public const string ErroMultasLocacaoStatus = "Somente locações em andamento ou atrasadas permitem consultar novas multas.";
    public const string ErroMultasLocacaoPeriodo = "A consulta de multas exige uma única vistoria de saída ativa com data válida após a retirada.";
    public const string ErroMultasLocacaoContextoAlterado = "A locação ou a vistoria mudou durante a consulta. Confira os dados antes de consultar novamente.";
    public const string ErroMultasLocacaoIdentidade = "Há multas com identidade ausente ou divergente. Confira os lançamentos antes de consultar novamente.";
    public const string ErroMultasLocacaoCorpo = "A consulta de multas aceita somente um objeto vazio.";
}
