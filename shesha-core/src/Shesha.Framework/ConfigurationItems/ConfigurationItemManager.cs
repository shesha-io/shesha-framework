using Abp;
using Abp.Dependency;
using Abp.Domain.Repositories;
using Abp.Runtime.Session;
using Abp.Timing;
using FluentMigrator.Infrastructure.Extensions;
using Newtonsoft.Json;
using Shesha.ConfigurationItems.Distribution;
using Shesha.ConfigurationItems.Distribution.Exceptions;
using Shesha.ConfigurationItems.Exceptions;
using Shesha.ConfigurationItems.Models;
using Shesha.Domain;
using Shesha.Domain.Attributes;
using Shesha.Domain.Enums;
using Shesha.Dto;
using Shesha.Dto.Interfaces;
using Shesha.Extensions;
using Shesha.Reflection;
using Shesha.Utilities;
using Shesha.Validations;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace Shesha.ConfigurationItems
{
    /// <summary>
    /// Base class of the Configuration Item Manager
    /// </summary>
    public abstract class ConfigurationItemManager<TItem> : AbpServiceBase, IConfigurationItemManager<TItem>
        where TItem : ConfigurationItem, new()
    {
        /// <summary>
        /// Configurable Item type supported by the current manager
        /// </summary>
        public Type ItemType => typeof(TItem);

        private string? _discriminator;
        public string Discriminator => _discriminator ?? (_discriminator = ConfigurationItemHelper.GetDiscriminator(ItemType));
        public IIocResolver IocResolver { get; set; }
        public IRepository<TItem, Guid> Repository { get; set; }
        public IRepository<ConfigurationItemRevision, Guid> RevisionRepository { get; set; }
        public IRepository<Module, Guid> ModuleRepository { get; set; }
        public IRepository<FrontEndApp, Guid> ApplicationRepository { get; set; }
        public IRepository<ConfigurationItemFolder, Guid> FolderRepository { get; set; }        
        public IConfigurationItemHelper ConfigurationItemHelper { get; set; }
        public IModuleHierarchyProvider HierarchyProvider { get; set; }
        public IRepository<ConfigurationItemInheritance, string> InheritanceRepository { get; set; }
        public IAbpSession AbpSession { get; set; } = NullAbpSession.Instance;
        public IConfigurationFrameworkRuntime CfRuntime { get; set; }

        public ConfigurationItemManager()
        {
            LocalizationSourceName = SheshaConsts.LocalizationSourceName;
        }

        protected bool IsApplicationSpecific => typeof(TItem).HasAttribute<ApplicationSpecificAttribute>();

        private async Task<string> GenerateItemDuplicateNameAsync(TItem item)
        {
            // ‘{original file name} – copy’
            var baseName = $"{item.Name} - copy";

            var existingNames = await (await Repository.GetAllAsync())
                .Where(e => e.Name.StartsWith(baseName))
                .Select(e => e.Name)
                .ToListAsync();

            var maxCopyNumber = existingNames.Any()
                ? existingNames.Select(n =>
                    {
                        var suffix = n.Replace(baseName, "").Trim();
                        return string.IsNullOrWhiteSpace(suffix)
                            ? 1
                            : int.TryParse(suffix, out var copyNo)
                                ? copyNo
                                : -1;
                    })
                    .MaxOrDefault(0)
                : 0;
            int? newNumber = maxCopyNumber > 0
                ? maxCopyNumber + 1
                : null;

            return $"{baseName}{newNumber}";
        }

        public virtual async Task<TItem> DuplicateAsync(TItem item)
        {
            var newName = await GenerateItemDuplicateNameAsync(item);
            var duplicate = new TItem
            {
                Module = item.Module,
                Application = item.Application,
                Folder = item.Folder,
                Name = newName,
            };
            await CopyItemPropertiesAsync(item, duplicate);

            duplicate.SurfaceStatus = null;
            duplicate.ExposedFrom = null;
            duplicate.ExposedFromRevision = null;
            duplicate.LatestImportedRevisionId = null;

            duplicate.Normalize();
            await Repository.InsertAsync(duplicate);

            await UnitOfWorkManager.Current.SaveChangesAsync();

            await AfterItemDuplicatedAsync(item, duplicate);

            return duplicate;
        }

        protected virtual Task AfterItemDuplicatedAsync(TItem item, TItem duplicate)
        {
            return Task.CompletedTask;
        }

        protected virtual Task AfterItemExposedAsync(TItem exposedItem)
        {
            return Task.CompletedTask;
        }

        /// <summary>
        /// Copy value of custom properties from <paramref name="source"/> to <paramref name="destination"/>.
        /// Is used in Duplicate and Expose operations
        /// </summary>
        /// <param name="source">Source to copy custom properties from</param>
        /// <param name="destination">Destination to copy custom properties to</param>
        protected virtual Task CopyItemPropertiesAsync(TItem source, TItem destination)
        {
            destination.Label = source.Label;
            destination.Description = source.Description;

            return Task.CompletedTask;
        }

        /// inheritedDoc
        public virtual Task<IConfigurationItemDto> MapToDtoAsync(TItem item)
        {
            var dto = new ConfigurationItemDto
            {
                Id = item.Id,
                Module = item.Module?.Name,
                Name = item.Name,
                Label = item.Label,
                Description = item.Description,
            };
            return Task.FromResult<IConfigurationItemDto>(dto);
        }

        /// inheritedDoc
        public virtual async Task<TItem> ExposeAsync(TItem item, Module module)
        {
            ArgumentNullException.ThrowIfNull(item.Module);

            using (CfRuntime.DisableConfigurationTracking())
            {
                var srcRevision = item.LatestRevision;

                var exposedConfig = new TItem
                {
                    Name = item.Name,
                    Module = module,
                    Application = item.Application,
                    Label = item.Label,
                    Description = item.Description,
                    ExposedFrom = item,
                    ExposedFromRevision = srcRevision,
                    SurfaceStatus = RefListSurfaceStatus.Overridden,
                };
                await CopyItemPropertiesAsync(item, exposedConfig);
                await Repository.InsertAsync(exposedConfig);

                await SaveToRevisionAsync(exposedConfig, revision =>
                {
                    revision.Comments = $"Exposed from {item.Module.Name}";
                });

                item.IsOverriden = true;
                await Repository.UpdateAsync(item);

                await UnitOfWorkManager.Current.SaveChangesAsync();

                await AfterItemExposedAsync(exposedConfig);

                return exposedConfig;
            }
        }

        public async Task<ConfigurationItem> DuplicateAsync(ConfigurationItem item)
        {
            return await DuplicateAsync((TItem)item);
        }

        public async Task<IConfigurationItemDto> MapToDtoAsync(ConfigurationItem item)
        {
            return await MapToDtoAsync((TItem)item);
        }

        public async Task<ConfigurationItem> ExposeAsync(ConfigurationItem item, Module module)
        {
            if (await ItemExistsAsync(item.Name, module, item.Application))
                throw new ArgumentException($"{item.GetFriendlyClassName()} '{item.Name}' already exists in module '{module.Name}'");

            return await ExposeAsync((TItem)item, module);
        }

        public async Task<ConfigurationItemInheritance?> GetActualInheritanceOrNullAsync(string module, string name, string? appKey)
        {
            var appKeys = new List<string?>();
            if (IsApplicationSpecific && !string.IsNullOrWhiteSpace(appKey))
                appKeys.Add(appKey);

            // default for non-application-specific and fallback for application-specific
            appKeys.Add(null);

            var baseQuery = (await InheritanceRepository.GetAllAsync()).Where(e => e.ItemType == Discriminator && e.ModuleName == module && e.Name == name);
            foreach (var currentAppKey in appKeys)
            {
                var result = await baseQuery.Where(e => e.AppKey == currentAppKey)
                    .OrderBy(e => e.ModuleLevel)
                    .FirstOrDefaultAsync();
                if (result != null)
                    return result;
            }
            return null;
        }

        public async Task<ConfigurationItem> ResolveItemAsync(string module, string name, string? appKey)
        {
            var actualItem = await GetActualInheritanceOrNullAsync(module, name, appKey);

            if (actualItem == null)
                throw new ConfigurationItemNotFoundException(Discriminator, module, name, appKey);

            return await GetAsync(actualItem.ItemId);
        }

        public virtual async Task<TItem> CreateItemAsync(CreateItemInput input, object? additionalData = null)
        {
            var application = IsApplicationSpecific ? input.Application : null;

            var validationResults = new ValidationResults();

            var itemType = typeof(TItem).GetFriendlyClassName();
            if (!IsApplicationSpecific && input.Application != null)
                validationResults.Add($"Application is not supported for '{itemType}' because it is not application-specific");

            var alreadyExist = await (await Repository.GetAllAsync()).Where(f => f.Module == input.Module && f.Application == application && f.Name == input.Name).AnyAsync();
            if (alreadyExist)
            {
                var fullName = input.Module != null ? $"{input.Module.Name}/{input.Name}" : input.Name;
                validationResults.Add(
                    application != null
                        ? $"{itemType} `{fullName}` already exists in application `{application.Name}`"
                        : $"{itemType} `{fullName}` already exists");
            }

            validationResults.ThrowValidationExceptionIfAny(L);

            var item = new TItem
            {
                Name = input.Name,
                Module = input.Module,
                Application = application,
                Folder = input.Folder,
            };
            item.Origin = item;
            item.Description = input.Description;
            item.Label = input.Label;
            item.Normalize();

            await BeforeCreateAsync(item, additionalData);

            await Repository.InsertAsync(item);

            await UnitOfWorkManager.Current.SaveChangesAsync();

            return item;
        }

        /// <summary>
        /// Prepare newly created item
        /// </summary>
        /// <param name="item">The newly created item</param>
        /// <param name="additionalData">Additional data required for specialized item creation</param>
        /// <returns></returns>
        protected virtual Task BeforeCreateAsync(TItem item, object? additionalData)
        {
            // By default, call the simpler overload
            return Task.CompletedTask;
        }

        async Task<ConfigurationItem> IConfigurationItemManager.CreateItemAsync(CreateItemInput input)
        {
            return await CreateItemAsync(input);
        }

        /// <summary>
        /// Checks existence of item with name <paramref name="name"/> in a module <paramref name="module"/>
        /// </summary>
        /// <param name="name">Item name</param>
        /// <param name="module">Module</param>
        /// <param name="application">Front-end application</param>
        /// <returns></returns>
        public async Task<bool> ItemExistsAsync(string name, Module module, FrontEndApp? application)
        {
            return await (await Repository.GetAllAsync()).AnyAsync(e => e.Name == name && e.Module == module && e.Application == application);
        }

        protected Task CopyRevisionPropertiesBaseAsync(ConfigurationItemRevision srcRevision, ConfigurationItemRevision dstRevision)
        {
            dstRevision.Comments = srcRevision.Comments;
            dstRevision.ConfigHash = srcRevision.ConfigHash;

            return Task.CompletedTask;
        }

        public virtual Task<bool> CurrentUserHasAccessToAsync(string module, string name)
        {
            return Task.FromResult(true);
        }

        public virtual Task<string> GetCacheMD5Async(IConfigurationItemDto dto)
        {
            var json = JsonConvert.SerializeObject(dto);
            var md5 = json.ToMd5Fingerprint();
            return Task.FromResult(md5);
        }

        public async Task<ConfigurationItem> GetAsync(Guid id)
        {
            return await Repository.GetAsync(id);
        }

        /// <summary>
        /// Find configuration item by pair: module and name. Returns null if not found
        /// </summary>
        /// <param name="module">Module name</param>
        /// <param name="name">Item name</param>
        public async Task<ConfigurationItem?> FindAsync(string module, string name) 
        {
            return await Repository.GetQueryByFullName(module, name).FirstOrDefaultAsync();
        }

        /// <summary>
        /// Get configuration item by pair: module and name
        /// </summary>
        /// <param name="module">Module name</param>
        /// <param name="name">Item name</param>
        public async Task<ConfigurationItem> GetAsync(string module, string name)
        {
            var item = await FindAsync(module, name);
            if (item == null)
            {
                var itemType = ConfigurationItemHelper.GetDiscriminator(typeof(TItem));
                throw new ConfigurationItemNotFoundException(itemType, module, name, null);
            }

            return item;
        }

        /// <summary>
        /// Dump current state of the configuration item to a revision
        /// </summary>
        public async Task<ConfigurationItemRevision> SaveToRevisionAsync(ConfigurationItem item, Action<ConfigurationItemRevision>? revisionCustomizer = null)
        {
            var exporter = IocResolver.GetItemExporter(ItemType);
            if (exporter == null)
                throw new ExporterNotFoundException(item.ItemType);

            var json = await exporter.ExportItemToJsonAsync(item);
            var configHash = json.ToMd5Fingerprint();

            var latestRevision = item.LatestRevision;
            if (latestRevision != null && latestRevision.ConfigHash == configHash)
                return latestRevision;

            var isNewRevision = NewRevisionRequired(item);
            var revision = isNewRevision
                ? item.MakeNewRevision(ConfigurationItemRevisionCreationMethod.Manual)
                : latestRevision.NotNull();

            revision.ConfigurationJson = json;
            revision.ConfigHash = configHash;

            revisionCustomizer?.Invoke(revision);

            if (isNewRevision)
                await RevisionRepository.InsertAsync(revision);
            else
                await RevisionRepository.UpdateAsync(revision);

            return revision;
        }
        private bool NewRevisionRequired(ConfigurationItem configurationItem)
        {
            /*
            A new version should automatically be created whenever one of the following occurs:
            1.	a new configuration item is imported from a package, 
            2.	a configuration change is made more than 15 minutes after the last recorded change
            3.	a configuration change is made by a user which is different from the user who made the previous configuration change, regardless of the time since the last change.
             */
            var newRevisionRequired = configurationItem.LatestRevision == null ||
                configurationItem.LatestRevision.CreationTime < Clock.Now.AddMinutes(-15) ||
                configurationItem.LatestRevision.CreatorUserId != AbpSession.UserId;
            return newRevisionRequired;
        }

        public async Task RestoreRevisionAsync(ConfigurationItem item, ConfigurationItemRevision revision)
        {
            item.Module?.EnsureEditable();

            if (revision == item.LatestRevision)
                return;

            var importer = IocResolver.GetItemImporter(ItemType);
            if (importer == null)
                throw new ImporterNotFoundException(revision.ConfigurationItem.ItemType);

            var distributedItem = await importer.ReadFromJsonAsync(revision.ConfigurationJson);

            await importer.ImportItemAsync(distributedItem, new PackageImportContext() { RevisionCreationMethod = ConfigurationItemRevisionCreationMethod.ManualRestore }, item);
        }

        public virtual Task<string> GetBackwardCompatibleModuleNameAsync(string name)
        {
            return Task.FromResult(string.Empty);
        }

        public async Task PrepareCreateInputAsync<T>(ICreateConfigurationItemRequest request, T input) where T : CreateItemInput
        {
            input.Module = await ModuleRepository.GetAsync(request.ModuleId);
            input.Module.EnsureEditable();

            input.Application = request.FrontEndAppId != null
                ? await ApplicationRepository.GetAsync(request.FrontEndAppId.Value)
                : null;

            input.Folder = request.FolderId != null
                ? await FolderRepository.GetAsync(request.FolderId.Value)
                : null;

            input.Name = request.Name;
            input.Description = request.Description;
            input.Label = request.Label;
        }
    }
}