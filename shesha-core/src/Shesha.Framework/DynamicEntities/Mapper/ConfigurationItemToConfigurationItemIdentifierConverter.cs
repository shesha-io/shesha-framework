using AutoMapper;
using Shesha.Domain;

namespace Shesha.DynamicEntities.Mapper
{
    /// <summary>
    /// Converts configuraiton item to its identifier
    /// </summary>
    public class ConfigurationItemToConfigurationItemIdentifierConverter<TEntity, TId> : ITypeConverter<TEntity?, TId?> where TEntity : ConfigurationItem where TId : ConfigurationItemIdentifier<TEntity>, IIdentifierFactory<TId>
    {
        public TId? Convert(TEntity? source, TId? destination, ResolutionContext context)
        {
            
            var id = source == null
                ? null
                : TId.New(source.Module?.Name, source.Name);
            return id;
        }
    }
}
