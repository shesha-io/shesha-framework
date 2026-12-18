using System;
using System.Collections.Generic;

namespace Shesha.ShaRoles.Dto
{
    public class CreateAppointmentDto
    {
        public Guid RoleId { get; set; }
        public Guid PersonId { get; set; }
        public Dictionary<string, AppointmentParameterValueDto>? Parameters { get; set; }
    }    
}