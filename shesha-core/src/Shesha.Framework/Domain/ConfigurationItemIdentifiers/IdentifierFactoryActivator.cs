using System;
using System.Collections.Concurrent;
using System.Diagnostics.CodeAnalysis;
using System.Reflection;

namespace Shesha.Domain
{
    /// <summary>
    /// Creates <see cref="IIdentifierFactory"/> instances at runtime from a <see cref="Type"/>,
    /// invoking the static abstract <c>New</c> member without reflection on each call.
    /// </summary>
    public static class IdentifierFactoryActivator
    {
        // Name of the cached delegate field on IdentifierFactoryInvoker<T>.
        // Kept in one place so the reflection lookup stays in sync with the field.
        private const string FactoryFieldName = nameof(IdentifierFactoryInvoker<>.Factory);

        private static readonly ConcurrentDictionary<Type, Func<string?, string, IIdentifierFactory>> Cache = new();

        public static IIdentifierFactory New(
            [DynamicallyAccessedMembers(
            DynamicallyAccessedMemberTypes.PublicConstructors |
            DynamicallyAccessedMemberTypes.PublicMethods |
            DynamicallyAccessedMemberTypes.PublicFields)]
        Type implementationType,
            string? module,
            string name)
        {
            ArgumentNullException.ThrowIfNull(implementationType);
            ArgumentNullException.ThrowIfNull(name);

            ValidateImplementationType(implementationType);

            var factory = Cache.GetOrAdd(implementationType, static t => BuildFactory(t));
            return factory(module, name);
        }

        private static void ValidateImplementationType(Type implementationType)
        {
            if (!typeof(IIdentifierFactory).IsAssignableFrom(implementationType))
            {
                throw new ArgumentException(
                    $"Type '{implementationType}' must implement '{nameof(IIdentifierFactory)}'.",
                    nameof(implementationType));
            }

            if (implementationType.IsAbstract || implementationType.IsInterface)
            {
                throw new ArgumentException(
                    $"Type '{implementationType}' must be a concrete type.",
                    nameof(implementationType));
            }
        }

        private static Func<string?, string, IIdentifierFactory> BuildFactory(Type implementationType)
        {
            // Close the generic helper over the runtime type. This happens once per type.
            var invokerType = typeof(IdentifierFactoryInvoker<>).MakeGenericType(implementationType);

            var field = invokerType.GetField(FactoryFieldName, BindingFlags.Public | BindingFlags.Static);
            if (field?.GetValue(null) is not Func<string?, string, IIdentifierFactory> factory)
            {
                throw new InvalidOperationException(
                    $"Unable to obtain '{FactoryFieldName}' delegate for type '{implementationType}'.");
            }

            return factory;
        }
    }

}
