using Abp.Domain.Repositories;
using Shesha.Authorization;
using Shesha.Authorization.Roles;
using Shesha.RoleTypes.Dtos;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace Shesha.RoleTypes
{
    [SheshaAuthorize(Domain.Enums.RefListPermissionedAccess.RequiresPermissions, PermissionNames.Application_Configure)]
    public class PermissionScopeParameterAppService : SheshaAppServiceBase
    {
        private readonly IRepository<PermissionScopeParameter, Guid> _parameterRepository;

        public PermissionScopeParameterAppService(IRepository<PermissionScopeParameter, Guid> parameterRepository)
        {
            _parameterRepository = parameterRepository;
        }

        public async Task<List<PermissionScopeParameterDto>> GetAvailableScopeParametersAsync() 
        {
            var parameters = (await _parameterRepository.GetAllAsync())
                .OrderBy(e => e.Name)
                .Select(x => new PermissionScopeParameterDto()
                {
                    Id = x.Id,
                    Name = x.Name,
                    NormalizedName = x.NormalizedName,
                    Description = x.Description,
                    EditFormId = x.EditForm,
                })
                .ToList();

            return parameters;
        }
    }
}
