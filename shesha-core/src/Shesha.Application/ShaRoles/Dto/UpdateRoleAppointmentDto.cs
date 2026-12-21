using System;
using System.Collections.Generic;

namespace Shesha.ShaRoles.Dto
{
    public class UpdateRoleAppointmentDto
    {
        public Guid Id { get; set; }
        public Guid PersonId { get; set; }
        public Dictionary<string, AppointmentParameterValueDto> Params { get; set; } = new();
    }
}