using System;
using System.ComponentModel.DataAnnotations;

namespace Shesha.Domain.Attributes
{
    [AttributeUsage(AttributeTargets.Property | AttributeTargets.Field | AttributeTargets.Parameter)]
    public class RequiredGuidAttribute : ValidationAttribute
    {
        public RequiredGuidAttribute()
        {
            ErrorMessage = "{0} is required and cannot be Guid.Empty.";
        }

        public override bool IsValid(object? value)
        {
            // Check for null (if the property is nullable) and Guid.Empty.
            return value is Guid guidValue && guidValue != Guid.Empty;
        }
    }
}
