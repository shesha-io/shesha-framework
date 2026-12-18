using Abp.Authorization;
using Abp.Runtime.Security;
using Abp.Runtime.Session;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Shesha.Authorization.Dtos;
using Shesha.Authorization.Users;
using Shesha.Reflection;
using Shesha.Services;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using System.Threading.Tasks;

namespace Shesha.Authorization
{
    public static class AuthHelper
    {
        /// <summary>
        /// Checks if the current user has at least one of the specified permissions
        /// </summary>
        /// <param name="httpContext"></param>
        /// <param name="permissionNames"></param>
        /// <returns></returns>
        public static async Task<bool> AnyPermissionGrantedAsync(this HttpContext httpContext, params string[] permissionNames)
        {
            var result = await httpContext.AuthenticateAsync("JwtBearer");
            if (!result.Succeeded)
                return false;

            var principal = result.Principal;
            if (principal == null)
                return false;

            var userIdClaim = principal.Claims.FirstOrDefault(c => c.Type == AbpClaimTypes.UserId);
            if (userIdClaim == null || !Int64.TryParse(userIdClaim.Value, out var userId))
                return false;

            AuthenticationProperties props = result.Properties;

            var userManager = StaticContext.IocManager.Resolve<UserManager>();
            var user = await userManager.GetUserByIdAsync(userId);

            if (user == null)
                return false;

            var session = StaticContext.IocManager.Resolve<IAbpSession>();
            var isGranted = false;
            using (session.Use(user.TenantId, user.Id))
            {
                var permissionChecker = StaticContext.IocManager.Resolve<IPermissionChecker>();
                if (permissionChecker == null)
                    return false;

                foreach (var permissionName in permissionNames)
                {
                    isGranted = await permissionChecker.IsGrantedAsync(permissionName);
                    if (isGranted)
                        break;
                }
            }

            return isGranted;
        }

        public static AppServiceAccessInfo GetAppServiceAccess(Type service)
        {
            var result = new AppServiceAccessInfo { 
                IsHardCoded = false,
                Access = Domain.Enums.RefListPermissionedAccess.Inherited,
                Permissions = new List<string>(),
            };
            
            var shaAttr = service.GetCustomAttribute<SheshaAuthorizeAttribute>(true);
            if (shaAttr != null)
            {
                result.Access = shaAttr.Access;
                if (shaAttr.Access == Domain.Enums.RefListPermissionedAccess.RequiresPermissions)
                {
                    result.Access = shaAttr.Permissions.Any()
                        ? Domain.Enums.RefListPermissionedAccess.RequiresPermissions
                        : Domain.Enums.RefListPermissionedAccess.AnyAuthenticated;
                    result.Permissions = shaAttr.Permissions.ToList();
                }
                result.IsHardCoded = !shaAttr.IsConfigurable;
            }
            if (service.HasAttribute<AllowAnonymousAttribute>(true) || service.HasAttribute<AbpAllowAnonymousAttribute>(true))
            {
                result.Access = Domain.Enums.RefListPermissionedAccess.AllowAnonymous;
                result.IsHardCoded = true;
            }
            return result;
        }

        public static AppServiceAccessInfo GetAppServiceMethodAccess(Type service, MethodInfo methodInfo) 
        {
            var parentInfo = GetAppServiceAccess(service);

            var result = new AppServiceAccessInfo
            {
                IsHardCoded = parentInfo.IsHardCoded,
                Access = Domain.Enums.RefListPermissionedAccess.Inherited,
                Permissions = new List<string>(),
            };

            var shaAttr = methodInfo.GetCustomAttribute<SheshaAuthorizeAttribute>(true);
            if (shaAttr != null)
            {
                result.Access = shaAttr.Access;
                if (shaAttr.Access == Domain.Enums.RefListPermissionedAccess.RequiresPermissions)
                {
                    result.Access = shaAttr.Permissions.Any()
                        ? Domain.Enums.RefListPermissionedAccess.RequiresPermissions
                        : Domain.Enums.RefListPermissionedAccess.AnyAuthenticated;
                    result.Permissions = shaAttr.Permissions.ToList();
                }
                result.IsHardCoded = !shaAttr.IsConfigurable;
            }
            if (methodInfo.HasAttribute<AllowAnonymousAttribute>(true) || methodInfo.HasAttribute<AbpAllowAnonymousAttribute>(true))
            {
                result.Access = Domain.Enums.RefListPermissionedAccess.AllowAnonymous;
                result.IsHardCoded = true;
            }

            return result;
        }

        public static AppServiceAccessInfo GetAppServiceMethodAccess(Type service, string methodName)
        {
            var methodInfo = service.GetMethod(methodName, BindingFlags.Public | BindingFlags.Instance);
            if (methodInfo == null)
                throw new ArgumentException($"Method '{methodName}' not found in class '{service.FullName}'", nameof(methodName));

            return GetAppServiceMethodAccess(service, methodInfo);
        }

        public static AppServiceAccessInfo GetAppServiceMethodActualAccess(Type service, MethodInfo methodInfo) 
        {
            var methodAccess = GetAppServiceMethodAccess(service, methodInfo);
            return methodAccess.Access == Domain.Enums.RefListPermissionedAccess.Inherited
                ? GetAppServiceAccess(service)
                : methodAccess;
        }

        public static AppServiceAccessInfo GetAppServiceMethodActualAccess(Type service, string methodName)
        {
            var methodInfo = service.GetMethod(methodName, BindingFlags.Public | BindingFlags.Instance);
            if (methodInfo == null)
                throw new ArgumentException($"Method '{methodName}' not found in class '{service.FullName}'", nameof(methodName));
            return GetAppServiceMethodActualAccess(service, methodInfo);
        }
    }
}
