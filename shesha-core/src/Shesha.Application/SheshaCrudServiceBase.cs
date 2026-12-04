using Abp.Application.Services.Dto;
using Abp.Domain.Entities;
using Abp.Domain.Repositories;
using Microsoft.AspNetCore.Mvc;
using Shesha.Application.Services;
using Shesha.Application.Services.Dto;
using Shesha.Attributes;
using Shesha.DynamicEntities;
using Shesha.Extensions;
using Shesha.GraphQL.Mvc;
using Shesha.Permissions.Entity;
using Shesha.QuickSearch;
using Shesha.Specifications;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace Shesha
{
    public abstract class SheshaCrudServiceBase<TEntity, TEntityDto, TPrimaryKey> : SheshaCrudServiceBase<TEntity,
        TEntityDto, TPrimaryKey, FilteredPagedAndSortedResultRequestDto, TEntityDto, TEntityDto>
        where TEntity : class, IEntity<TPrimaryKey>
        where TEntityDto : IEntityDto<TPrimaryKey>
        where TPrimaryKey : notnull
    {
        protected SheshaCrudServiceBase(IRepository<TEntity, TPrimaryKey> repository) : base(repository)
        {
        }
    }


    /// <summary>
    /// CRUD service base
    /// </summary>
    public abstract class SheshaCrudServiceBase<TEntity, TEntityDto, TPrimaryKey, TGetAllInput, TCreateInput, TUpdateInput> : SheshaCrudServiceBase<TEntity, TEntityDto, TPrimaryKey, TGetAllInput, TCreateInput, TUpdateInput, EntityDto<TPrimaryKey>>
        where TEntity : class, IEntity<TPrimaryKey>
        where TEntityDto : IEntityDto<TPrimaryKey>
        where TUpdateInput : IEntityDto<TPrimaryKey>
        where TGetAllInput : FilteredPagedAndSortedResultRequestDto
        where TPrimaryKey : notnull
    {
        /// <summary>
        /// Constructor
        /// </summary>
        /// <param name="repository"></param>
        protected SheshaCrudServiceBase(IRepository<TEntity, TPrimaryKey> repository)
            : base(repository)
        {
        }
    }

    /// <summary>
    /// CRUD service base
    /// </summary>
    public abstract class SheshaCrudServiceBase<TEntity, TEntityDto, TPrimaryKey, TGetAllInput, TCreateInput, TUpdateInput, TGetInput> : AbpAsyncCrudAppService<TEntity, TEntityDto, TPrimaryKey, TGetAllInput, TCreateInput, TUpdateInput, TGetInput>, IEntityAppService<TEntity, TPrimaryKey>
        where TEntity : class, IEntity<TPrimaryKey>
        where TEntityDto : IEntityDto<TPrimaryKey>
        where TUpdateInput : IEntityDto<TPrimaryKey>
        where TGetAllInput : FilteredPagedAndSortedResultRequestDto
        where TGetInput : IEntityDto<TPrimaryKey>
        where TPrimaryKey : notnull
    {
        public IQuickSearcher QuickSearcher { get; set; } = new NullQuickSearcher();
        public ISpecificationManager SpecificationManager { get; set; } = NullSpecificationManager.Instance;

        [EntityAction(StandardEntityActions.Create)]
        public override Task<TEntityDto> CreateAsync(TCreateInput input)
        {
            return base.CreateAsync(input);
        }

        [EntityAction(StandardEntityActions.Read)]
        public override Task<TEntityDto> GetAsync(TGetInput input)
        {
            return base.GetAsync(input);
        }

        [EntityAction(StandardEntityActions.Update)]
        public override Task<TEntityDto> UpdateAsync(TUpdateInput input)
        {
            return base.UpdateAsync(input);
        }

        [EntityAction(StandardEntityActions.Delete)]
        public override async Task DeleteAsync(EntityDto<TPrimaryKey> input)
        {
            var entity = await Repository.GetAsync(input.Id);
            await DeleteCascadeAsync(entity);
            await base.DeleteAsync(input);
        }

        /// <summary>
        /// Constructor
        /// </summary>
        /// <param name="repository"></param>
        protected SheshaCrudServiceBase(IRepository<TEntity, TPrimaryKey> repository)
            : base(repository)
        {
        }

        protected override IQueryable<TEntity> CreateFilteredQuery(TGetAllInput input)
        {
            var query = Repository.GetAll();

            // apply specifications
            query = SpecificationManager.ApplySpecifications(query, input.Specifications);

            query = query.ApplyFilter<TEntity, TPrimaryKey>(input.Filter, true);

            if (this.QuickSearcher != null && !string.IsNullOrWhiteSpace(input.QuickSearch))
                query = this.QuickSearcher.ApplyQuickSearch(query, input.QuickSearch);

            return query;
        }

        //[HttpGet]
        [EntityAction(StandardEntityActions.List)]
        public override async Task<PagedResultDto<TEntityDto>> GetAllAsync(TGetAllInput input)
        {
            CheckGetAllPermission();
            
            var permissionedEntityProvider = IocManager.Resolve<IPermissionedEntityProvider>();
            var query = CreateFilteredQuery(input);

            var totalCount = await AsyncQueryableExecuter.CountAsync(query);

            query = ApplySorting(query, input);
            query = ApplyPaging(query, input);

            var entities = (await AsyncQueryableExecuter.ToListAsync(query))
                .Select(x => permissionedEntityProvider.GetPermissionedEntityOrEntity(x))
                .ToList();

            return new PagedResultDto<TEntityDto>(
                totalCount,
                entities.Select(MapToEntityDto).ToList()
            );
        }

        #region GraphQL

        public IEntityGqlHelper<TEntity, TPrimaryKey> EntityGqlHelper { get; set; }

        /// <summary>
        /// Query entity data. 
        /// NOTE: don't use on prod, this is merged with the `Get`endpoint
        /// </summary>
        /// <param name="input"></param>
        /// <returns></returns>
        /// <response code="200">NOTE: shape of the `result` depends on the `properties` argument. When `properties` argument is not specified - it returns top level properties of the entity, all referenced entities are presented as their Id values</response>
        [HttpGet]
        [ApiExplorerSettings(IgnoreApi = true)]
        public virtual async Task<GraphQLDataResult<TEntity>> QueryAsync(GetDynamicEntityInput<TPrimaryKey> input)
        {
            CheckGetAllPermission();
            return await EntityGqlHelper.QueryAsync(input);
        }

        /// <summary>
        /// Query entities list
        /// NOTE: don't use on prod, this is merged with the `GetAll`endpoint
        /// </summary>
        /// <param name="input"></param>
        /// <returns></returns>
        /// <response code="200">NOTE: shape of the `items[]` depends on the `properties` argument. When `properties` argument is not specified - it returns top level properties of the entity, all referenced entities are presented as their Id values</response>
        [HttpGet]
        [ApiExplorerSettings(IgnoreApi = true)]
        public virtual async Task<GraphQLDataResult<PagedResultDto<TEntity>>> QueryAllAsync(PropsFilteredPagedAndSortedResultRequestDto input)
        {
            CheckGetAllPermission();

            return await EntityGqlHelper.QueryAllAsync(input);
        }

        async Task<IDynamicDataResult> IEntityAppService.QueryAllAsync(PropsFilteredPagedAndSortedResultRequestDto input)
        {
            return await this.QueryAllAsync(input);
        }

        async Task<IDynamicDataResult> IEntityAppService<TEntity, TPrimaryKey>.QueryAsync(GetDynamicEntityInput<TPrimaryKey> input)
        {
            return await this.QueryAsync(input);
        }

        #endregion

        /// <summary>
        /// Get filtered list of entities
        /// </summary>
        /// <param name="filter">Filter in JsonLogic format</param>
        /// <returns></returns>
        protected async Task<List<TEntity>> GetAllFilteredAsync(string filter)
        {
            return await AsyncQueryableExecuter.ToListAsync(Repository.GetAllFiltered(filter));
        }
    }
}
