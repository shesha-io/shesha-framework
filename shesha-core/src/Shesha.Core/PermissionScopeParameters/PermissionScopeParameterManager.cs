using Abp.Dependency;
using Shesha.Authorization.Roles;
using Shesha.ConfigurationItems;

namespace Shesha.PermissionScopeParameters
{
    /// <summary>
    /// Role manager
    /// </summary>
    public class PermissionScopeParameterManager : ConfigurationItemManager<PermissionScopeParameter>, IPermissionScopeParameterManager, ITransientDependency
    {
        /*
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
        */
    }
}
