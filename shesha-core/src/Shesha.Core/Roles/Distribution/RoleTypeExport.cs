using Abp.Dependency;
using Abp.Domain.Repositories;
using Shesha.Authorization.Roles;
using Shesha.ConfigurationItems.Distribution;
using Shesha.Roles.Distribution.Dto;
using System;
using System.Linq;
using System.Threading.Tasks;

namespace Shesha.DynamicEntities.Distribution
{
    /// inheritedDoc
    public class RoleTypeExport : ConfigurableItemExportBase<RoleTypeConfig, DistributedRoleType>, IRoleTypeExport, ITransientDependency
    {
        private readonly IRepository<RoleTypeScopeParameter, Guid> _roleScopeParamRepo;

        public string ItemType => RoleTypeConfig.ItemTypeName;

        public RoleTypeExport(IRepository<RoleTypeScopeParameter, Guid> roleScopeParamRepo)
        {
            _roleScopeParamRepo = roleScopeParamRepo;
        }

        protected async override Task MapCustomPropsAsync(RoleTypeConfig item, DistributedRoleType result)
        {
            result.RequiredPermissions = item.RequiredPermissions?.ToList();

            var roleParams = await _roleScopeParamRepo.GetAllListAsync(e => e.RoleType == item);
            result.ScopeParams = roleParams
                .Select(e => new DistributedRoleType.ScopeParam { 
                    IsRequired = e.IsRequired, 
                    ScopeParameter = e.Parameter.GetIdentifier()
                })
                .ToList();
        }
    }
}