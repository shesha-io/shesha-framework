using Shesha.Authorization.Roles;
using System;

namespace Shesha.Domain
{
    /// <summary>
    /// PermissionScopeParameter identifier
    /// </summary>
    [Serializable]
    public class PermissionScopeParameterIdentifier : ConfigurationItemIdentifier<PermissionScopeParameter>, IIdentifierFactory<PermissionScopeParameterIdentifier>
    {
        public PermissionScopeParameterIdentifier(string? module, string name) : base(module, name)
        {
        }

        public static PermissionScopeParameterIdentifier New(string? module, string name)
        {
            return new PermissionScopeParameterIdentifier(module, name);
        }
    }
}
