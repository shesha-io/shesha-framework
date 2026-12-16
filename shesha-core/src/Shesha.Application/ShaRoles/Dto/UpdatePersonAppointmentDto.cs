using System;
using System.Collections.Generic;

namespace Shesha.ShaRoles.Dto
{
    public class UpdatePersonAppointmentDto
    {
        public Guid Id { get; set; }
        public Guid RoleId { get; set; }
        public Dictionary<string, AppointmentParameterValueDto> Params { get; set; } = new();
    }
}