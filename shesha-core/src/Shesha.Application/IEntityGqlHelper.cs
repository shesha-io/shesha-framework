using Abp.Application.Services.Dto;
using Abp.Domain.Entities;
using Shesha.Application.Services.Dto;
using Shesha.GraphQL.Mvc;
using System.Threading.Tasks;

namespace Shesha
{
    /// <summary>
    /// Entity GraphQL helper
    /// </summary>
    /// <typeparam name="TEntity"></typeparam>
    /// <typeparam name="TPrimaryKey"></typeparam>
    public interface IEntityGqlHelper<TEntity, TPrimaryKey> where TEntity : class, IEntity<TPrimaryKey> where TPrimaryKey : notnull
    {
        /// <summary>
        /// Query paged list
        /// </summary>
        /// <param name="input"></param>
        /// <returns></returns>
        Task<GraphQLDataResult<PagedResultDto<TEntity>>> QueryAllAsync(PropsFilteredPagedAndSortedResultRequestDto input);
        
        /// <summary>
        /// Query single entity
        /// </summary>
        /// <param name="input"></param>
        /// <returns></returns>
        Task<GraphQLDataResult<TEntity>> QueryAsync(GetDynamicEntityInput<TPrimaryKey> input);
    }
}
