using Abp.Dependency;
using Abp.Domain.Repositories;
using Abp.Threading;
using Shesha.Domain;
using Shesha.Roles;
using System;
using System.Linq;
using System.Threading.Tasks;

namespace Shesha.Authorization
{
    public class ShaCustomPermissionChecker : ICustomPermissionChecker, ITransientDependency
    {
        private readonly IRepository<Person, Guid> _personRepository;
        private readonly IShaRoleManager _roleManager;

        /// <summary>
        /// Default constructor
        /// </summary>
        public ShaCustomPermissionChecker(IRepository<Person, Guid> personRepository,
            IShaRoleManager roleManager)
        {
            _personRepository = personRepository;
            _roleManager = roleManager;
        }

        public async Task<bool> IsGrantedAsync(long userId, string permissionName)
        {
            var person = await GetPersonOrNullAsync(userId);
            if (person == null)
                return false;

            var permissions = await _roleManager.GetGrantedPermissionsAsync(person);

            // NOTE: analyze global or not scoped appointments only. Scoped permissions should be analyzed separately
            return permissions.Any(e => e.Permission == permissionName && (!e.Scope.Any() || e.Scope.All(s => s.IsGlobal)));
        }

        public bool IsGranted(long userId, string permissionName)
        {
            return AsyncHelper.RunSync(async () => await IsGrantedAsync(userId, permissionName));
        }

        private async Task<Person?> GetPersonOrNullAsync(long userId)
        {
            return await _personRepository.FirstOrDefaultAsync(x => x.User != null && x.User.Id == userId);
        }

        public async Task<bool> IsGrantedAsync(long userId, string permissionName, string parameterName, Guid value)
        {
            var person = await GetPersonOrNullAsync(userId);
            if (person == null)
                return false;

            var permissions = await _roleManager.GetGrantedPermissionsAsync(person);
            return permissions.Any(e => e.Permission == permissionName && e.Includes(parameterName, value));
        }
    }
}