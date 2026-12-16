using AutoMapper;
using Shesha.Domain;

namespace Shesha.DynamicEntities.Mapper
{
    /// <summary>
    /// Configuration Item identifier converter
    /// </summary>
    public class ConfigurationItemIdentifierConverter : ITypeConverter<FormIdentifier?, FormIdentifier?>
    {
        public FormIdentifier? Convert(FormIdentifier? source, FormIdentifier? destination, ResolutionContext context)
        {
            return source != null
                ? new FormIdentifier(source.Module, source.Name)
                : null;
        }
    }
}
