using Abp.Dependency;
using Abp.Domain.Repositories;
using Abp.Domain.Uow;
using Abp.Runtime.Validation;
using Shesha.Authorization;
using Shesha.Authorization.Cache;
using Shesha.Authorization.Roles;
using Shesha.ConfigurationItems;
using Shesha.ConfigurationItems.Models;
using Shesha.Domain;
using Shesha.Extensions;
using Shesha.Reflection;
using Shesha.Roles.Models;
using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Threading.Tasks;

namespace Shesha.Roles
{
    /// <summary>
    /// Role manager
    /// </summary>
    public class ShaRoleManager : ConfigurationItemManager<ShaRole>, IShaRoleManager, ITransientDependency
    {
        private readonly IRepository<ShaRoleAppointedPerson, Guid> _roleAppointedPersonRepo;
        private readonly IRepository<RoleTypeConfig, Guid> _roleTypeRepo;
        private readonly IRepository<RoleTypeScopeParameter, Guid> _roleTypeScopeParamRepo;
        private readonly IRepository<RoleAppointmentParameterValue, Guid> _roleAppParamValueRepo;
        private readonly IRepository<RoleAppointmentParameterStaticValue, Guid> _staticRoleAppParamValueRepo;
        private readonly IRepository<RoleAppointmentParameterGlobal, Guid> _globalRoleAppParamValueRepo;
        private readonly IRepository<ActualRoleAppointmentParamValue, Guid> _appParamValueRepo;
        private readonly IRepository<ActualPermissionsAssignment, string> _permissionAssignmentRepo;
        private readonly ICustomUserPermissionCacheHolder _permissionCacheHolder;
        
        private readonly IUnitOfWorkManager _unitOfWorkManager;

        public ShaRoleManager(
            IRepository<ShaRoleAppointedPerson, Guid> roleAppointedPersonRepo,
            IRepository<RoleTypeConfig, Guid> roleTypeRepo,
            IRepository<RoleTypeScopeParameter, Guid> roleTypeScopeParamRepo,
            IRepository<RoleAppointmentParameterValue, Guid> roleAppParamValueRepo,
            IRepository<RoleAppointmentParameterStaticValue, Guid> staticRoleAppParamValueRepo,
            IRepository<RoleAppointmentParameterGlobal, Guid> globalRoleAppParamValueRepo,
            IRepository<ActualRoleAppointmentParamValue, Guid> appParamValueRepo,
            IRepository<ActualPermissionsAssignment, string> permissionAssignmentRepo,
            ICustomUserPermissionCacheHolder permissionCacheHolder,
            IUnitOfWorkManager unitOfWorkManager
        )
        {
            _roleAppointedPersonRepo = roleAppointedPersonRepo;
            _roleTypeRepo = roleTypeRepo;
            _roleTypeScopeParamRepo = roleTypeScopeParamRepo;
            _roleAppParamValueRepo = roleAppParamValueRepo;
            _staticRoleAppParamValueRepo = staticRoleAppParamValueRepo;
            _globalRoleAppParamValueRepo = globalRoleAppParamValueRepo;
            _appParamValueRepo = appParamValueRepo;
            _permissionAssignmentRepo = permissionAssignmentRepo;
            _permissionCacheHolder = permissionCacheHolder;
            _unitOfWorkManager = unitOfWorkManager;
        }

        [UnitOfWork]
        public virtual async Task<ShaRoleResult<ShaRoleAppointedPerson>> AddToRoleAsync(Person person, ShaRole role)
        {
            var result = await InternalAddToRoleAsync(person, role, new Dictionary<string, IScopeParameterValueModel>());
            if (!result.Succeeded) return result;
            await _unitOfWorkManager.Current.SaveChangesAsync();
            await _permissionCacheHolder.ClearPermissionsCacheAsync(person);
            return result;
        }

        private async Task<IQueryable<ShaRoleAppointedPerson>> QueryAppointmentsAsync(Person person) 
        {
            if (person == null) throw new ArgumentNullException(nameof(person));

            return (await _roleAppointedPersonRepo.GetAllAsync()).Where(a => a.Person == person);
        }

        public async Task<IList<ShaRoleAppointedPerson>> GetAppointmentsAsync(Person person)
        {
            return await (await QueryAppointmentsAsync(person)).ToListAsync();
        }

        private async Task<IQueryable<ShaRoleAppointedPerson>> QueryAppointmentsAsync(ShaRole role)
        {
            if (role == null) throw new ArgumentNullException(nameof(role));

            return (await _roleAppointedPersonRepo.GetAllAsync()).Where(a => a.Role == role);
        }

        public async Task<IList<ShaRole>> GetRolesForPersonAsync(Person person)
        {
            return await (await QueryAppointmentsAsync(person)).Select(a => a.Role).Distinct().ToListAsync();
        }

        public async Task<IList<Person>> GetPersonsInRoleAsync(ShaRole role)
        {
            return await (await QueryAppointmentsAsync(role)).Where(a => a.Person != null).Select(a => a.Person!).Distinct().ToListAsync();
        }

        public async Task<bool> IsInRoleAsync(Person person, ShaRole role)
        {
            return await (await QueryAppointmentsAsync(person)).AnyAsync(a => a.Role == role);
        }

        private async Task<ShaRoleAppointedPerson?> FindAppointmentAsync(Person person, ShaRole role)
        {
            return await (await QueryAppointmentsAsync(person)).FirstOrDefaultAsync(a => a.Role == role);
        }

        private async Task<ShaRoleResult<ShaRoleAppointedPerson>> InternalRemoveFromRoleAsync(Person person, ShaRole role)
        {
            var result = new ShaRoleResult<ShaRoleAppointedPerson>();
            if (person == null) return result.AddError("Person is mandatory");
            if (role == null) return result.AddError("Roles are mandatory");
            if (result.Succeeded == false) return result;

            var appointments = await (await QueryAppointmentsAsync(person)).Where(a => a.Role == role).ToListAsync();
            foreach (var appointment in appointments)
            {
                await _roleAppointedPersonRepo.DeleteAsync(appointment.Id);
            }

            return new ShaRoleResult<ShaRoleAppointedPerson>();
        }

        [UnitOfWork]

        public virtual async Task<ShaRoleResult<ShaRoleAppointedPerson>> RemoveFromRoleAsync(Person person, ShaRole role)
        {
            var result = await InternalRemoveFromRoleAsync(person, role);
            if (!result.Succeeded) return result;
            await _unitOfWorkManager.Current.SaveChangesAsync();
            await _permissionCacheHolder.ClearPermissionsCacheAsync(person);
            return result;
        }

        [UnitOfWork]
        public virtual async Task<ShaRoleResult<ShaRoleAppointedPerson>> RemoveFromRolesAsync(Person person, IEnumerable<ShaRole> roles)
        {
            var result = new ShaRoleResult<ShaRoleAppointedPerson>();
            if (person == null) return result.AddError("Person is mandatory");
            if (roles == null || !roles.Any()) return result.AddError("Roles are mandatory");
            if (result.Succeeded == false) return result;

            foreach (var role in roles)
            {
                result = await InternalRemoveFromRoleAsync(person, role);
                if (result.Succeeded == false) break;
            }

            await _unitOfWorkManager.Current.SaveChangesAsync();
            await _permissionCacheHolder.ClearPermissionsCacheAsync(person);

            return result;
        }

        [UnitOfWork]
        public virtual async Task<ShaRoleResult<ShaRoleAppointedPerson>> DeleteAppointmentAsync(ShaRoleAppointedPerson appointment)
        {
            var result = new ShaRoleResult<ShaRoleAppointedPerson>();
            if (appointment == null) return result.AddError("Appointment is mandatory");
            var person = appointment.Person;
            await _roleAppointedPersonRepo.DeleteAsync(appointment.Id);
            await _unitOfWorkManager.Current.SaveChangesAsync();
            await _permissionCacheHolder.ClearPermissionsCacheAsync(person);
            return result;
        }

        public async Task<ShaRole> CreateRoleAsync(CreateRoleInput input)
        {
            // Convert CreateFormInput to base CreateItemInput and let base class handle common logic
            var baseInput = new CreateItemInput
            {
                Module = input.Module,
                Application = input.Application,
                Folder = input.Folder,
                OrderIndex = input.OrderIndex,
                Name = input.Name,
                Label = input.Label,
                Description = input.Description
            };

            // Create a strongly-typed container for form-specific data
            var roleType = input.RoleTypeId != null
                ? await _roleTypeRepo.GetItemByIdAsync(input.RoleTypeId)
                : null;

            var additionalData = new RoleCreationData
            {
                RoleType = roleType,
            };

            // Use the overload that accepts additional data
            return await base.CreateItemAsync(baseInput, additionalData);
        }

        protected override Task BeforeCreateAsync(ShaRole role, object? additionalData)
        {
            if (additionalData is RoleCreationData data)
            {
                role.RoleType = data.RoleType;
            }
            return Task.CompletedTask;
        }

        #region scope permissions

        public async Task<List<RoleScopeParameterModel>> GetScopeParametersAsync(ShaRole role)
        {
            return await (await QueryRoleParametersAsync(role)).Select(e => new RoleScopeParameterModel
            {
                Id = e.Id,
                Name = e.Parameter.Name,
                NormalizedName = e.Parameter.NormalizedName,
                Description = e.Parameter.Description,
                AllowGlobalAppointments = e.Parameter.AllowGlobalAppointments,
                EntityType = e.Parameter.EntityType,
                EditFormId = e.Parameter.EditForm
            }).ToListAsync();
        }

        public async Task UpdateScopeParameterValuesAsync(ShaRoleAppointedPerson roleAppointment, Dictionary<string, IScopeParameterValueModel> parameters)
        {
            var allDbValues = await (await _roleAppParamValueRepo.GetAllAsync()).Where(e => e.Appointment == roleAppointment).ToListAsync();
            var availableParams = await (await QueryRoleParametersAsync(roleAppointment.Role)).ToListAsync();

            var toDelete = allDbValues.Where(e => !parameters.Keys.Any(v => v == e.Parameter.NormalizedName) || !availableParams.Any(ap => ap.Parameter == e.Parameter)).ToList();
            foreach (var item in toDelete) {
                await _roleAppParamValueRepo.DeleteAsync(item);
                allDbValues.Remove(item);
            }

            var roleType = roleAppointment.Role.RoleType;
            // If the role type was set to null, all orphaned parameters have already been deleted - skip further handling.
            if (roleType == null)
                return;

            foreach (var key in parameters.Keys) 
            {
                var postedValue = parameters[key];
                
                var parameterName = PermissionScopeParameter.NormalizeName(key);
                var param = availableParams.FirstOrDefault(e => e.Parameter.NormalizedName == parameterName);
                if (param == null)
                    continue;

                var dbValues = allDbValues.Where(e => e.Parameter.NormalizedName == parameterName).ToList();

                var staticValues = dbValues.OfType<RoleAppointmentParameterStaticValue>().ToList();
                var isGlobalValues = dbValues.OfType<RoleAppointmentParameterGlobal>().ToList();

                if (postedValue.IsGlobal)
                {
                    if (!param.Parameter.AllowGlobalAppointments)
                        throw new AbpValidationException($"Parameter '{param.Parameter.Name}' doesn't support global appointments");

                    foreach (var item in staticValues)
                        await _roleAppParamValueRepo.DeleteAsync(item);
                    if (!isGlobalValues.Any()) {
                        var globalValue = new RoleAppointmentParameterGlobal { 
                            Appointment = roleAppointment,
                            Parameter = param.Parameter,
                        };
                        await _roleAppParamValueRepo.InsertAsync(globalValue);
                    }
                }
                else { 
                    if (isGlobalValues.Any())
                        foreach(var item in isGlobalValues)
                            await _roleAppParamValueRepo.DeleteAsync(item);

                    var valuesToDelete = staticValues.Where(e => !postedValue.Values.Any(v => v == e.Value)).ToList();
                    foreach(var item in valuesToDelete)
                        await _roleAppParamValueRepo.DeleteAsync(item);

                    foreach (var postedValueItem in postedValue.Values) 
                    {
                        if (!staticValues.Any(e => e.Value == postedValueItem)) 
                        {
                            var newItem = new RoleAppointmentParameterStaticValue {
                                Appointment = roleAppointment,
                                Parameter = param.Parameter,
                                Value = postedValueItem,
                            };
                            await _roleAppParamValueRepo.InsertAsync(newItem);
                            staticValues.Add(newItem);
                        }
                    }
                }
            }
        }

        private async Task<IQueryable<RoleTypeScopeParameter>> QueryRoleParametersAsync(ShaRole role) 
        {
            return role.RoleType != null
                ? (await _roleTypeScopeParamRepo.GetAllAsync()).Where(e => e.RoleType == role.RoleType)
                : Enumerable.Empty<RoleTypeScopeParameter>().AsQueryable();
        }

        public async Task UpdateRoleAppointmentAsync(ShaRoleAppointedPerson appointment, Person person, Dictionary<string, IScopeParameterValueModel> parameters)
        {
            ArgumentNullException.ThrowIfNull(appointment, nameof(appointment));
            ArgumentNullException.ThrowIfNull(person, nameof(person));
            
            appointment.Person = person;
            await _roleAppointedPersonRepo.UpdateAsync(appointment);

            // handle parameters
            await UpdateScopeParameterValuesAsync(appointment, parameters);
        }

        public async Task<ShaRoleResult<ShaRoleAppointedPerson>> AddToRoleAsync(Person person, ShaRole role, Dictionary<string, IScopeParameterValueModel>? parameters = null)
        {
            var result = await InternalAddToRoleAsync(person, role, parameters ?? new());
            if (!result.Succeeded) 
                return result;

            await _unitOfWorkManager.Current.SaveChangesAsync();
            await _permissionCacheHolder.ClearPermissionsCacheAsync(person);
            return result;
        }

        private async Task<ShaRoleResult<ShaRoleAppointedPerson>> InternalAddToRoleAsync(Person person, ShaRole role, Dictionary<string, IScopeParameterValueModel> parameters)
        {
            var result = new ShaRoleResult<ShaRoleAppointedPerson>();
            if (role == null) result.AddError("Role is mandatory");
            if (person == null) result.AddError("Person is mandatory");
            if (result.Succeeded == false) return result;

            // Check existing appointments
            var existingAppointment = person != null && role != null
                ? await FindAppointmentAsync(person, role)
                : null;
            if (existingAppointment != null)
                return result.AddError(existingAppointment, $"Person {person?.FullName} already in the Role {role?.Name}");

            var appointment = new ShaRoleAppointedPerson() { Role = role.NotNull(), Person = person };

            await _roleAppointedPersonRepo.InsertAsync(appointment);

            // handle parameters
            await UpdateScopeParameterValuesAsync(appointment, parameters);

            return result.AddAppointment(appointment);
        }

        public async Task UpdatePersonAppointmentAsync(ShaRoleAppointedPerson appointment, ShaRole role, Dictionary<string, IScopeParameterValueModel> parameters)
        {
            ArgumentNullException.ThrowIfNull(appointment, nameof(appointment));
            ArgumentNullException.ThrowIfNull(role, nameof(role));

            appointment.Role = role;
            await _roleAppointedPersonRepo.UpdateAsync(appointment);

            // handle parameters
            await UpdateScopeParameterValuesAsync(appointment, parameters);
        }

        public async Task UpdateScopeParameterValueAsync(ShaRoleAppointedPerson roleAppointment, string parameterName, List<Guid> values)
        {
            var parameter = await (await QueryRoleParametersAsync(roleAppointment.Role)).FirstOrDefaultAsync(e => e.Parameter.NormalizedName == parameterName);
            if (parameter == null)
                throw new ArgumentException($"Parameter '{parameterName}' not found in role '{roleAppointment.Role.Name}'");

            var globalValues = await (await QueryGlobalParameterValuesAsync(roleAppointment, parameterName)).ToListAsync();
            foreach (var value in globalValues) 
                await _globalRoleAppParamValueRepo.DeleteAsync(value);
           
            var staticValues = await (await QueryStaticParameterValuesAsync(roleAppointment, parameterName)).ToListAsync();
            
            var valuesToDelete = staticValues.Where(e => !values.Any(v => v == e.Value)).ToList();
            foreach (var item in valuesToDelete)
                await _roleAppParamValueRepo.DeleteAsync(item);

            foreach (var value in values)
            {
                if (!staticValues.Any(e => e.Value == value))
                {
                    var newItem = new RoleAppointmentParameterStaticValue
                    {
                        Appointment = roleAppointment,
                        Parameter = parameter.Parameter,
                        Value = value,
                    };
                    await _roleAppParamValueRepo.InsertAsync(newItem);
                    staticValues.Add(newItem);
                }
            }

            await _unitOfWorkManager.Current.SaveChangesAsync();
            
            await ClearPermissionsCacheAsync(roleAppointment);
        }

        private async Task<IQueryable<RoleAppointmentParameterStaticValue>> QueryStaticParameterValuesAsync(ShaRoleAppointment roleAppointment, string parameterName) 
        {
            var query = await _staticRoleAppParamValueRepo.GetAllAsync();
            return query.Where(e => e.Appointment == roleAppointment && e.Parameter.NormalizedName == parameterName);
        }
        private async Task<IQueryable<RoleAppointmentParameterGlobal>> QueryGlobalParameterValuesAsync(ShaRoleAppointment roleAppointment, string parameterName)
        {
            var query = await _globalRoleAppParamValueRepo.GetAllAsync();
            return query.Where(e => e.Appointment == roleAppointment && e.Parameter.NormalizedName == parameterName);
        }

        public async Task<IScopeParameterValueModel> GetScopeParameterValueAsync(ShaRoleAppointedPerson roleAppointment, string parameterName)
        {
            var isGlobal = await (await QueryGlobalParameterValuesAsync(roleAppointment, parameterName)).AnyAsync();
            if (isGlobal)
                return ScopeParameterValueModel.Global();

            var values = await (await QueryStaticParameterValuesAsync(roleAppointment, parameterName)).Select(e => e.Value).ToListAsync();
            return ScopeParameterValueModel.Static(values);
        }

        public async Task<ShaRoleAppointedPerson?> GetAppointmentOrNullAsync(Person person, ShaRole role)
        {
            return await (await _roleAppointedPersonRepo.GetAllAsync()).Where(a => a.Person == person && a.Role == role).FirstOrDefaultAsync();
        }

        public async Task<List<ShaRoleAppointedPerson>> GetPersonScopeAppointmentsAsync(Person person, string parameterName, Guid value)
        {
            var result = await (await _appParamValueRepo.GetAllAsync()).Where(e => e.Person == person && e.ParamNormalizedName == parameterName && (e.IsGlobal || e.Value == value))
                .Select(e => e.Appointment)
                .ToListAsync();

            return result;
        }

        #endregion

        private async Task ClearPermissionsCacheAsync(ShaRoleAppointedPerson appointment)
        {
            await _permissionCacheHolder.ClearPermissionsCacheAsync(appointment.Person);
        }

        public async Task<List<GrantedPermissionDetails>> GetGrantedPermissionsAsync(Person person)
        {
            var grants = await (await _permissionAssignmentRepo.GetAllAsync()).Where(e => e.Person == person).ToListAsync();

            var result = grants.GroupBy(e => e.Permission, (permission, items) =>
            {
                var permissionDetails = new GrantedPermissionDetails { Permission = permission };

                if (items.Any(e => e.Param == null)) 
                {
                    return new GrantedPermissionDetails
                    {
                        Permission = permission,
                        Scope = new List<PermissionScope>()
                    };
                }

                var scope = items.GroupBy(e => e.Param, (parameter, subItems) => {
                    var isGlobal = subItems.Any(e => e.ParamIsGlobal == true);

                    var values = isGlobal
                        ? new List<Guid>()
                        : subItems.Select(e => e.ParamValue).WhereNotNull().ToList();
                    return new PermissionScope { 
                        Parameter = parameter,
                        ParameterNormalizedName = parameter.NormalizedName,
                        IsGlobal = isGlobal,
                        Values = values,
                    };
                }).ToList();
                return new GrantedPermissionDetails { 
                    Permission = permission,
                    Scope = scope
                };
            }).ToList();

            return result;
        }
    }
}
