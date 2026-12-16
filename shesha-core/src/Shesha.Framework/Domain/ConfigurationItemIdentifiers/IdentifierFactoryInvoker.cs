using System;

namespace Shesha.Domain
{
    /// <summary>
    /// Generic bridge that allows the C# compiler to dispatch to the static abstract
    /// <c>New</c> member through <typeparamref name="T"/>. No reflection is used here.
    /// </summary>
    internal static class IdentifierFactoryInvoker<T> where T : IIdentifierFactory<T>
    {
        // Optional: enables nameof-based lookups or diagnostics.
        public const string NewMethodName = nameof(T.New); // "New"

        // Created once per closed generic type; invoked on every subsequent call.
        public static readonly Func<string?, string, IIdentifierFactory> Factory = static (module, name) => T.New(module, name);
    }
}
