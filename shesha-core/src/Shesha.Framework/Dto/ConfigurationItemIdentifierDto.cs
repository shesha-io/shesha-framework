using Microsoft.AspNetCore.Mvc.ModelBinding;
using Newtonsoft.Json;
using Shesha.Domain;
using System;
using System.ComponentModel;

namespace Shesha.Dto
{
    [Serializable]
    public class ConfigurationItemIdentifierDto : IEquatable<ConfigurationItemIdentifierDto>
    {
        /// <summary>
        /// Item name
        /// </summary>
        public string Name { get; set; }

        /// <summary>
        /// Module name
        /// </summary>
        public string? Module { get; set; }

        /// <summary>
        /// Item type
        /// </summary>
        public string? ItemTypeName { get; set; }

        public bool Equals(ConfigurationItemIdentifierDto? other)
        {
            return other != null && ItemTypeName == other.ItemTypeName && Module == other.Module && Name == other.Name;
        }

        public override bool Equals(object? obj) => this.Equals(obj as ConfigurationItemIdentifierDto);

        public static bool operator ==(ConfigurationItemIdentifierDto? l, ConfigurationItemIdentifierDto? r)
        {
            if (l is null)
            {
                if (r is null)
                    return true;
                // Only the left side is null.
                return false;
            }
            // Equals handles case of null on right side.
            return l.Equals(r);
        }

        public static bool operator !=(ConfigurationItemIdentifierDto? l, ConfigurationItemIdentifierDto? r) => !(l == r);

        [BindNever]
        [Bindable(false)]
        [JsonIgnore]
        public string NormalizedFullName => $"{ItemTypeName}:{Module}/{Name}".ToLower();

        public override int GetHashCode()
        {
            return NormalizedFullName.GetHashCode();
        }

        public override string ToString()
        {
            return NormalizedFullName;
        }

        public ConfigurationItemIdentifierDto()
        {
            
        }

        public ConfigurationItemIdentifierDto(ConfigurationItemIdentifier id)
        {
            Module = id.Module;
            Name = id.Name;
            ItemTypeName = id.ItemTypeName;
        }
    }
}
