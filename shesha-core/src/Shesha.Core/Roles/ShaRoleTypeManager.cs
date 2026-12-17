using Abp.Dependency;
using Abp.Domain.Repositories;
using Shesha.Authorization.Roles;
using Shesha.ConfigurationItems;
using Shesha.Extensions;
using System;
using System.Linq;
using System.Threading.Tasks;

namespace Shesha.Roles
{
    /// <summary>
    /// Role manager
    /// </summary>
    public class ShaRoleTypeManager : ConfigurationItemManager<RoleTypeConfig>, IShaRoleTypeManager, ITransientDependency
    {
        private readonly IRepository<RoleTypeScopeParameter, Guid> _roleTypeParameterRepo;

        public ShaRoleTypeManager(IRepository<RoleTypeScopeParameter, Guid> roleTypeParameterRepo)
        {
            _roleTypeParameterRepo = roleTypeParameterRepo;
        }

        protected async override Task CopyItemPropertiesAsync(RoleTypeConfig source, RoleTypeConfig destination)
        {
            await base.CopyItemPropertiesAsync(source, destination);

            destination.RequiredPermissions = source.RequiredPermissions?.ToList();
            await CopyParametersAsync(source, destination);
        }

        private async Task CopyParametersAsync(RoleTypeConfig source, RoleTypeConfig destination)
        {
            var parameters = await (await _roleTypeParameterRepo.GetAllAsync()).Where(e => e.RoleType == source).ToListAsync();
            foreach (var parameter in parameters) 
            {
                var parameterCopy = new RoleTypeScopeParameter { 
                    Parameter = parameter.Parameter,
                    RoleType = destination,
                    IsRequired = parameter.IsRequired,
                };
                await _roleTypeParameterRepo.InsertAsync(parameterCopy);
            }
        }
    }
}
