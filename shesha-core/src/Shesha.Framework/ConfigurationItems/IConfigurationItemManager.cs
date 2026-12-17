using Shesha.ConfigurationItems.Exceptions;
using Shesha.ConfigurationItems.Models;
using Shesha.Domain;
using Shesha.Dto.Interfaces;
using System;
using System.Threading.Tasks;

namespace Shesha.ConfigurationItems
{
    /// <summary>
    /// Interface of the Configuration Item Manager
    /// </summary>
    public interface IConfigurationItemManager<TItem> : IConfigurationItemManager where TItem : ConfigurationItem
    {
        /// <summary>
        /// Map item to details DTO
        /// </summary>
        Task<IConfigurationItemDto> MapToDtoAsync(TItem item);

        /// <summary>
        /// Expose item to a specified module
        /// </summary>
        /// <param name="item">Item to expose</param>
        /// <param name="module">Module to expose to</param>
        /// <returns></returns>
        Task<TItem> ExposeAsync(TItem item, Module module);

        /// <summary>
        /// Checks existence of item with name <paramref name="name"/> in a module <paramref name="module"/>
        /// </summary>
        /// <param name="name">Item name</param>
        /// <param name="module">Module</param>
        /// <param name="application">Front-end application</param>
        /// <returns></returns>
        Task<bool> ItemExistsAsync(string name, Module module, FrontEndApp? application);
    }

    public interface IConfigurationItemManager
    {
        /// <summary>
        /// Configurable Item type supported by the current manager
        /// </summary>
        Type ItemType { get; }

        /// <summary>
        /// Map item to details DTO
        /// </summary>
        Task<IConfigurationItemDto> MapToDtoAsync(ConfigurationItem item);

        /// <summary>
        /// Get client-side cache MD5
        /// </summary>
        /// <returns></returns>
        Task<string> GetCacheMD5Async(IConfigurationItemDto dto);

        /// <summary>
        /// Expose item to a specified module
        /// </summary>
        /// <param name="item">Item to expose</param>
        /// <param name="module">Module to expose to</param>
        /// <returns></returns>
        Task<ConfigurationItem> ExposeAsync(ConfigurationItem item, Module module);

        /// <summary>
        /// Get actual inheritance of configuration item by pair: module and name
        /// </summary>
        /// <param name="module">Module name</param>
        /// <param name="name">Item name</param>
        /// <param name="appKey">Application key, is used for application specific items only (e.g. forms)</param>
        /// <returns></returns>
        Task<ConfigurationItemInheritance?> GetActualInheritanceOrNullAsync(string module, string name, string? appKey);

        /// <summary>
        /// Resolved configuration item by pair: module and name. Note that
        /// </summary>
        /// <param name="module">Module name</param>
        /// <param name="name">Item name</param>
        /// <param name="appKey">Application key, is used for application specific items only (e.g. forms)</param>
        /// <returns></returns>
        Task<ConfigurationItem> ResolveItemAsync(string module, string name, string? appKey);

        /// <summary>
        /// Get configuration item by id
        /// </summary>
        /// <param name="id">Item id</param>
        /// <returns></returns>
        Task<ConfigurationItem> GetAsync(Guid id);

        /// <summary>
        /// Find configuration item by pair: module and name. Returns null if not found
        /// </summary>
        /// <param name="module">Module name</param>
        /// <param name="name">Item name</param>
        Task<ConfigurationItem?> FindAsync(string module, string name);

        /// <summary>
        /// Get configuration item by pair: module and name.
        /// </summary>
        /// <param name="module">Module name</param>
        /// <param name="name">Item name</param>
        /// <exception cref="ConfigurationItemNotFoundException">Throws if configuration item not found</exception>
        Task<ConfigurationItem> GetAsync(string module, string name);

        Task<ConfigurationItem> CreateItemAsync(CreateItemInput input);

        /// <summary>
        /// Duplicate configuration item
        /// </summary>
        /// <param name="item">Source item to duplicate</param>
        Task<ConfigurationItem> DuplicateAsync(ConfigurationItem item);

        /// <summary>
        /// Checks is the current user has access to the item
        /// </summary>
        /// <param name="module"></param>
        /// <param name="name"></param>
        /// <returns></returns>
        Task<bool> CurrentUserHasAccessToAsync(string module, string name);

        /// <summary>
        /// Dump current state of the configuration item to a revision
        /// </summary>
        Task<ConfigurationItemRevision> SaveToRevisionAsync(ConfigurationItem item, Action<ConfigurationItemRevision>? revisionCustomizer = null);

        /// <summary>
        /// Restore configuration item state from a revision
        /// </summary>
        Task RestoreRevisionAsync(ConfigurationItem item, ConfigurationItemRevision revision);

        /// <summary>
        /// Get backward compatible module name when module is not provided
        /// </summary>
        /// <param name="name"></param>
        /// <returns></returns>
        Task<string> GetBackwardCompatibleModuleNameAsync(string name);

        /// <summary>
        /// Fill <paramref name="input"/> with standard properties from <paramref name="request"/>
        /// </summary>
        /// <typeparam name="T">Type of input</typeparam>
        /// <param name="request">DTO to fill values from</param>
        /// <param name="input">Destination input that contains entities</param>
        /// <returns></returns>
        Task PrepareCreateInputAsync<T>(ICreateConfigurationItemRequest request, T input) where T : CreateItemInput;
    }
}