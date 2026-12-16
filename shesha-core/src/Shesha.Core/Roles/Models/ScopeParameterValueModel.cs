using System;
using System.Collections.Generic;

namespace Shesha.Roles.Models
{
    public class ScopeParameterValueModel: IScopeParameterValueModel
    {
        public List<Guid> Values { get; set; } = new();
        public bool IsGlobal { get; set; }

        public static ScopeParameterValueModel Global() 
        { 
            return new ScopeParameterValueModel { IsGlobal = true };
        }
        public static ScopeParameterValueModel Static(List<Guid> values)
        {
            return new ScopeParameterValueModel { Values = values };
        }
    }

    public interface IScopeParameterValueModel
    {
        public List<Guid> Values { get; }
        public bool IsGlobal { get; }
    }
}
