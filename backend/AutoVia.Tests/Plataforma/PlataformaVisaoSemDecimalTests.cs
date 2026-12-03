using AutoVia.Communication.ViewObjects.Plataforma;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using Xunit;

namespace AutoVia.Tests.Plataforma
{
    /// <summary>
    /// Guarda por reflexao da visao geral: nenhum VO de visao (ReturnPlataformaVisao* e ReturnPlataformaLocadoraOpcao*) tem
    /// decimal, double ou float, nem direto nem dentro de lista, tipo generico ou VO aninhado. A visao so leva quantidades
    /// inteiras e datas; valores monetarios nao saem por ela.
    /// </summary>
    public class PlataformaVisaoSemDecimalTests
    {
        private const string NamespaceDosVos = "AutoVia.Communication.ViewObjects.Plataforma";
        private const string PrefixoVisao = "ReturnPlataformaVisao";
        private const string PrefixoOpcoes = "ReturnPlataformaLocadoraOpcao";

        [Fact]
        public void VosDaVisao_NaoTemTipoDecimalNemComoPropriedadeNemDentroDeGenerico()
        {
            List<Type> vos = TiposDaVisao();

            Assert.NotEmpty(vos);

            List<string> comDecimal = new List<string>();

            foreach (Type vo in vos)
            {
                foreach (PropertyInfo propriedade in vo.GetProperties(BindingFlags.Public | BindingFlags.Instance))
                {
                    if (ContemTipoProibido(propriedade.PropertyType, new HashSet<Type>()))
                    {
                        comDecimal.Add(vo.Name + "." + propriedade.Name);
                    }
                }
            }

            Assert.Empty(comDecimal);
        }

        private static List<Type> TiposDaVisao()
        {
            return typeof(ReturnPlataformaVisaoGeralVO).Assembly.GetTypes()
                .Where(tipo => tipo.Namespace == NamespaceDosVos
                    && tipo.IsClass
                    && (tipo.Name.StartsWith(PrefixoVisao, StringComparison.Ordinal) || tipo.Name.StartsWith(PrefixoOpcoes, StringComparison.Ordinal)))
                .ToList();
        }

        /// <summary>Verdadeiro se o tipo e decimal, double ou float (ou anulavel deles), ou se algum tipo dentro dele (generico ou VO aninhado) e.</summary>
        private static bool ContemTipoProibido(Type tipo, HashSet<Type> visitados)
        {
            Type alvo = Nullable.GetUnderlyingType(tipo) ?? tipo;

            if (alvo == typeof(decimal) || alvo == typeof(double) || alvo == typeof(float))
            {
                return true;
            }

            if (!visitados.Add(alvo))
            {
                return false;
            }

            if (alvo.IsGenericType)
            {
                foreach (Type argumento in alvo.GetGenericArguments())
                {
                    if (ContemTipoProibido(argumento, visitados))
                    {
                        return true;
                    }
                }
            }

            if (alvo.IsClass && alvo.Namespace == NamespaceDosVos)
            {
                foreach (PropertyInfo propriedade in alvo.GetProperties(BindingFlags.Public | BindingFlags.Instance))
                {
                    if (ContemTipoProibido(propriedade.PropertyType, visitados))
                    {
                        return true;
                    }
                }
            }

            return false;
        }
    }
}
