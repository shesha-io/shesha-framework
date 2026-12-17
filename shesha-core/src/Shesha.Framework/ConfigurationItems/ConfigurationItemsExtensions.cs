using Abp.Domain.Repositories;
using Shesha.ConfigurationItems.Exceptions;
using Shesha.ConfigurationItems.Specifications;
using Shesha.Domain;
using Shesha.Extensions;
using System;
using System.Linq;
using System.Threading.Tasks;

namespace Shesha.ConfigurationItems
{
    /// <summary>
    /// Configuration Items generic extensions
    /// </summary>
    public static class ConfigurationItemsExtensions
    {
        public static IQueryable<TItem> FilterByFullName<TItem>(this IQueryable<TItem> queryable, string? module, string name) where TItem : ConfigurationItem
        {
            return queryable.Where(new ByNameAndModuleSpecification<TItem>(name, module).ToExpression());
        }

        public static IQueryable<TItem> FilterByApplication<TItem>(this IQueryable<TItem> queryable, string? appKey) where TItem : ConfigurationItem, IMayHaveFrontEndApplication
        {
            return queryable.Where(new ByApplicationSpecification<TItem>(appKey).ToExpression());
        }

        public static IQueryable<TItem> GetQueryByFullName<TItem>(this IRepository<TItem, Guid> repository, string? module, string name) where TItem : ConfigurationItem
        {
            return repository.GetAll().FilterByFullName(module, name);
        }

        /// <summary>
        /// Find <see cref="ConfigurationItem"/> by <paramref name="module"/>, <paramref name="name"/>, returns null if not found
        /// </summary>
        public async static Task<TItem?> FindItemByFullNameAsync<TItem>(this IQueryable<TItem> queryable, string? module, string name) where TItem : ConfigurationItem
        {
            var query = queryable.FilterByFullName(module, name);
            return await query.FirstOrDefaultAsync();
        }

        /// <summary>
        /// Get <see cref="ConfigurationItem"/> by <paramref name="module"/>, <paramref name="name"/>. Throws <see cref="ConfigurationItemNotFoundException"/> if not found
        /// </summary>
        /// <exception cref="ConfigurationItemNotFoundException"></exception>
        public async static Task<TItem> GetItemByFullNameAsync<TItem>(this IQueryable<TItem> queryable, string? module, string name) where TItem : ConfigurationItem
        {
            var item = await FindItemByFullNameAsync(queryable, module, name);
            return item ?? throw new ConfigurationItemNotFoundException(typeof(TItem), module, name, null);
        }

        /// <summary>
        /// Find <see cref="ConfigurationItem"/> by <paramref name="module"/>, <paramref name="name"/>, returns null if not found
        /// </summary>
        public static async Task<TItem?> FindItemByFullNameAsync<TItem>(this IRepository<TItem, Guid> repository, string module, string name) where TItem : ConfigurationItem
        {
            return await (await repository.GetAllAsync()).FindItemByFullNameAsync(module, name);
        }

        /// <summary>
        /// Get <see cref="ConfigurationItem"/> by <paramref name="module"/>, <paramref name="name"/>. Throws <see cref="ConfigurationItemNotFoundException"/> if not found
        /// </summary>
        /// <exception cref="ConfigurationItemNotFoundException"></exception>
        public static async Task<TItem> GetItemByFullNameAsync<TItem>(this IRepository<TItem, Guid> repository, string module, string name) where TItem : ConfigurationItem 
        {
            return await (await repository.GetAllAsync()).GetItemByFullNameAsync(module, name);
        }

        /// <summary>
        /// Find <see cref="ConfigurationItem"/> by <paramref name="id"/>, returns null if not found
        /// </summary>
        public static async Task<TItem?> FindItemByIdAsync<TItem>(this IRepository<TItem, Guid> repository, ConfigurationItemIdentifier id) where TItem : ConfigurationItem
        {
            return await (await repository.GetAllAsync()).FindItemByIdAsync(id);
        }

        /// <summary>
        /// Get <see cref="ConfigurationItem"/> by <paramref name="id"/>. Throws <see cref="ConfigurationItemNotFoundException"/> if not found
        /// </summary>
        /// <exception cref="ConfigurationItemNotFoundException"></exception>
        public static async Task<TItem> GetItemByIdAsync<TItem>(this IRepository<TItem, Guid> repository, ConfigurationItemIdentifier id) where TItem : ConfigurationItem 
        {
            return await (await repository.GetAllAsync()).GetItemByIdAsync(id);
        }

        /// <summary>
        /// Find <see cref="ConfigurationItem"/> by <paramref name="id"/>, returns null if not found
        /// </summary>
        public static Task<TItem?> FindItemByIdAsync<TItem>(this IQueryable<TItem> queryable, ConfigurationItemIdentifier id) where TItem : ConfigurationItem
        {
            return queryable.FindItemByFullNameAsync(id.Module, id.Name);
        }

        /// <summary>
        /// Get <see cref="ConfigurationItem"/> by <paramref name="id"/>. Throws <see cref="ConfigurationItemNotFoundException"/> if not found
        /// </summary>
        /// <exception cref="ConfigurationItemNotFoundException"></exception>
        public static Task<TItem> GetItemByIdAsync<TItem>(this IQueryable<TItem> queryable, ConfigurationItemIdentifier id) where TItem : ConfigurationItem 
        {
            return queryable.GetItemByFullNameAsync(id.Module, id.Name);
        }
    }
}
