using System;

namespace Shesha.Dto.Interfaces
{
    /// <summary>
    /// Create Configuration Item request
    /// </summary>
    public interface ICreateConfigurationItemRequest
    {
        /// <summary>
        /// Module Id
        /// </summary>
        Guid ModuleId { get; }

        /// <summary>
        /// Containing folder Id
        /// </summary>
        Guid? FolderId { get; }

        /// <summary>
        /// Front-end application id
        /// </summary>
        Guid? FrontEndAppId { get; set; }

        /// <summary>
        /// Item type
        /// </summary>
        string ItemType { get; }

        /// <summary>
        /// ConfigurationItem name
        /// </summary>
        string Name { get; }

        /// <summary>
        /// User-friendly label
        /// </summary>
        string? Label { get; set; }

        /// <summary>
        /// Description
        /// </summary>
        string? Description { get; set; }
    }
}
