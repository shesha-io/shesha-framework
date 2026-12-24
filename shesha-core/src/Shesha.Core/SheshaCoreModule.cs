using Abp.Dependency;
using Abp.Modules;
using Abp.Reflection.Extensions;
using Abp.Timing;
using Abp.Zero;
using Abp.Zero.Configuration;
using Castle.MicroKernel.Registration;
using FluentValidation;
using Shesha.Authorization;
using Shesha.Authorization.Roles;
using Shesha.Authorization.Users;
using Shesha.ConfigurationItems;
using Shesha.Domain;
using Shesha.DynamicEntities.Distribution;
using Shesha.Localization;
using Shesha.Modules;
using Shesha.MultiTenancy;
using Shesha.PermissionScopeParameters;
using Shesha.PermissionScopeParameters.Distribution;
using Shesha.Roles;
using Shesha.Roles.Distribution;
using Shesha.Timing;

namespace Shesha
{
    [DependsOn(typeof(AbpZeroCoreModule),
        typeof(SheshaFrameworkModule))]
    public class SheshaCoreModule : SheshaSubModule<SheshaFrameworkModule>
    {
        public override void PreInitialize()
        {
            IocManager.IocContainer.Register(
                Component.For<ICustomPermissionChecker>().Forward<ShaCustomPermissionChecker>().ImplementedBy<ShaCustomPermissionChecker>().LifestyleTransient()
            );

            IocManager.Register<IValidator<Person>, PersonValidator>();

            Configuration.Auditing.IsEnabledForAnonymousUsers = true;

            // Declare entity types
            Configuration.Modules.Zero().EntityTypes.Tenant = typeof(Tenant);
            Configuration.Modules.Zero().EntityTypes.Role = typeof(Role);
            Configuration.Modules.Zero().EntityTypes.User = typeof(User);

            SheshaLocalizationConfigurer.Configure(Configuration.Localization);

            // Enable this line to create a multi-tenant application.
            Configuration.MultiTenancy.IsEnabled = SheshaConsts.MultiTenancyEnabled;
        }

        public override void Initialize()
        {
            IocManager.Register<IDependenciesProvider<ShaRole>, ShaRoleDependenciesProvider>(DependencyLifeStyle.Transient);
            IocManager.Register<IDependenciesProvider<RoleTypeConfig>, RoleTypeDependenciesProvider>(DependencyLifeStyle.Transient);

            IocManager
                .RegisterConfigurableItemManager<ShaRole, IShaRoleManager, ShaRoleManager>()
                .RegisterConfigurableItemExport<ShaRole, IShaRoleExport, ShaRoleExport>()
                .RegisterConfigurableItemImport<ShaRole, IShaRoleImport, ShaRoleImport>()

                .RegisterConfigurableItemManager<PermissionScopeParameter, IPermissionScopeParameterManager, PermissionScopeParameterManager>()
                .RegisterConfigurableItemExport<PermissionScopeParameter, IPermissionScopeParameterExport, PermissionScopeParameterExport>()
                .RegisterConfigurableItemImport<PermissionScopeParameter, IPermissionScopeParameterImport, PermissionScopeParameterImport>()

                .RegisterConfigurableItemManager<RoleTypeConfig, IShaRoleTypeManager, ShaRoleTypeManager>()
                .RegisterConfigurableItemExport<RoleTypeConfig, IRoleTypeExport, RoleTypeExport>()
                .RegisterConfigurableItemImport<RoleTypeConfig, IRoleTypeImport, RoleTypeImport>();            

            IocManager.RegisterAssemblyByConvention(typeof(SheshaCoreModule).GetAssembly());
        }

        public override void PostInitialize()
        {
            IocManager.Resolve<AppTimes>().StartupTime = Clock.Now;

            //SeedHelper.SeedHostDb(IocManager);
        }
    }
}
