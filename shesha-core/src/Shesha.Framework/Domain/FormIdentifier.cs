using Newtonsoft.Json;
using System;

namespace Shesha.Domain
{
    /// <summary>
    /// Form identifier
    /// </summary>
    [Serializable]
    public class FormIdentifier : ConfigurationItemIdentifier<FormConfiguration>, IIdentifierFactory<FormIdentifier>
    {
        [JsonConstructor]
        public FormIdentifier(string? module, string name) : base(module, name)
        {
        }

        public static FormIdentifier New(string? module, string name)
        {
            return new FormIdentifier(module, name);
        }
    }
}