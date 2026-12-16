using Abp.Domain.Repositories;
using AutoMapper;
using Shesha.ConfigurationItems;
using Shesha.Domain;
using Shesha.Services;
using System;
using System.Linq;
using System.Linq.Dynamic.Core;

namespace Shesha.DynamicEntities.Mapper
{
    /// <summary>
    /// EntityReferenceDto to Entity converter
    /// </summary>
    public class ConfigurationItemIdentifierToConfigurationItemConverter<TEntity, TId> : ITypeConverter<TId?, TEntity?>
        where TEntity : ConfigurationItem 
        where TId : ConfigurationItemIdentifier<TEntity>, IIdentifierFactory<TId>
    {
        public TEntity? Convert(TId? source, TEntity? destination, ResolutionContext context)
        {
            if (source == null)
                return null;

            var repository = StaticContext.IocManager.Resolve<IRepository<TEntity, Guid>>();

            return repository.GetAll().FilterByFullName(source.Module, source.Name).FirstOrDefault();
        }
    }
}
