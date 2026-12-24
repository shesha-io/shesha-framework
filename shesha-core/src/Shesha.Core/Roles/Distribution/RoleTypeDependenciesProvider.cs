using Abp.Domain.Repositories;
using Shesha.Authorization.Roles;
using Shesha.ConfigurationItems;
using Shesha.Domain;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace Shesha.Roles.Distribution
{
    public class RoleTypeDependenciesProvider : DependenciesProvider<RoleTypeConfig>
    {
        private readonly IRepository<RoleTypeScopeParameter, Guid> _roleScopeParamRepo;

        public RoleTypeDependenciesProvider(IRepository<RoleTypeScopeParameter, Guid> roleScopeParamRepo)
        {
            _roleScopeParamRepo = roleScopeParamRepo;
        }

        public async override Task<IList<ConfigurationItemIdentifier>> GetReferencedItemsTypedAsync(RoleTypeConfig item)
        {
            var result = new List<ConfigurationItemIdentifier> { };

            var roleParams = await _roleScopeParamRepo.GetAllListAsync(e => e.RoleType == item);
            foreach (var scopeParam in roleParams)
                result.Add(scopeParam.Parameter.GetIdentifier());

            return result;
        }
    }
}
