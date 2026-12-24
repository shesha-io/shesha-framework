using Abp.Dependency;
using Abp.Domain.Repositories;
using Shesha.Authorization.Roles;
using Shesha.ConfigurationItems;
using Shesha.ConfigurationItems.Distribution;
using Shesha.Domain;
using Shesha.Roles.Distribution.Dto;
using Shesha.Services.ConfigurationItems;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using static Shesha.Roles.Distribution.Dto.DistributedRoleType;

namespace Shesha.DynamicEntities.Distribution
{
    /// inheritedDoc
    public class RoleTypeImport : ConfigurationItemImportBase<RoleTypeConfig, DistributedRoleType>, IRoleTypeImport, ITransientDependency
    {
        private readonly IRepository<RoleTypeScopeParameter, Guid> _roleScopeParamRepo;
        private readonly IRepository<PermissionScopeParameter, Guid> _scopeParamRepo;

        public override string ItemType => RoleTypeConfig.ItemTypeName;

        public RoleTypeImport(
            IRepository<Module, Guid> moduleRepo,
            IRepository<FrontEndApp, Guid> frontEndAppRepo,
            IRepository<RoleTypeConfig, Guid> repository,
            IRepository<RoleTypeScopeParameter, Guid> roleScopeParamRepo,
            IRepository<PermissionScopeParameter, Guid> scopeParamRepo
        ) : base(repository, moduleRepo, frontEndAppRepo)
        {
            _roleScopeParamRepo = roleScopeParamRepo;
            _scopeParamRepo = scopeParamRepo;
        }

        protected async override Task<bool> CustomPropsAreEqualAsync(RoleTypeConfig item, DistributedRoleType distributedItem)
        {
            var permissionsEqual = (item.RequiredPermissions ?? new List<string>()).ToHashSet().SetEquals(distributedItem.RequiredPermissions ?? new List<string>());
            if (!permissionsEqual)
                return false;

            var scopeParams = await _roleScopeParamRepo.GetAllListAsync(e => e.RoleType == item);
            var paramsEqual = scopeParams.Select(p => (p.Parameter.GetIdentifier(), p.IsRequired))
                  .SequenceEqual(distributedItem.ScopeParams.Select(p => (p.ScopeParameter, p.IsRequired)));

            return paramsEqual;
        }

        protected async override Task MapCustomPropsToItemAsync(RoleTypeConfig item, DistributedRoleType distributedItem)
        {
            item.RequiredPermissions = distributedItem.RequiredPermissions;
        }

        protected async override Task AfterImportAsync(RoleTypeConfig item, DistributedRoleType distributedItem, IConfigurationItemsImportContext context)
        {
            await ImportScopeParamsAsync(item, distributedItem);
        }

        private async Task ImportScopeParamsAsync(RoleTypeConfig item, DistributedRoleType distributedItem)
        {
            var itemToProcess = new List<ScopeParamProcessing>();
            foreach (var sp in distributedItem.ScopeParams) 
            {
                var scopeParam = await _scopeParamRepo.GetItemByIdAsync(sp.ScopeParameter);
                itemToProcess.Add(new ScopeParamProcessing { IsRequired = sp.IsRequired, ScopeParameter = sp.ScopeParameter, ScopeParameterEntity = scopeParam });
            }

            // Step 1: update and delete
            var dbValues = await _roleScopeParamRepo.GetAllListAsync(e => e.RoleType == item);
            foreach (var dbValue in dbValues) 
            {
                var paramId = dbValue.Parameter.GetIdentifier();
                var toImport = itemToProcess.FirstOrDefault(e => e.ScopeParameterEntity == dbValue.Parameter);
                if (toImport != null) 
                {
                    if (toImport.IsRequired != dbValue.IsRequired) 
                    {
                        dbValue.IsRequired = toImport.IsRequired;
                        await _roleScopeParamRepo.UpdateAsync(dbValue);
                    }
                    // remove from processing list, all survived items will be inserted on next step
                    itemToProcess.Remove(toImport);
                }
                else
                    await _roleScopeParamRepo.DeleteAsync(dbValue);
                
            }

            // Step 2: add
            foreach (var toAdd in itemToProcess) 
            {
                await _roleScopeParamRepo.InsertAsync(new RoleTypeScopeParameter
                {
                    RoleType = item,
                    Parameter = toAdd.ScopeParameterEntity,
                    IsRequired = toAdd.IsRequired,
                });
            }
        }

        private class ScopeParamProcessing : ScopeParam 
        {
            public PermissionScopeParameter ScopeParameterEntity { get; set; }
        }
    }
}