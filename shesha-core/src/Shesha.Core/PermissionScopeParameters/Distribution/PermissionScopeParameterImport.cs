using Abp.Dependency;
using Abp.Domain.Repositories;
using Shesha.Authorization.Roles;
using Shesha.ConfigurationItems.Distribution;
using Shesha.Domain;
using Shesha.PermissionScopeParameters.Distribution.Dto;
using Shesha.Services.ConfigurationItems;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace Shesha.PermissionScopeParameters.Distribution
{
    /// inheritedDoc
    public class PermissionScopeParameterImport : ConfigurationItemImportBase<PermissionScopeParameter, DistributedPermissionScopeParameter>, IPermissionScopeParameterImport, ITransientDependency
    {
        private readonly IRepository<ScopeParameterDataFilter, Guid> _dataFilterRepo;

        public override string ItemType => PermissionScopeParameter.ItemTypeName;

        public PermissionScopeParameterImport(
            IRepository<Module, Guid> moduleRepo,
            IRepository<FrontEndApp, Guid> frontEndAppRepo,
            IRepository<PermissionScopeParameter, Guid> repository,
            IRepository<ScopeParameterDataFilter, Guid> dataFilterRepo
        ) : base(repository, moduleRepo, frontEndAppRepo)
        {
            _dataFilterRepo = dataFilterRepo;
        }

        protected override async Task<bool> CustomPropsAreEqualAsync(PermissionScopeParameter item, DistributedPermissionScopeParameter distributedItem)
        {
            var baseEqual = item.AllowGlobalAppointments == distributedItem.AllowGlobalAppointments &&
                item.EntityType == distributedItem.EntityType &&
                item.EditForm == distributedItem.EditForm;

            if (!baseEqual)
                return false;

            var dbFilters = await _dataFilterRepo.GetAllListAsync(e => e.Parameter == item);
            var distributedFilters = distributedItem.DataFilters ?? new List<DistributedPermissionScopeParameter.DataFilter>();

            var dbFilterSet = dbFilters.Select(f => (f.EntityType, f.Expression)).ToHashSet();
            var distributedFilterSet = distributedFilters.Select(f => (f.EntityType, f.Expression)).ToHashSet();

            return dbFilterSet.SetEquals(distributedFilterSet);
        }

        protected override Task MapCustomPropsToItemAsync(PermissionScopeParameter item, DistributedPermissionScopeParameter distributedItem)
        {
            item.AllowGlobalAppointments = distributedItem.AllowGlobalAppointments;
            item.EntityType = distributedItem.EntityType;
            item.EditForm = distributedItem.EditForm;

            return Task.CompletedTask;
        }

        protected async override Task AfterImportAsync(PermissionScopeParameter item, DistributedPermissionScopeParameter distributedItem, IConfigurationItemsImportContext context)
        {
            await ImportDataFiltersAsync(item, distributedItem);
        }

        private async Task ImportDataFiltersAsync(PermissionScopeParameter item, DistributedPermissionScopeParameter distributedItem)
        {
            var filtersToImport = (distributedItem.DataFilters ?? new List<DistributedPermissionScopeParameter.DataFilter>()).ToList();

            var dbFilters = await _dataFilterRepo.GetAllListAsync(e => e.Parameter == item);

            // Step 1: update existing filters and delete the ones missing in the package
            foreach (var dbFilter in dbFilters)
            {
                var match = filtersToImport.FirstOrDefault(f => f.EntityType == dbFilter.EntityType);
                if (match != null)
                {
                    if (match.Expression != dbFilter.Expression)
                    {
                        dbFilter.Expression = match.Expression;
                        await _dataFilterRepo.UpdateAsync(dbFilter);
                    }

                    // remove from processing list, all survived items will be inserted on next step
                    filtersToImport.Remove(match);
                }
                else
                    await _dataFilterRepo.DeleteAsync(dbFilter);
            }

            // Step 2: add new filters
            foreach (var filter in filtersToImport)
            {
                await _dataFilterRepo.InsertAsync(new ScopeParameterDataFilter
                {
                    Parameter = item,
                    EntityType = filter.EntityType,
                    Expression = filter.Expression,
                });
            }
        }
    }
}