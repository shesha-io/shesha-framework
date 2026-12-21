using Abp.Authorization.Users;
using Abp.Domain.Entities;
using Abp.Domain.Repositories;
using Abp.Domain.Uow;
using Bogus;
using Bogus.Extensions;
using NHibernate.Linq;
using Shesha.Authorization.Roles;
using Shesha.Authorization.Users;
using Shesha.ConfigurationItems;
using Shesha.Domain;
using Shesha.Reflection;
using Shesha.Roles;
using Shesha.Roles.Models;
using Shesha.Testing.Fixtures;
using Shouldly;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Xunit;
using Person = Shesha.Domain.Person;

namespace Shesha.Tests.Security
{
    //[Collection(SqlServerCollection.Name)]
    [Collection(LocalSqlServerCollection.Name)]    
    public class PermissionChecker_Tests : SheshaNhTestBase
    {
        private readonly IUnitOfWorkManager _unitOfWorkManager;
        private readonly IShaRoleManager _shaRoleManager;
        private readonly IRepository<Person, Guid> _personRepository;
        private readonly IRepository<User, Int64> _userRepository;
        private readonly IRepository<Domain.ShaRole, Guid> _roleRepository;
        private readonly IRepository<PermissionScopeParameter, Guid> _permissionParamRepository;
        private readonly IRepository<RoleTypeScopeParameter, Guid> _roleTypeParamRepository;
        private readonly IRepository<ShaRolePermission, Guid> _rolePermissionRepository;
        private readonly IShaRoleManager _roleManager;
        private readonly IShaRoleTypeManager _roleTypeManager;
        private readonly IModuleManager _moduleManager;
        private readonly IRepository<ShaRoleAppointedPerson, Guid> _appointmentRepository;

        // LocalDbFixture
        // public PermissionChecker_Tests(SqlServerFixture fixture) : base(fixture)
        public PermissionChecker_Tests(LocalSqlServerFixture fixture) : base(fixture)
        {
            _unitOfWorkManager = Resolve<IUnitOfWorkManager>();
            _personRepository = Resolve<IRepository<Person, Guid>>();
            _userRepository = Resolve<IRepository<User, Int64>>(); 
            _roleRepository = Resolve<IRepository<Domain.ShaRole, Guid>>();
            _permissionParamRepository = Resolve<IRepository<PermissionScopeParameter, Guid>>();
            _roleTypeParamRepository = Resolve<IRepository<RoleTypeScopeParameter, Guid>>();
            _shaRoleManager = Resolve<IShaRoleManager>();
            _appointmentRepository = Resolve<IRepository<ShaRoleAppointedPerson, Guid>>();
            _rolePermissionRepository = Resolve<IRepository<ShaRolePermission, Guid>>();             

            _roleManager = Resolve<IShaRoleManager>();
            _roleTypeManager = Resolve<IShaRoleTypeManager>();
            _moduleManager = Resolve<IModuleManager>();
        }

        [Fact]
        public async Task NewPerson_ShouldNot_HavePermissionsAsync()
        {
            LoginAsHostAdmin();

            using (var uow = _unitOfWorkManager.Begin()) 
            {
                var person = await CreateTempPersonAsync();

                await _unitOfWorkManager.Current.SaveChangesAsync();

                var permissions = await _roleManager.GetGrantedPermissionsAsync(person);

                permissions.ShouldBeEmpty();

                await uow.CompleteAsync();
            }
        }
        
        [Fact]
        public async Task PersonInEmptyRole_ShouldNot_HavePermissionsAsync() 
        {
            LoginAsHostAdmin();

            using (var uow = _unitOfWorkManager.Begin())
            {
                var person = await CreateTempPersonAsync();
                var role = await CreateTempRoleAsync();
                await _unitOfWorkManager.Current.SaveChangesAsync();

                await _roleManager.AddToRoleAsync(person, role);
                await _unitOfWorkManager.Current.SaveChangesAsync();

                var permissions = await _roleManager.GetGrantedPermissionsAsync(person);

                permissions.ShouldBeEmpty();

                await uow.CompleteAsync();
            }
        }

        [Fact]
        public async Task PersonInNonEmptyRole_Should_HaveRolePermissionsAsync()
        {
            LoginAsHostAdmin();

            using (var uow = _unitOfWorkManager.Begin())
            {
                var person = await CreateTempPersonAsync();
                var role = await CreateTempRoleAsync();

                // add permissions to role
                var permissionGrants = new Dictionary<string, bool> { 
                    { "granted-1", true },
                    { "non-granted-2", false },
                    { "granted-3", true },
                    { "granted-4", true },
                    { "nont-granted-5", false },
                };
                foreach (var permissionGrant in permissionGrants) 
                {
                    await _rolePermissionRepository.InsertAsync(new ShaRolePermission { 
                        Role = role,
                        Permission = permissionGrant.Key,
                        IsGranted = permissionGrant.Value,
                    });
                }

                await _unitOfWorkManager.Current.SaveChangesAsync();

                await _roleManager.AddToRoleAsync(person, role);
                await _unitOfWorkManager.Current.SaveChangesAsync();

                var permissions = await _roleManager.GetGrantedPermissionsAsync(person);

                // check granted
                var grantedPermissions = permissions.Select(e => e.Permission).ToList();
                var grantExpectation = permissionGrants.Where(e => e.Value).Select(e => e.Key).ToList();
                grantedPermissions.ShouldBe(grantExpectation, ignoreOrder: true, "User should be granted only permissions marked with `IsGranted` on role level");

                // check scopes
                var scopedGrants = permissions.Where(e => e.Scope != null && e.Scope.Any()).ToList();
                scopedGrants.ShouldBeEmpty("User shouldn't have scoped grants when permissions granted via role without scope");

                await uow.CompleteAsync();
            }
        }

        [Fact]
        public async Task PersonInTwoRoles_ShouldHave_PermissionsFromBothAsync()
        {
            LoginAsHostAdmin();

            using (var uow = _unitOfWorkManager.Begin())
            {
                var person = await CreateTempPersonAsync();
                
                var role1 = await CreateTempRoleAsync();
                var role1Grants = new List<string> { "grant-a", "grant-b", "grant-c" };
                await GrantRolePermissionsAsync(role1, role1Grants);

                var role2 = await CreateTempRoleAsync();
                var role2Grants = new List<string> { "grant-c", "grant-d", "grant-e" };
                await GrantRolePermissionsAsync(role2, role2Grants);

                await _roleManager.AddToRoleAsync(person, role1);
                await _roleManager.AddToRoleAsync(person, role2);
                await _unitOfWorkManager.Current.SaveChangesAsync();

                var permissions = await _roleManager.GetGrantedPermissionsAsync(person);

                // check granted
                var grantedPermissions = permissions.Select(e => e.Permission).ToList();
                var grantExpectation = role1Grants.Union(role2Grants).ToList();
                grantedPermissions.ShouldBe(grantExpectation, ignoreOrder: true, "User should be granted permissions from both roles");

                await uow.CompleteAsync();
            }
        }

        [Fact]
        public async Task PersonInTwoRolesWithRoleType_ShouldHave_PermissionsFromBothAsync()
        {
            LoginAsHostAdmin();

            using (var uow = _unitOfWorkManager.Begin())
            {
                var person = await CreateTempPersonAsync();

                var roleType1 = await CreateTempRoleTypeAsync();
                var role1 = await CreateTempRoleAsync(roleType1.GetIdentifier());
                var role1Grants = new List<string> { "grant-a", "grant-b", "grant-c" };
                await GrantRolePermissionsAsync(role1, role1Grants);

                var roleType2 = await CreateTempRoleTypeAsync();
                var role2 = await CreateTempRoleAsync(roleType2.GetIdentifier());
                var role2Grants = new List<string> { "grant-c", "grant-d", "grant-e" };
                await GrantRolePermissionsAsync(role2, role2Grants);

                await _roleManager.AddToRoleAsync(person, role1);
                await _roleManager.AddToRoleAsync(person, role2);
                await _unitOfWorkManager.Current.SaveChangesAsync();

                var permissions = await _roleManager.GetGrantedPermissionsAsync(person);

                // check granted
                var grantedPermissions = permissions.Select(e => e.Permission).ToList();
                var grantExpectation = role1Grants.Union(role2Grants).ToList();
                grantedPermissions.ShouldBe(grantExpectation, ignoreOrder: true, "User should be granted permissions from both roles");

                await uow.CompleteAsync();
            }
        }

        [Fact]
        public async Task PersonInScopedRole_ShouldBeGrantedScopedPermissionAsync()
        {
            LoginAsHostAdmin();

            using (var uow = _unitOfWorkManager.Begin())
            {
                var person = await CreateTempPersonAsync();
                var roleType = await CreateTempRoleTypeAsync();

                var scopeParam = new PermissionScopeParameter() { 
                    Name = $"temp param {Guid.NewGuid()}", 
                    AllowGlobalAppointments = true,
                    EntityType = GetEntityTypeId<Site, Guid>()
                };
                await _permissionParamRepository.InsertAsync(scopeParam);
                var roleParam = new RoleTypeScopeParameter { Parameter = scopeParam, RoleType = roleType, IsRequired = true };
                await _roleTypeParamRepository.InsertAsync(roleParam);
                await _unitOfWorkManager.Current.SaveChangesAsync();

                var scopedRole = await CreateTempRoleAsync(roleType.GetIdentifier());

                // add permissions to role
                var scoped_permission_name = "scoped-permission";
                await GrantRolePermissionsAsync(scopedRole, new List<string> { scoped_permission_name });

                await _unitOfWorkManager.Current.SaveChangesAsync();

                await _roleManager.AddToRoleAsync(person, scopedRole);
                await _unitOfWorkManager.Current.SaveChangesAsync();

                var permissions = await _roleManager.GetGrantedPermissionsAsync(person);

                permissions.Count().ShouldBe(1);
                var firstPermission = permissions.Single();
                firstPermission.Permission.ShouldBe(scoped_permission_name);
                firstPermission.Scope.Count().ShouldBe(1);
                var firstScope = firstPermission.Scope.Single();
                firstScope.IsGlobal.ShouldBeFalse();
                firstScope.Values.ShouldBeEmpty();

                await uow.CompleteAsync();
            }
        }

        [Fact]
        public async Task Permission_GrantedViaScopedAndUnscopedRoles_ShouldBeTreatedAsGlobalAsync()
        {
            LoginAsHostAdmin();

            var scoped_permission_name = "scoped-permission";
            Guid? personId = null;

            using (var uow = _unitOfWorkManager.Begin())
            {
                var person = await CreateTempPersonAsync();
                var roleType = await CreateTempRoleTypeAsync();

                var scopeParam = new PermissionScopeParameter()
                {
                    Name = $"temp param {Guid.NewGuid()}",
                    AllowGlobalAppointments = true,
                    EntityType = GetEntityTypeId<Site, Guid>()
                };
                await _permissionParamRepository.InsertAsync(scopeParam);
                var roleParam = new RoleTypeScopeParameter { Parameter = scopeParam, RoleType = roleType, IsRequired = true };
                await _roleTypeParamRepository.InsertAsync(roleParam);
                await _unitOfWorkManager.Current.SaveChangesAsync();
                personId = person.Id;

                var scopedRole = await CreateTempRoleAsync(roleType.GetIdentifier());
                // add permissions to role
                await GrantRolePermissionsAsync(scopedRole, new List<string> { scoped_permission_name });

                var nonScopedRole = await CreateTempRoleAsync();
                await GrantRolePermissionsAsync(nonScopedRole, new List<string> { scoped_permission_name });

                await _unitOfWorkManager.Current.SaveChangesAsync();

                await _roleManager.AddToRoleAsync(person, scopedRole, new Dictionary<string, Roles.Models.IScopeParameterValueModel> {
                    { scopeParam.Name, new ScopeParameterValueModel { IsGlobal = false, Values = new List<Guid> { Guid.NewGuid() } } }
                });
                await _roleManager.AddToRoleAsync(person, nonScopedRole);

                await uow.CompleteAsync();
            }

            using (var uow = _unitOfWorkManager.Begin()) 
            {
                var person = await _personRepository.GetAsync(personId.Value);
                var permissions = await _roleManager.GetGrantedPermissionsAsync(person);

                permissions.Count().ShouldBe(1);
                var firstPermission = permissions.Single();
                firstPermission.Permission.ShouldBe(scoped_permission_name);
                firstPermission.Scope.ShouldBeEmpty();

                await uow.CompleteAsync();
            }
        }

        private EntityTypeIdentifier GetEntityTypeId<T, TId>() where T: Entity<TId>
        {
            var moduleName = typeof(T).GetConfigurableModuleName().NotNullOrWhiteSpace();
            return new EntityTypeIdentifier(moduleName, typeof(T).Name, typeof(T).FullName);
        }

        private async Task GrantRolePermissionsAsync(ShaRole role, IEnumerable<string> grants) 
        {
            var grantsDict = grants.ToDictionary(e => e, e => true);
            await GrantRolePermissionsAsync(role, grantsDict);
        }

        private async Task GrantRolePermissionsAsync(ShaRole role, Dictionary<string, bool> grants) 
        { 
            foreach (var grant in grants)
            {
                await _rolePermissionRepository.InsertAsync(new ShaRolePermission
                {
                    Role = role,
                    Permission = grant.Key,
                    IsGranted = grant.Value,
                });
            }

            await _unitOfWorkManager.Current.SaveChangesAsync();
        }

        private async Task<ShaRole> CreateTempRoleAsync(RoleTypeIdentifier? roleTypeId = null)
        {
            var module = (await _moduleManager.GetOrCreateModuleAsync(SheshaTestModule.ModuleName)).NotNull();

            var role = await _roleManager.CreateRoleAsync(new Roles.Models.CreateRoleInput { 
                Module = module,
                Name = $"temp-role-{Guid.NewGuid()}",
                RoleTypeId = roleTypeId
            });

            await _unitOfWorkManager.Current.SaveChangesAsync();

            return role;
        }

        private async Task<RoleTypeConfig> CreateTempRoleTypeAsync() 
        {
            var module = (await _moduleManager.GetOrCreateModuleAsync(SheshaTestModule.ModuleName)).NotNull();

            var roleType = await _roleTypeManager.CreateItemAsync(new Shesha.ConfigurationItems.Models.CreateItemInput
            {
                Module = module,
                Name = $"temp-role-type-{Guid.NewGuid()}"
            });
            
            await _unitOfWorkManager.Current.SaveChangesAsync();

            return roleType.ForceCastAs<RoleTypeConfig>();
        }

        private async Task<User> CreateTempUserAsync() 
        {
            var userFaker = new Faker<User>()
                .RuleFor(u => u.Name, f => f.Name.FirstName().ClampLength(max: AbpUserBase.MaxNameLength))
                .RuleFor(u => u.Surname, f => f.Name.LastName().ClampLength(max: AbpUserBase.MaxSurnameLength))
                .RuleFor(u => u.UserName, (f, u) => $"{f.Internet.UserName(u.Name, u.Surname)}{f.UniqueIndex}".ClampLength(max: AbpUserBase.MaxUserNameLength))
                .RuleFor(u => u.PhoneNumber, f => f.Phone.PhoneNumber().ClampLength(max: 20))
                .RuleFor(u => u.EmailAddress, (f, u) => f.Internet.Email(u.Name, u.Surname).ClampLength(max: AbpUserBase.MaxEmailAddressLength));

            User? user = null;
            while (user == null) 
            {
                var testUser = userFaker.Generate();
                user = !await (await _userRepository.GetAllAsync()).AnyAsync(e => e.UserName == testUser.UserName)
                    ? testUser
                    : null;
            }

            user.Password = "-";
            await _userRepository.InsertAsync(user);
            
            await _unitOfWorkManager.Current.SaveChangesAsync();

            return user;
        }

        private async Task<Person> CreateTempPersonAsync() 
        {
            var user = await CreateTempUserAsync();

            var person = new Person { 
                User = user,
                FirstName = user.Name,
                LastName = user.Surname,
                MobileNumber1 = user.PhoneNumber,
                EmailAddress1 = user.EmailAddress,
            };
            
            await _personRepository.InsertAsync(person);

            await _unitOfWorkManager.Current.SaveChangesAsync();

            return person;
        }
    }
}
