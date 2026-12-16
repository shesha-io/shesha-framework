namespace Shesha.Domain
{
    public interface IIdentifierFactory
    {
    }

    public interface IIdentifierFactory<TSelf> : IIdentifierFactory where TSelf : IIdentifierFactory<TSelf>
    {
        static abstract TSelf New(string? module, string name);
    }
}
