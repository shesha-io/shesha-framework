using Abp.Application.Services.Dto;
using Abp.Domain.Repositories;
using Abp.Runtime.Session;
using Abp.UI;
using Microsoft.AspNetCore.Mvc;
using NHibernate.Linq;
using Shesha.Application.Services.Dto;
using Shesha.Authorization;
using Shesha.Domain;
using Shesha.Extensions;
using Shesha.Reflection;
using Shesha.Roles;
using Shesha.Roles.Models;
using Shesha.ShaRoles.Dto;
using Shesha.Validations;
using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.Linq;
using System.Threading.Tasks;

namespace Shesha.ShaRoles
{
    [SheshaAuthorize(Domain.Enums.RefListPermissionedAccess.RequiresPermissions, PermissionNames.Role_Manage, IsConfigurable = false)]
    public class ShaRoleAppService : SheshaCrudServiceBase<ShaRole, ShaRoleDto, Guid, FilteredPagedAndSortedResultRequestDto, CreateShaRoleDto, ShaRoleDto>, IShaRoleAppService
    {
        private readonly IShaPermissionChecker _shaPermissionChecker;
        private readonly IRepository<ShaRoleAppointedPerson, Guid> _roleAppointmentRepository;
        private readonly IRepository<Person, Guid> _personRepository;

        private readonly IShaRoleManager _roleManager;

        public ShaRoleAppService(
            IRepository<ShaRole, Guid> repository,
            IShaPermissionChecker shaPermissionChecker,
            IRepository<ShaRoleAppointedPerson, Guid> roleAppointmentRepository,
            IRepository<Person, Guid> personRepository,
            IShaRoleManager roleManager
            ) : base(repository)
        {
            _shaPermissionChecker = shaPermissionChecker;
            _roleAppointmentRepository = roleAppointmentRepository;
            _personRepository = personRepository;
            _roleManager = roleManager;
        }

        public override async Task<ShaRoleDto> CreateAsync(CreateShaRoleDto input)
        {
            var formInput = new CreateRoleInput();
            await _roleManager.PrepareCreateInputAsync(input, formInput);
            formInput.RoleTypeId = input.RoleTypeId;

            var role = await _roleManager.CreateRoleAsync(formInput);
            return MapToEntityDto(role);
        }

        public override async Task<ShaRoleDto> UpdateAsync(ShaRoleDto input)
        {
            var role = await Repository.GetAsync(input.Id);

            role.Label = input.Label;
            role.Description = input.Description;
            role.MapPermissions(input.Permissions);

            await _shaPermissionChecker.ClearPermissionsCacheAsync();

            await Repository.UpdateAsync(role);
            await CurrentUnitOfWork.SaveChangesAsync();

            return MapToEntityDto(role);
        }

        public override async Task DeleteAsync(EntityDto<Guid> input)
        {
            var role = await Repository.GetAsync(input.Id);

            await Repository.DeleteAsync(role);
        }

        /// <summary>
        /// Checks if current user is granted for a role.
        /// </summary>
        [HttpGet]
        [SheshaAuthorize(Domain.Enums.RefListPermissionedAccess.AnyAuthenticated)]
        public async Task<bool> IsRoleGrantedAsync(IsRoleGrantedInput input)
        {
            var userId = AbpSession.GetUserId();
            var isGranted = await _roleAppointmentRepository.AnyAsync(a => a.Person != null && a.Person.User != null && a.Person.User.Id == userId && a.Role.Name == input.RoleName);
            return isGranted;
        }

        [HttpGet]
        public async Task<List<RoleScopeParameterModel>> GetAvailableScopeParametersAsync(Guid id)
        {
            var role = await Repository.GetAsync(id);

            var scopeParams = await _roleManager.GetScopeParametersAsync(role);

            return scopeParams;
        }

        /// <summary>
        /// Creates new appointment (Add person to role)
        /// </summary>
        /// <param name="input"></param>
        /// <returns></returns>
        public async Task<EntityDto<Guid>> CreateAppointmentAsync(CreateAppointmentDto input)
        {
            var role = input.RoleId != Guid.Empty ? await Repository.GetAsync(input.RoleId) : null;
            var person = input.PersonId != Guid.Empty ? await _personRepository.GetAsync(input.PersonId) : null;

            var validationResults = new List<ValidationResult>();
            if (role == null)
                validationResults.Add(new ValidationResult("Role not found"));
            if (person == null)
                validationResults.Add(new ValidationResult("Person not found"));            
            validationResults.ThrowValidationExceptionIfAny(L);

            var @params = input.Parameters != null 
                ? input.Parameters.ToDictionary(e => e.Key, e => e.Value as IScopeParameterValueModel)
                : new Dictionary<string, IScopeParameterValueModel>();
            var result = await _roleManager.AddToRoleAsync(person.NotNull(), role.NotNull(), @params);

            if (!result.Succeeded)
                throw new UserFriendlyException(string.Join("; ", result.Errors));

            if (result.ShaRoleAppointment == null)
                throw new UserFriendlyException("Failed to create role appointment");

            return new EntityDto<Guid> { Id = result.ShaRoleAppointment.Id };
        }

        public async Task UpdatePersonAppointmentAsync(UpdatePersonAppointmentDto input)
        {
            var appointment = input.Id != Guid.Empty ? await _roleAppointmentRepository.GetAsync(input.Id) : null;
            var role = input.RoleId != Guid.Empty ? await Repository.GetAsync(input.RoleId) : null;

            var validationResults = new List<ValidationResult>();
            if (appointment == null)
                validationResults.Add(new ValidationResult("Role Appointment not found"));
            if (role == null)
                validationResults.Add(new ValidationResult("Role not found"));
            if (appointment != null && role != null && appointment.Role != role && appointment.Person != null) {
                if (await _roleManager.IsInRoleAsync(appointment.Person, role))
                    validationResults.Add(new ValidationResult($"Person {appointment.Person.FullName} already in the Role {role.Name}"));
            }            
            validationResults.ThrowValidationExceptionIfAny(L);

            var @params = input.Params.ToDictionary(e => e.Key, e => e.Value as IScopeParameterValueModel);
            await _roleManager.UpdatePersonAppointmentAsync(appointment.NotNull(), role.NotNull(), @params);
        }

        public async Task UpdateRoleAppointmentAsync(UpdateRoleAppointmentDto input)
        {
            var appointment = input.Id != Guid.Empty ? await _roleAppointmentRepository.GetAsync(input.Id) : null;
            var person = input.PersonId != Guid.Empty ? await _personRepository.GetAsync(input.PersonId) : null;

            var validationResults = new List<ValidationResult>();
            if (appointment == null)
                validationResults.Add(new ValidationResult("Role Appointment not found"));
            if (person == null)
                validationResults.Add(new ValidationResult("Person not found"));
            if (appointment != null && person != null && appointment.Person != person)
            {
                if (await _roleManager.IsInRoleAsync(person, appointment.Role))
                    validationResults.Add(new ValidationResult($"Person {person.FullName} already in the Role {appointment.Role.Name}"));
            }
            validationResults.ThrowValidationExceptionIfAny(L);

            var @params = input.Params.ToDictionary(e => e.Key, e => e.Value as IScopeParameterValueModel);
            await _roleManager.UpdateRoleAppointmentAsync(appointment.NotNull(), person.NotNull(), @params);
        }

        public async Task DeleteAppointmentAsync(EntityDto<Guid> input)
        {
            var appointment = await _roleAppointmentRepository.GetAsync(input.Id);
            await _roleManager.DeleteAppointmentAsync(appointment);
        }
    }
}