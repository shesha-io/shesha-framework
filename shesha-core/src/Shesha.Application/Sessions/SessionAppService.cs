using Abp.Domain.Repositories;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Shesha.Authorization;
using Shesha.AutoMapper.Dto;
using Shesha.Configuration.Runtime;
using Shesha.Domain;
using Shesha.DynamicEntities.ErrorHandler;
using Shesha.Roles;
using Shesha.Roles.Models;
using Shesha.Sessions.Dto;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace Shesha.Sessions
{
    public class SessionAppService : SheshaAppServiceBase, ISessionAppService
    {
        private readonly IRepository<ShaRoleAppointedPerson, Guid> _roleAppointmentRepository;
        private readonly IShaPermissionChecker _permissionChecker;
        private readonly IDynamicEntitiesErrorHandler _dynamicEntitiesErrorHandler;
        private readonly IShaRoleManager _roleManager;
        private readonly IEntityTypeConfigurationStore _entityConfigStore;

        public IHomePageRouter HomePageRouter { get; set; } = new NullHomePageRouter();

        public SessionAppService(
            IRepository<ShaRoleAppointedPerson, Guid> roleAppointmentRepository,
            IShaPermissionChecker permissionChecker,
            IDynamicEntitiesErrorHandler dynamicEntitiesErrorHandler,
            IShaRoleManager roleManager,
            IEntityTypeConfigurationStore entityConfigStore
        )
        {
            _roleAppointmentRepository = roleAppointmentRepository;
            _permissionChecker = permissionChecker;
            _dynamicEntitiesErrorHandler = dynamicEntitiesErrorHandler;
            _roleManager = roleManager;
            _entityConfigStore = entityConfigStore;
        }

        [AllowAnonymous]
        public async Task<GetCurrentLoginInfoOutput> GetCurrentLoginInfoAsync()
        {
            var output = new GetCurrentLoginInfoOutput();

            if (AbpSession.TenantId.HasValue)
            {
                output.Tenant = ObjectMapper.Map<TenantLoginInfoDto>(await GetCurrentTenantAsync());
            }

            if (AbpSession.UserId.HasValue)
            {
                var user = await GetCurrentUserAsync();
                var person = await GetCurrentPersonAsync();

                string homeUrl = await HomePageRouter.GetHomePageUrlAsync(user);

                output.User = new UserLoginInfoDto
                {
                    Id = user.Id,
                    AccountFound = true,
                    UserName = user.UserName,
                    FirstName = user.Name,
                    LastName = user.Surname,
                    FullName = user.FullName,
                    Email = user.EmailAddress,
                    MobileNumber = user.PhoneNumber,
                    GrantedPermissions = await GetGrantedPermissionsAsync(),
                    PersonId = person.Id,
                    HomeUrl = homeUrl,
                    RequireChangePassword = user.RequireChangePassword
                };

                // Send initialization errors only for Application Configurators
                if (await _permissionChecker.IsGrantedAsync(PermissionNames.Application_Configure))
                    output.InitializationErrors = new InitializationErrorsInfoDto()
                    {
                        LastInitialization = _dynamicEntitiesErrorHandler.LastComplete,
                        Errors = _dynamicEntitiesErrorHandler.Exceptions.Select(x => x.Message).ToList(),
                    };
            }

            return output;
        }

        private async Task<List<GrantedPermissionDto>> GetGrantedPermissionsAsync()
        {
            var result = new List<GrantedPermissionDto>();

            if (AbpSession.UserId.HasValue)
            {
                var currentPerson = await GetCurrentPersonAsync();
                if (currentPerson == null)
                    return result;


                var grantedPermissions = await _roleManager.GetGrantedPermissionsAsync(currentPerson);
                foreach (var grantedPermission in grantedPermissions) 
                {
                    result.Add(new GrantedPermissionDto { 
                        Permission = grantedPermission.Permission,
                        PermissionedEntity = GetPermissionedEntitiesLegacy(grantedPermission)
                    });
                }
            }

            return result;
        }
        private List<EntityReferenceDto<string>> GetPermissionedEntitiesLegacy(GrantedPermissionDetails granted) 
        {
            return granted.Scope
                .Where(s => !s.IsGlobal)
                .SelectMany(s => {
                    var entityConfig = s.Parameter.EntityType != null
                        ? _entityConfigStore.GetOrNull(s.Parameter.EntityType.Module, s.Parameter.EntityType.Name)
                        : null;
                    var className = entityConfig?.EntityType?.FullName;

                    return !string.IsNullOrWhiteSpace(className)
                        ? s.Values.Select(v => new EntityReferenceDto<string> { Id = v.ToString(), _className = className }).ToList()
                        : new List<EntityReferenceDto<string>>();
                })
                .ToList();
        }
        
        /// <summary>
        /// Clears permissions cache
        /// </summary>
        [HttpPost]
        public Task ClearPermissionsCacheAsync()
        {
            return _permissionChecker.ClearPermissionsCacheAsync();
        }
    }
}
