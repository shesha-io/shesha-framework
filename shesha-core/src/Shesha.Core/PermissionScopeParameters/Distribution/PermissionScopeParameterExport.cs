using Abp.Dependency;
using Abp.Domain.Repositories;
using Shesha.Authorization.Roles;
using Shesha.ConfigurationItems.Distribution;
using Shesha.Domain;
using Shesha.Extensions;
using Shesha.PermissionScopeParameters.Distribution.Dto;
using System;
using System.Linq;
using System.Threading.Tasks;
using static Shesha.PermissionScopeParameters.Distribution.Dto.DistributedPermissionScopeParameter;

namespace Shesha.PermissionScopeParameters.Distribution
{
    /// inheritedDoc
    public class PermissionScopeParameterExport : ConfigurableItemExportBase<PermissionScopeParameter, DistributedPermissionScopeParameter>, IPermissionScopeParameterExport, ITransientDependency
    {
        private readonly IRepository<ScopeParameterDataFilter, Guid> _dataFilterRepo;

        public string ItemType => PermissionScopeParameter.ItemTypeName;

        public PermissionScopeParameterExport(IRepository<ScopeParameterDataFilter, Guid> dataFilterRepo)
        {
            _dataFilterRepo = dataFilterRepo;
        }

        protected override async Task MapCustomPropsAsync(PermissionScopeParameter item, DistributedPermissionScopeParameter result)
        {
            result.AllowGlobalAppointments = item.AllowGlobalAppointments;
            result.EntityType = item.EntityType;
            result.EditForm = item.EditForm;
            
            result.DataFilters = await (await _dataFilterRepo.GetAllAsync())
                .Where(e => e.Parameter == item)
                .Select(e => new DataFilter { EntityType = e.EntityType, Expression = e.Expression })
                .ToListAsync();
        }
    }
}