using Shesha.Domain;
using System;
using System.Collections.Generic;

namespace Shesha.Roles.Models
{
    /// <summary>
    /// Information about role granted to the user
    /// </summary>
    public class GrantedRoleInfo
    {
        public ShaRole Role { get; set; }
        public virtual Dictionary<string, ScopeParamValue> Params { get; set; }

        public class ScopeParamValue
        {
            public bool IsGlobal { get; set; }

            public List<Guid> Values { get; set; } = new();
        }
    }    
}
