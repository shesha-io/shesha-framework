using Abp.Dependency;
using Abp.Domain.Repositories;
using Shesha.Authorization.Roles;
using Shesha.Domain;
using Shesha.Roles.Distribution.Dto;
using Shesha.Services.ConfigurationItems;
using System;
using System.Threading.Tasks;

namespace Shesha.DynamicEntities.Distribution
{
    /// inheritedDoc
    public class RoleTypeImport : ConfigurationItemImportBase<RoleTypeConfig, DistributedRoleType>, IRoleTypeImport, ITransientDependency
    {
        public override string ItemType => RoleTypeConfig.ItemTypeName;

        public RoleTypeImport(
            IRepository<Module, Guid> moduleRepo,
            IRepository<FrontEndApp, Guid> frontEndAppRepo,
            IRepository<RoleTypeConfig, Guid> repository
        ) : base(repository, moduleRepo, frontEndAppRepo)
        {
        }

        protected override Task<bool> CustomPropsAreEqualAsync(RoleTypeConfig item, DistributedRoleType distributedItem)
        {
            return Task.FromResult(false);
        }

        protected override Task MapCustomPropsToItemAsync(RoleTypeConfig item, DistributedRoleType distributedItem)
        {
            return Task.CompletedTask;
        }
    }
}