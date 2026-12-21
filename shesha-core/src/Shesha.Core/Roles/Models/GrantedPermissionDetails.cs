using Shesha.Authorization.Roles;
using System;
using System.Collections.Generic;

namespace Shesha.Roles.Models
{
    /// <summary>
    /// Represents details about permission granted to user
    /// </summary>
    public class GrantedPermissionDetails
    {
        public string Permission { get; set; }
        public List<PermissionScope> Scope { get; set; } = new();
    }

    public class PermissionScope
    {
        public PermissionScopeParameter Parameter { get; set; }
        public string ParameterName { get; set; }
        public bool IsGlobal { get; set; }
        public List<Guid> Values { get; set; }
    }
}
