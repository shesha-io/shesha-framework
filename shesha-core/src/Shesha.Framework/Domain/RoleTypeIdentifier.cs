using Shesha.Authorization.Roles;
using System;

namespace Shesha.Domain
{
    /// <summary>
    /// Role type identifier
    /// </summary>
    [Serializable]
    public class RoleTypeIdentifier : ConfigurationItemIdentifier<RoleTypeConfig>, IIdentifierFactory<RoleTypeIdentifier>
    {
        public RoleTypeIdentifier(string? module, string name) : base(module, name)
        {
        }

        public static RoleTypeIdentifier New(string? module, string name)
        {
            return new RoleTypeIdentifier(module, name);
        }
    }
}
