using Shesha.ConfigurationItems;
using Shesha.Domain;
using Shesha.Roles.Models;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace Shesha.Roles
{
    /// <summary>
    /// Role manager
    /// </summary>
    public interface IShaRoleManager : IConfigurationItemManager
    {
        /// <summary>
        /// Create role item with role-specific input
        /// </summary>
        Task<ShaRole> CreateRoleAsync(CreateRoleInput input);

        // Assignment

        /// <summary>
        /// Assigns person to the role
        /// </summary>
        /// <param name="person">Person</param>
        /// <param name="role">Role</param>
        /// <param name="parameters">Scope parameters</param>
        /// <returns>ShaRoleResult with added appointment or errors</returns>
        Task<ShaRoleResult<ShaRoleAppointedPerson>> AddToRoleAsync(Person person, ShaRole role, Dictionary<string, IScopeParameterValueModel>? @parameters = null);

        // Removal

        /// <summary>
        /// Removes person from the role
        /// </summary>
        /// <param name="person">Person</param>
        /// <param name="role">Role</param>
        /// <returns>ShaRoleResult with errors</returns>
        Task<ShaRoleResult<ShaRoleAppointedPerson>> RemoveFromRoleAsync(Person person, ShaRole role);
        /// <summary>
        /// Removes person from the role
        /// </summary>
        /// <param name="person">Person</param>
        /// <param name="roles">Roles</param>
        /// <returns>ShaRoleResult with errors</returns>
        Task<ShaRoleResult<ShaRoleAppointedPerson>> RemoveFromRolesAsync(Person person, IEnumerable<ShaRole> roles);

        /// <summary>
        /// Removes appointment
        /// </summary>
        /// <param name="appointment"></param>
        /// <returns>ShaRoleResult with errors</returns>
        Task<ShaRoleResult<ShaRoleAppointedPerson>> DeleteAppointmentAsync(ShaRoleAppointedPerson appointment);

        // Queries (active appointments only)

        /// <summary>
        /// Check if person is in the role
        /// </summary>
        /// <param name="person">Person</param>
        /// <param name="role">Role</param>
        /// <returns></returns>
        Task<bool> IsInRoleAsync(Person person, ShaRole role);
        /// <summary>
        /// Get roles for person
        /// </summary>
        /// <param name="person">Person</param>
        /// <returns></returns>
        Task<IList<ShaRole>> GetRolesForPersonAsync(Person person);
        /// <summary>
        /// Get persons in the role
        /// </summary>
        /// <param name="role">Role</param>
        /// <returns></returns>
        Task<IList<Person>> GetPersonsInRoleAsync(ShaRole role);
        /// <summary>
        /// Get appointments for the person
        /// </summary>
        /// <param name="person">Person</param>
        /// <returns></returns>
        Task<IList<ShaRoleAppointedPerson>> GetAppointmentsAsync(Person person);

        #region scope permissions

        /// <summary>
        /// Get available scope parameters for specified <paramref name="role"/>
        /// </summary>
        /// <param name="role"></param>
        /// <returns></returns>
        Task<List<RoleScopeParameterModel>> GetScopeParametersAsync(ShaRole role);

        /// <summary>
        /// Update values of scope parameters attached to <paramref name="roleAppointment"/>
        /// </summary>
        /// <param name="roleAppointment">Role appointment</param>
        /// <param name="parameters">Scope parameters</param>
        /// <returns></returns>
        Task UpdateScopeParameterValuesAsync(ShaRoleAppointedPerson roleAppointment, Dictionary<string, IScopeParameterValueModel> parameters);

        Task UpdateScopeParameterValueAsync(ShaRoleAppointedPerson roleAppointment, string parameterName, List<Guid> values);
        Task<IScopeParameterValueModel> GetScopeParameterValueAsync(ShaRoleAppointedPerson roleAppointment, string parameterName);

        /// <summary>
        /// Update role appointment
        /// </summary>
        /// <param name="appointment">Appointment to update</param>
        /// <param name="person">Assigned person</param>
        /// <param name="parameters">Scope parameters</param>
        /// <returns></returns>
        Task UpdateRoleAppointmentAsync(ShaRoleAppointedPerson appointment, Person person, Dictionary<string, IScopeParameterValueModel> @parameters);

        /// <summary>
        /// Update person appointment
        /// </summary>
        /// <param name="appointment">Appointment to update</param>
        /// <param name="role">Assigned role</param>
        /// <param name="parameters">Scope parameters</param>
        /// <returns></returns>
        Task UpdatePersonAppointmentAsync(ShaRoleAppointedPerson appointment, ShaRole role, Dictionary<string, IScopeParameterValueModel> @parameters);

        #endregion

        /// <summary>
        /// Get role appointment or null if missing
        /// </summary>
        /// <param name="person"></param>
        /// <param name="role"></param>
        /// <returns></returns>
        Task<ShaRoleAppointedPerson?> GetAppointmentOrNullAsync(Person person, ShaRole role);

        /// <summary>
        /// 
        /// </summary>
        /// <param name="person"></param>
        /// <param name="parameterName"></param>
        /// <param name="value"></param>
        /// <returns></returns>
        Task<List<ShaRoleAppointedPerson>> GetPersonScopeAppointmentsAsync(Person person, string parameterName, Guid value);

        /// <summary>
        /// Get granted permissions
        /// </summary>
        Task<List<GrantedPermissionDetails>> GetGrantedPermissionsAsync(Person person);
    }
}
