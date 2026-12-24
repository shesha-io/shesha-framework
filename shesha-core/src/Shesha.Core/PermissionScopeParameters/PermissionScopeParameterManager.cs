using Abp.Dependency;
using Abp.Domain.Repositories;
using Shesha.Authorization.Roles;
using Shesha.ConfigurationItems;
using Shesha.Domain;
using Shesha.Reflection;
using System;
using System.Threading.Tasks;

namespace Shesha.PermissionScopeParameters
{
    /// <summary>
    /// Role manager
    /// </summary>
    public class PermissionScopeParameterManager : ConfigurationItemManager<PermissionScopeParameter>, IPermissionScopeParameterManager, ITransientDependency
    {
        private readonly IRepository<ScopeParameterDataFilter, Guid> _dataFilterRepo;

        public PermissionScopeParameterManager(IRepository<ScopeParameterDataFilter, Guid> dataFilterRepo)
        {
            _dataFilterRepo = dataFilterRepo;
        }

        protected override Task CopyItemPropertiesAsync(PermissionScopeParameter source, PermissionScopeParameter destination)
        {
            destination.AllowGlobalAppointments = source.AllowGlobalAppointments;
            destination.EntityType = source.EntityType;
            destination.EditForm = source.EditForm;

            return Task.CompletedTask;
        }

        protected override async Task AfterItemDuplicatedAsync(PermissionScopeParameter item, PermissionScopeParameter duplicate)
        {
            await CopyDataFiltersAsync(item, duplicate);
        }

        protected async override Task AfterItemExposedAsync(PermissionScopeParameter exposedItem)
        {
            var sourceItem = exposedItem.ExposedFrom.NotNull().ForceCastAs<PermissionScopeParameter>();

            await CopyDataFiltersAsync(sourceItem, exposedItem);
        }

        private async Task CopyDataFiltersAsync(PermissionScopeParameter item, PermissionScopeParameter duplicate)
        {
            var dataFilters = await _dataFilterRepo.GetAllListAsync(e => e.Parameter == item);
            foreach (var dataFilter in dataFilters)
            {
                var dataFilterCopy = new ScopeParameterDataFilter
                {
                    Parameter = duplicate,
                    EntityType = dataFilter.EntityType,
                    Expression = dataFilter.Expression,
                };
                await _dataFilterRepo.InsertAsync(dataFilterCopy);
            }
        }
    }
}
