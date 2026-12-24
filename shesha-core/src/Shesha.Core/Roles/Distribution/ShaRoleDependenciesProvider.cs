using Shesha.ConfigurationItems;
using Shesha.Domain;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace Shesha.Roles.Distribution
{
    public class ShaRoleDependenciesProvider : DependenciesProvider<ShaRole>
    {
        public override Task<IList<ConfigurationItemIdentifier>> GetReferencedItemsTypedAsync(ShaRole item)
        {
            var result = new List<ConfigurationItemIdentifier> { };

            if (item.RoleType != null)
                result.Add(item.RoleType.GetIdentifier());

            return Task.FromResult<IList<ConfigurationItemIdentifier>>(result);
        }
    }
}
