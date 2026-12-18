using Abp.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Shesha.Authorization;
using System.Reflection;

namespace Shesha.Tests.Security
{
    /// <summary>
    /// Base class of app service security test
    /// </summary>
    public class AppServiceSecurityTestBase<T> where T : ApplicationService
    {
        protected static SheshaAuthorizeAttribute? GetMethodSheshaAuthorize(string methodName)
        {
            var method = typeof(T).GetMethod(methodName, BindingFlags.Public | BindingFlags.Instance);
            return method?.GetCustomAttribute<SheshaAuthorizeAttribute>();
        }

        protected static AllowAnonymousAttribute? GetMethodAllowAnonymous(string methodName)
        {
            var method = typeof(T).GetMethod(methodName, BindingFlags.Public | BindingFlags.Instance);
            return method?.GetCustomAttribute<AllowAnonymousAttribute>();
        }
    }
}
