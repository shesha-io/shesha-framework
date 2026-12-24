using Abp.Dependency;
using Abp.Domain.Repositories;
using Shesha.Authorization.Roles;
using Shesha.Domain;
using Shesha.PermissionScopeParameters.Distribution.Dto;
using Shesha.Services.ConfigurationItems;
using System;
using System.Threading.Tasks;

namespace Shesha.PermissionScopeParameters.Distribution
{
    /// inheritedDoc
    public class PermissionScopeParameterImport : ConfigurationItemImportBase<PermissionScopeParameter, DistributedPermissionScopeParameter>, IPermissionScopeParameterImport, ITransientDependency
    {
        public override string ItemType => ShaRole.ItemTypeName;

        public PermissionScopeParameterImport(
            IRepository<Module, Guid> moduleRepo,
            IRepository<FrontEndApp, Guid> frontEndAppRepo,
            IRepository<PermissionScopeParameter, Guid> repository            
        ) : base(repository, moduleRepo, frontEndAppRepo)
        {
        }

        protected override async Task<bool> CustomPropsAreEqualAsync(PermissionScopeParameter item, DistributedPermissionScopeParameter distributedItem)
        {
            throw new NotImplementedException();
        }

        protected override Task MapCustomPropsToItemAsync(PermissionScopeParameter item, DistributedPermissionScopeParameter distributedItem)
        {
            //item.NameSpace = distributedItem.NameSpace;
            //item.SetHardLinkToApplication(distributedItem.HardLinkToApplication);
            return Task.CompletedTask;
        }
    }
}