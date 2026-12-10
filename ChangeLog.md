# Release Notes

## 🐞 Bug Fixes

- **Anonymous Self-Registration After UserManagementAppService Lockdown**
  - Addressed the impact of locking `UserManagement/Create` and `UserManagement/CompleteRegistration` to `User_Manage` (non-configurable)
  - `SupportedRegistrationMethods` is now honoured by the server, so enabling Email Address or Mobile Number no longer presents a Register link whose submit fails with an authorization error
- **Admin Portal Blank Form on Mode Switch**
  - Fixed the Admin Portal returning a blank page when switching between Live and Latest modes, even for users holding the required permissions
  - Permission and form caching now resolves correctly after mode changes
- **Packaged Permissions Not Enforced After Deployment**
  - Fixed custom permissions packaged and deployed to another environment not being enforced until the entity configuration was relinked manually
  - Users whose roles hold the permissions no longer receive "Unauthorized" on the affected API
- **Notification Channels – Supports Attachment Column & Override Channels Dialog**
  - Fixed the Supports Attachment column not showing on the Notification Channels table in other projects (form migration required)
  - Fixed the column's filter dropdown showing "No data" — Yes/No are now selectable
  - Fixed the Add Override Channels dialog opening with an empty channel list on other projects (form migration required)
- **Notification OverrideChannels Resolution on NHibernate**
  - Fixed `NotificationManager.GetChannelsAsync` throwing `NotSupportedException: "New"` when a notification type has Override Channels configured
  - The `NotificationChannelIdentifier` construction inside the Contains() predicate can no longer be translated by NHibernate; affected notification types can now be sent
- **Logout Screen Flicker**
  - Fixed the "Not authorized to perform actions" message briefly flickering when logging out from the Permissioned Objects page and Settings section
  - API calls already completed successfully; the spurious message is no longer shown
 
## 💪 Enhancements

- **OTP Send & Verify Rate Limiting**
  - Capped verification attempts per OTP (`MaxVerifyAttempts`, default 5); once reached, further checks fail and the OTP cannot be resent
  - OTPs are now single-use: marked as used (`ConsumedOn`) in the database and cannot be verified or resent
  - Throttled OTP sends per destination: existing cooldown plus hourly cap (`MaxSendsPerDestinationPerHour`, default 5); resends count toward the cap
  - Added `[EnableRateLimiting]` to remaining anonymous OTP and password-reset endpoints
  - `Otp/SendPin`, `Otp/ResendPin` and `Otp/VerifyPin` remain anonymous for sign-up flows
  - `ResetPasswordVerifyOtp` only accepts the OTP issued for that user's password reset; pins compared in constant time
  - Known limitation: hourly cap per destination is counted per server, not shared across instances
- **Arbitrary HQL Execution Endpoint Removed**
  - Removed `NHibernateAppService.ExecuteHql` and `ExecuteHqlInput`
  - The endpoint previously ran any HQL query against the live session for holders of `Application-Maintenance` or `Application-Configure` (routinely held by configurators), exposing all mapped entities
