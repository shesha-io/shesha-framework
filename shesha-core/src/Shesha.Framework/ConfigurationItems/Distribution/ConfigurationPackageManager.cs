using Abp.Collections.Extensions;
using Abp.Dependency;
using Abp.Domain.Repositories;
using Abp.Timing;
using Microsoft.AspNetCore.Http;
using Shesha.ConfigurationItems.Distribution.Exceptions;
using Shesha.ConfigurationItems.Distribution.Models;
using Shesha.Domain;
using Shesha.Dto;
using Shesha.Exceptions;
using Shesha.Extensions;
using Shesha.Reflection;
using Shesha.Services;
using Shesha.Utilities;
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Linq.Dynamic.Core;
using System.Text.RegularExpressions;
using System.Threading.Tasks;

namespace Shesha.ConfigurationItems.Distribution
{
    /// <summary>
    /// Configuration pack manager
    /// </summary>
    public class ConfigurationPackageManager : IConfigurationPackageManager, ITransientDependency
    {
        public const string NoModuleFolder = "[no-module]";

        private readonly IRepository<ConfigurationItem, Guid> _itemsRepository;
        private readonly IStoredFileService _storedFileService;
        private readonly IRepository<ConfigurationPackageImportResult, Guid> _importResultRepository;
        private readonly IConfigurationItemHelper _ciHelper;
        
        public IIocManager IocManager { get; set; } = default!;

        public ConfigurationPackageManager(IRepository<ConfigurationItem, Guid> itemsRepository, IStoredFileService storedFileService, IRepository<ConfigurationPackageImportResult, Guid> importResultRepository, IConfigurationItemHelper ciHelper)
        {
            _itemsRepository = itemsRepository;
            _storedFileService = storedFileService;
            _importResultRepository = importResultRepository;
            _ciHelper = ciHelper;
        }

        /// inheritedDoc
        public async Task PackAsync(ConfigurationItemsExportResult exportResult, Stream stream)
        {
            using (var zip = new ZipArchive(stream, ZipArchiveMode.Create, leaveOpen: true))
            {
                foreach (var item in exportResult.Items)
                {
                    var entry = zip.CreateEntry(item.RelativePath);

                    using (var entryStream = await entry.OpenAsync())
                    {
                        await item.Exporter.WriteItemToJsonAsync(item.ItemData, entryStream);
                    }
                }
            }
            stream.Position = 0;
        }

        /// inheritedDoc
        public async Task<ConfigurationItemsExportResult> PreparePackageAsync(PreparePackageContext context)
        {
            var result = new ConfigurationItemsExportResult();
            foreach (var item in context.Items)
            {
                await ProcessItemExportAsync(item, result, context);
            }
            return result;
        }

        /// inheritedDoc
        public Task<ConfigurationItemsPackage> ReadPackageAsync(Stream stream, ReadPackageContext context)
        {
            var zip = new ZipArchive(stream, ZipArchiveMode.Read);
            var pack = new ConfigurationItemsPackage(zip);

            foreach (var entry in zip.Entries)
            {
                var parts = entry.FullName.Split('\\', '/');

                if (!parts.Any(x => string.IsNullOrEmpty(x)) && (parts.Length == 3 || parts.Length == 4))
                {
                    var containsAppKey = parts.Length == 4;

                    var item = new ConfigurationItemsPackageItem
                    {
                        ModuleName = parts[0],
                        ItemType = parts[1],
                        StreamGetter = () => entry.Open(),
                        FileName = containsAppKey ? parts[3] : parts[2],
                        ApplicationKey = containsAppKey ? parts[2] : null,
                    };

                    var importer = context.GetImporter(item.ItemType);
                    if (importer == null)
                        if (!context.SkipUnsupportedItems)
                            throw new ImporterNotFoundException(item.ItemType);

                    item.Importer = importer;

                    pack.Items.Add(item);
                }
            }

            return Task.FromResult(pack);
        }

        private async Task ProcessItemExportAsync(ConfigurationItem item, ConfigurationItemsExportResult exportResult, PreparePackageContext context)
        {
            var path = GetItemRelativePath(item);
            if (exportResult.Items.Any(i => i.RelativePath == path))
                return;

            var exporter = context.GetExporter(item);
            if (exporter == null)
                throw new ExporterNotFoundException(item.ItemType);

            var canExport = await exporter.CanExportItemAsync(item);
            if (!canExport)
                return;

            var dto = await exporter.ExportItemAsync(item);

            // Folder path is package metadata, not part of the item's content/hash, so it is set here
            // at packaging time rather than inside the shared item exporter (which also feeds
            // SaveToRevisionAsync's ConfigHash). GetFullChain returns leaf -> root, so reverse it;
            // an empty list means the item sits at the module root.
            dto.FolderPath = item.Folder != null
                ? item.Folder.GetFullChain(f => f.Parent).Select(f => f.Name).Reverse().ToList()
                : new List<string>();

            var exportItem = new ConfigurationItemsExportItem
            {
                RelativePath = GetItemRelativePath(item),
                ItemData = dto,
                Exporter = exporter,
            };
            exportResult.Items.Add(exportItem);
            
            dto.Dependencies = new List<ConfigurationItemIdentifierDto>();

            var depsProviders = GetDependenciesProviders(item);
                
            // handle dependencies
            foreach (var depsProvider in depsProviders)
            {
                var dependencies = await depsProvider.GetReferencedItemsAsync(item);
                foreach (var dependency in dependencies)
                {
                    var idDto = new ConfigurationItemIdentifierDto(dependency);
                    dto.Dependencies.AddIfNotContains(idDto);

                    // recursively export dependencies if requested
                    if (context.ExportDependencies)
                    {
                        var query = (await _itemsRepository.GetAllAsync()).OfType(dependency.ItemType).Cast<ConfigurationItem>();

                        var dependencyItem = await query.FindItemByIdAsync(dependency);

                        // todo: write log and include all missing items
                        if (dependencyItem != null)
                            await ProcessItemExportAsync(dependencyItem, exportResult, context);
                    }                    
                }
            }
        }

        private Dictionary<Type, List<IDependenciesProvider>> _dependencyProviders = new Dictionary<Type, List<IDependenciesProvider>>();

        /// <summary>
        /// Get closest registered dependencies provider
        /// </summary>
        /// <param name="item"></param>
        /// <returns></returns>
        private List<IDependenciesProvider> GetDependenciesProviders(ConfigurationItem item)
        {
            var requestedType = item.GetType().StripCastleProxyType();

            if (_dependencyProviders.TryGetValue(requestedType, out var providers))
                return providers;

            return _dependencyProviders[requestedType] = SearchClosestDependenciesProviders(requestedType) ?? new List<IDependenciesProvider>();
        }

        private List<IDependenciesProvider>? SearchClosestDependenciesProviders(Type itemType)
        {
            var type = itemType;
            while (type != null)
            {
                if (type.IsAssignableTo(typeof(ConfigurationItem)))
                {
                    var serviceType = typeof(IDependenciesProvider<>).MakeGenericType(type);
                    var services = IocManager.ResolveAll(serviceType).OfType<IDependenciesProvider>().ToList();
                    if (services.Any())
                        return services;
                }

                type = type.BaseType;
            }
            return null;
        }

        private string GetItemRelativePath(ConfigurationItem item)
        {
            var moduleFolder = item.Module != null
                ? item.Module.Name
                : NoModuleFolder;

            var folder = item.Application != null
                ? Path.Combine(moduleFolder, item.ItemType, item.Application.AppKey)
                : Path.Combine(moduleFolder, item.ItemType);

            return Path.Combine(folder, $"{item.Name.RemovePathIllegalCharacters()}.json");
        }

        private async Task<DistributedConfigurableItemBase> ReadDtoAsync(IConfigurableItemImport importer, Func<Stream> streamGetter)
        {
            using (var jsonStream = streamGetter())
            {
                return await importer.ReadFromJsonAsync(jsonStream);
            }
        }

        public async Task ImportAsync(ConfigurationItemsPackage package, PackageImportContext context)
        {
            async Task updateResultAsync(Action<ImportResult> updateAction)
            {
                if (context.ImportResult == null)
                    return;

                updateAction.Invoke(context.ImportResult);
                await _importResultRepository.UpdateAsync(context.ImportResult);
            }

            try
            {
                var unsupportedItemTypes = package.Items.Where(i => i.Importer == null).Select(i => i.ItemType).Distinct().ToList();
                if (unsupportedItemTypes.Any())
                    throw new NotSupportedException("Following item types are not supported by the import process: " + unsupportedItemTypes.Delimited(", "));

                context.Logger.Info($"Importing package ({package.Items.Count()} items total)");

                var rowNo = 1;
                var totalItems = package.Items.Count();
                var startTime = Clock.Now;
                var groups = package.Items.GroupBy(x => x.ItemType);

                var itemsToImport = new List<ItemToImport>();
                foreach (var group in groups)
                {
                    var mainImporter = group.First().Importer.NotNull();
                    foreach (var item in group)
                    {
                        context.CancellationToken.ThrowIfCancellationRequested();
                        try
                        {
                            var itemDto = await ReadDtoAsync(mainImporter, item.StreamGetter);
                            var shouldImport = context.ShouldImportItem == null || context.ShouldImportItem.Invoke(itemDto);

                            if (shouldImport)
                            {
                                var subtypeImporter = mainImporter.GetSubtypeImporter(itemDto);

                                // read DTO again using correct subtype importer to handle custom properties
                                if (subtypeImporter != mainImporter)
                                    itemDto = await ReadDtoAsync(subtypeImporter, item.StreamGetter);

                                itemsToImport.Add(new ItemToImport(itemDto, subtypeImporter));
                            }
                            else
                                context.Logger.Info($"Item skipped by condition");
                        }
                        catch (Exception e)
                        {
                            context.Logger.Error($"Item import failed", e);
                            throw;
                        }
                    }
                }

                var sortedItems = await SortItemsByDependenciesAsync(itemsToImport);
                foreach (var queueItem in sortedItems)
                {
                    var importer = queueItem.Importer;
                    var item = queueItem.Item;

                    context.CancellationToken.ThrowIfCancellationRequested();

                    try
                    {
                        await importer.ImportItemAsync(item, context);
                    }
                    catch (Exception e)
                    {
                        context.Logger.Error($"Item import failed", e);
                        throw;
                    }

                    var span = (Clock.Now - startTime);
                    var speed = Math.Round(rowNo / (span.TotalSeconds > 0 ? span.TotalSeconds : 1), 2);
                    var estimated = new TimeSpan(span.Ticks / rowNo * totalItems);
                    context.Logger.Info($"processed {rowNo} from {totalItems} ({(double)rowNo / totalItems * 100:0.#}%), estimated time = {estimated.Minutes:D2}:{estimated.Seconds:D2}:{estimated.Milliseconds:D3}, speed = {speed} row/sec");
                    rowNo++;

                    await updateResultAsync(res =>
                    {
                        res.AvgSpeed = Convert.ToDecimal(speed);
                    });
                }

                context.Logger.Info($"Package imported successfully");

                await updateResultAsync(res =>
                {
                    res.IsSuccess = true;
                    res.FinishedOn = Clock.Now;
                });
            }
            catch (Exception e)
            {
                await updateResultAsync(res =>
                {
                    res.IsSuccess = false;
                    res.ErrorMessage = e.FullMessage();
                });

                throw;
            }
        }

        /// inheritedDoc
        public async Task<ConfigurationPackageImportResult> CreateImportResultAsync(Stream packageStream, string fileName)
        {
            var importedFile = await _storedFileService.SaveFileAsync(packageStream, fileName);
            var md5 = FileHelper.GetMD5(packageStream);

            var result = new ConfigurationPackageImportResult
            {
                StartedOn = Clock.Now,
                ImportedFile = importedFile,
                ImportedFileMD5 = md5,
            };
            await _importResultRepository.InsertAsync(result);
            return result;
        }

        public async Task<AnalyzePackageResponse> AnalyzePackageAsync(Stream stream, ReadPackageContext context)
        {
            using var package = await ReadPackageAsync(stream, context);

            var result = new AnalyzePackageResponse();

            foreach (var item in package.Items)
            {
                if (item.Importer == null)
                    continue;

                using (var jsonStream = item.StreamGetter())
                {
                    var srcItemDto = await item.Importer.ReadFromJsonAsync(jsonStream);

                    var dbItem = await _itemsRepository.GetQueryByFullName(srcItemDto.ModuleName, srcItemDto.Name)
                        .FilterByApplication(item.ApplicationKey)
                        .FirstOrDefaultAsync();

                    var isExposed = srcItemDto.BaseModules.Any();
                    var baseModule = isExposed
                        ? srcItemDto.BaseModules.FirstOrDefault()
                        : srcItemDto.ModuleName;
                    var overrideModule = isExposed
                        ? srcItemDto.ModuleName
                        : null;

                    var status = await GetItemStatusAsync(srcItemDto, dbItem, out var description);
                    var itemDto = new AnalyzePackageResponse.PackageItemDto
                    {
                        Id = srcItemDto.Id,
                        Name = srcItemDto.Name,
                        Label = srcItemDto.Label,
                        Description = srcItemDto.Description,
                        //FrontEndApplication = srcItemDto.FrontEndApplication,
                        Type = srcItemDto.ItemType,

                        DateUpdated = srcItemDto.DateUpdated,
                        BaseModule = baseModule.NotNull(),
                        OverrideModule = overrideModule,

                        Status = status,
                        StatusDescription = description,
                    };

                    result.Items.Add(itemDto);
                }
            }

            return result;
        }


        private Task<AnalyzePackageResponse.PackageItemStatus> GetItemStatusAsync(DistributedConfigurableItemBase distributedItem, ConfigurationItem? dbItem, out string? description)
        {
            if (dbItem == null)
            {
                description = null;
                return Task.FromResult(AnalyzePackageResponse.PackageItemStatus.New);
            }
            else
            {
                var revision = dbItem.LatestRevision;

                if (revision != null && !string.IsNullOrWhiteSpace(distributedItem.ConfigHash) && revision.ConfigHash == distributedItem.ConfigHash)
                {
                    description = null;
                    return Task.FromResult(AnalyzePackageResponse.PackageItemStatus.Unchanged);
                }
                else
                {
                    // TODO: check import errors
                    description = null;
                    return Task.FromResult(AnalyzePackageResponse.PackageItemStatus.Updated);
                }
            }
        }

        public async Task MergePackagesAsync(IFormFile[] packages, Stream stream)
        {
            var packageInfos = packages.Select(p =>
            {
                var date = TryGetPackageDate(p.FileName);
                return date.HasValue ? new { Date = date.Value, File = p } : null;
            })
            .WhereNotNull()
            .OrderBy(p => p.Date)
            .ToList();

            using (var tempFolder = new TempFolder())
            {
                foreach (var packageInfo in packageInfos)
                {
                    using (var packageStream = packageInfo.File.OpenReadStream())
                    {
                        using (var zip = new ZipArchive(packageStream, ZipArchiveMode.Read))
                        {
                            await zip.ExtractToDirectoryAsync(tempFolder.Path, overwriteFiles: true);
                        }
                    }
                }

                var files = Directory.GetFiles(tempFolder.Path, "*.*", new EnumerationOptions() { RecurseSubdirectories = true }).ToList();
                using (var zip = new ZipArchive(stream, ZipArchiveMode.Create, leaveOpen: true))
                {
                    foreach (var fileToZip in files)
                    {
                        using (var fileData = new FileStream(fileToZip, FileMode.Open))
                        {
                            var zipFilename = Path.GetRelativePath(tempFolder.Path, fileToZip);
                            var entry = zip.CreateEntry(zipFilename);

                            using (var dstStream = await entry.OpenAsync())
                            {
                                await fileData.CopyToAsync(dstStream);
                            }
                        }
                    }
                }
                stream.Position = 0;
            }
        }

        private DateTime? TryGetPackageDate(string fileName)
        {
            var packageRegex = new Regex(@"[.]*package(?'year'\d{4})(?'month'\d{2})(?'day'\d{2})_(?'hour'\d{2})(?'minute'\d{2})\.shaconfig");
            var match = packageRegex.Match(fileName);

            if (!match.Success)
                return null;

            var version = $"{match.Groups["year"]}{match.Groups["month"]}{match.Groups["day"]}{match.Groups["hour"]}{match.Groups["minute"]}";

            return DateTime.TryParseExact(version, "yyyyMMddHHmm", CultureInfo.InvariantCulture, DateTimeStyles.None, out var date)
                ? date
                : null;
        }

        /// <summary>
        /// Sorts items by their <see cref="DistributedConfigurableItemBase.Dependencies"/> so that
        /// if item A depends on item B, item B is placed before item A.
        /// Dependencies pointing to items outside the provided list are ignored.
        /// Items involved in dependency cycles keep their relative order and are appended at the end.
        /// </summary>
        private async Task<List<ItemToImport>> SortItemsByDependenciesAsync(List<ItemToImport> items)
        {
            static string GetKey(string itemTypeName, string? module, string name) => $"{itemTypeName}:{module}/{name}";

            var itemsByKey = new Dictionary<string, ItemToImport>(StringComparer.OrdinalIgnoreCase);
            var itemTypes = await _ciHelper.GetAvailableItemTypesAsync();
            foreach (var item in items) {
                
                var itemType = itemTypes.FirstOrDefault(e => e.Discriminator == item.Item.ItemType);
                if (itemType == null)
                    throw new NotSupportedException($"Unknown type of configuration item '{item.Item.ItemType}'");

                var itemTypeName = itemType.EntityClassFullName.RightPart('.', ProcessDirection.RightToLeft);

                itemsByKey.TryAdd(GetKey(itemTypeName, item.Item.ModuleName, item.Item.Name), item);
            }                

            var dependents = new Dictionary<ItemToImport, List<ItemToImport>>();
            var pendingDependencies = new Dictionary<ItemToImport, int>();

            
            foreach (var item in items)
            {
                var dependencies = (item.Item.Dependencies ?? new List<ConfigurationItemIdentifierDto>())
                    .Select(d => GetKey(d.ItemTypeName ?? "", d.Module, d.Name))
                    .Where(itemsByKey.ContainsKey)
                    .Select(key => itemsByKey[key])
                    .Where(dep => !ReferenceEquals(dep, item))
                    .Distinct()
                    .ToList();

                pendingDependencies[item] = dependencies.Count;
                foreach (var dependency in dependencies)
                {
                    if (!dependents.TryGetValue(dependency, out var list))
                        dependents[dependency] = list = new List<ItemToImport>();
                    list.Add(item);
                }
            }

            var queue = new Queue<ItemToImport>(items.Where(x => pendingDependencies[x] == 0));
            var result = new List<ItemToImport>(items.Count);

            while (queue.Count > 0)
            {
                var item = queue.Dequeue();
                result.Add(item);

                if (dependents.TryGetValue(item, out var list))
                {
                    foreach (var dependent in list)
                    {
                        if (--pendingDependencies[dependent] == 0)
                            queue.Enqueue(dependent);
                    }
                }
            }

            // dependency cycle: append the remaining items in their original order
            if (result.Count < items.Count)
                result.AddRange(items.Where(x => !result.Contains(x)));

            return result;
        }

        private class ItemToImport
        {
            /// <summary>
            /// Item
            /// </summary>
            public DistributedConfigurableItemBase Item { get; set; }

            /// <summary>
            /// Corresponding importer
            /// </summary>
            public IConfigurableItemImport Importer { get; set; }

            public ItemToImport(DistributedConfigurableItemBase item, IConfigurableItemImport importer)
            {
                Item = item;
                Importer = importer;
            }
        }
    }
}
