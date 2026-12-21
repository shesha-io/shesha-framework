using Shesha.Authorization.Dtos;
using Shesha.Cache;
using System.Threading.Tasks;

namespace Shesha.Authorization.Cache
{
    public interface ICustomUserPermissionCacheHolder : ICacheHolder<string, CustomUserPermissionCacheItem>
    {
        Task ClearPermissionsCacheForUserAsync(long userId, int? tenantId);
    }
}
