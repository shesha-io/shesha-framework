# Release Notes

## 🐞 Bug Fixes
- **Expose Entity Hang Fix** - Fixed a hang that occurred when using the expose entity functionality
- **Address & ScheduledJobTrigger Permissions Fix** - Corrected permissions on the `Address` and `ScheduledJobTrigger` entities
- **Types Builder Fixes**
  - Type builder now returns an unknown type when `typeDefinitionLoader` returns `null` or `undefined`
  - Fixed the `IObjectMetadataBuilder.addEntityAsync()` signature
  - Removed the object metadata constraint from the `useMetadataFetcher()` hook
