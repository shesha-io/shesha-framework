using Newtonsoft.Json;
using Shesha.Roles.Models;
using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Shesha.ShaRoles.Dto
{
    public class AppointmentParameterValueDto: IScopeParameterValueModel
    {
        [JsonProperty("is_global")]
        [JsonPropertyName("is_global")]
        public bool IsGlobal { get; set; }
        
        [JsonProperty("values")]
        [JsonPropertyName("values")]
        public List<Guid> Values { get; set; } = new();
    }
}
