using Abp.Dependency;
using Abp.Runtime.Caching;
using Shesha.Authorization.Dtos;
using Shesha.Cache;
using System;
using System.Threading.Tasks;

namespace Shesha.Authorization.Cache
{

    public class CustomUserPermissionCacheHolder : CacheHolder<string, CustomUserPermissionCacheItem>, ICustomUserPermissionCacheHolder, ISingletonDependency
    {
        public CustomUserPermissionCacheHolder(ICacheManager cacheManager) : base(CustomUserPermissionCacheItem.CacheStoreName, cacheManager)
        {
        }

        /// <summary>
        /// Returns cache key that is used to store permissions of the user
        /// </summary>
        /// <param name="userId">Id of the user</param>
        /// <param name="tenantId">Tenant Id</param>
        /// <param name="paramName"></param>
        /// <param name="paramValue"></param>
        /// <returns></returns>
        public static string GetPermissionsCacheKey(long userId, int? tenantId, string? paramName = null, Guid? paramValue = null)
        {
            var result = userId + "@" + (tenantId ?? 0);

            return !string.IsNullOrWhiteSpace(paramName) && paramValue != null
                ? $"{result}#{paramName}:{paramValue}"
                : result;
        }

        public async Task ClearPermissionsCacheForUserAsync(long userId, int? tenantId)
        {
            var cacheKey = GetPermissionsCacheKey(userId, tenantId);
            await Cache.RemoveAsync(cacheKey);
        }
    }
}
