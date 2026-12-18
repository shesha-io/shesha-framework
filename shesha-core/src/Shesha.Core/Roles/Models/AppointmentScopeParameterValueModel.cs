using System;

namespace Shesha.Roles.Models
{
    public class AppointmentScopeParameterValueModel: ScopeParameterValueModel
    {
        public Guid ParameterId { get; set; }
        public string ParameterName { get; set; }        
    }
}
