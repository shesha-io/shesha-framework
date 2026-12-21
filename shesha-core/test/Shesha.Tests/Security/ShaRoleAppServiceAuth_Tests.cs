using Abp.Application.Services;
using Shesha.Authorization;
using Shesha.Domain.Enums;
using Shesha.ShaRoles;
using Shesha.Utilities;
using Shouldly;
using System.Linq;
using System.Reflection;
using Xunit;

namespace Shesha.Tests.Security
{
    /// <summary>
    /// Tests to verify that ShaRoleAppService has the correct authorization attributes.
    /// </summary>
    public class ShaRoleAppServiceAuth_Tests: AppServiceSecurityTestBase<ShaRoleAppService>
    {
        [Fact]
        public void All_public_methods_should_require_permissions()
        {
            var appServiceType = typeof(ShaRoleAppService);
            var methods = appServiceType.GetMethods(BindingFlags.Public | BindingFlags.Instance /*| BindingFlags.DeclaredOnly*/)
                .Where(m => IsMappedAction(m))
                .ToList();
            var permissionInfo = methods.Select(m => new
            {
                Method = m,
                Auth = AuthHelper.GetAppServiceMethodActualAccess(appServiceType, m),

            }).ToList();

            var unprotected = permissionInfo.Where(e => e.Auth.Access != RefListPermissionedAccess.RequiresPermissions)
                .Select(e => e.Method.Name)
                // filter exclusions
                .Where(e => e != nameof(ShaRoleAppService.IsRoleGrantedAsync))
                .ToList();            

            unprotected.ShouldBeEmpty($"All methods of '{appServiceType.FullName}' should be protected. Unprotected methods: {unprotected.Delimited(", ")}");
        }

        [Fact]
        public void IsRoleGrantedAsync_should_remain_AllowAnonymous()
        {
            var access = AuthHelper.GetAppServiceMethodActualAccess(typeof(ShaRoleAppService), nameof(ShaRoleAppService.IsRoleGrantedAsync));

            access.Access.ShouldBe(RefListPermissionedAccess.AnyAuthenticated);
        }

        private static bool IsMappedAction(MethodInfo method)
        {
            if (method.IsSpecialName || method.IsGenericMethodDefinition)
                return false;

            var attr = method.GetCustomAttribute<RemoteServiceAttribute>(inherit: true);
            return attr is not { IsEnabled: false };
        }
    }
}
