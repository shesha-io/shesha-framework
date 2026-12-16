using Abp.Dependency;
using Abp.Domain.Repositories;
using Abp.Threading;
using Shesha.Domain;
using Shesha.Extensions;
using Shesha.Roles;
using System;
using System.Linq;
using System.Threading.Tasks;

namespace Shesha.Authorization
{
    public class ShaCustomPermissionChecker : ICustomPermissionChecker, ITransientDependency
    {
        private readonly IRepository<Person, Guid> _personRepository;
        private readonly IRepository<ShaRoleAppointedPerson, Guid> _rolePersonRepository;
        private readonly IShaRoleManager _roleManager;

        /// <summary>
        /// Default constructor
        /// </summary>
        public ShaCustomPermissionChecker(IRepository<Person, Guid> personRepository,
            IShaRoleManager roleManager,
            IRepository<ShaRoleAppointedPerson, Guid> rolePersonRepository)
        {
            _personRepository = personRepository;
            _roleManager = roleManager;
            _rolePersonRepository = rolePersonRepository;
        }

        public async Task<bool> IsGrantedAsync(long userId, string permissionName)
        {
            var person = await GetPersonOrNullAsync(userId);
            if (person == null)
                return false;

            var roles = await (await _rolePersonRepository.GetAllAsync()).Where(x => x.Person == person).Select(e => e.Role).ToListAsync();
            return roles.Any(r => r.Permissions.Any(x => x.Permission == permissionName && x.IsGranted));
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

            var items = await _roleManager.GetPersonScopeAppointmentsAsync(person, parameterName, value);
            return items.Any(e => e.Role.Permissions.Any(p => p.Permission == permissionName && p.IsGranted));
        }
    }
}