using Shesha.Authorization.Roles;
using System;
using System.Collections.Generic;
using System.Linq;

namespace Shesha.Roles.Models
{
    /// <summary>
    /// Represents details about permission granted to user
    /// </summary>
    public class GrantedPermissionDetails
    {
        public string Permission { get; set; }
        public List<PermissionScope> Scope { get; set; } = new();

        public bool Includes(string parameterNormalizedName, Guid value) 
        {
            if (!Scope.Any())
                return true;

            return Scope.Any(s => s.ParameterNormalizedName == parameterNormalizedName && (
                s.Values.Contains(value) || s.IsGlobal
            ));
        }
    }

    public class PermissionScope
    {
        public PermissionScopeParameter Parameter { get; set; }
        public string ParameterNormalizedName { get; set; }
        public bool IsGlobal { get; set; }
        public List<Guid> Values { get; set; }
    }
}
