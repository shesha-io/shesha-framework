using Abp.AspNetCore.Configuration;
using Abp.Net.Mail;
using Abp.Runtime.Caching;
using Abp.UI;
using Abp.Web.Configuration;
using Abp.Web.Models;
using Abp.Web.Results.Filters;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Abstractions;
using Microsoft.AspNetCore.Mvc.Controllers;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.AspNetCore.Routing;
using Moq;
using Shesha.Authorization;
using Shesha.Configuration.Security;
using Shesha.Domain.Enums;
using Shesha.Exceptions;
using Shesha.Otp;
using Shesha.Otp.Configuration;
using Shesha.Otp.Dto;
using Shesha.RateLimiting;
using Shesha.Settings;
using Shesha.Sms;
using Shesha.Users;
using Shouldly;
using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using System.Threading.Tasks;
using Xunit;

namespace Shesha.Tests.Otp
{
    /// <summary>
    /// Brute-force and flooding protection of the OTP flows. These tests don't need a database
    /// </summary>
    public class OtpRateLimiting_Tests
    {
        private const string Pin = "123456";

        #region Verification attempts

        [Fact]
        public async Task VerifyPin_should_reject_correct_pin_once_max_attempts_reachedAsync()
        {
            var (manager, _, operationId) = CreateManagerWithOtp(OtpSendType.Sms, maxVerifyAttempts: 3);

            for (var i = 0; i < 3; i++)
                (await manager.VerifyPinAsync(new VerifyPinInput { OperationId = operationId, Pin = "000000" })).IsSuccess.ShouldBeFalse();

            var response = await manager.VerifyPinAsync(new VerifyPinInput { OperationId = operationId, Pin = Pin });

            response.IsSuccess.ShouldBeFalse("a correct pin must be rejected once the attempt limit is reached");
            response.ErrorMessage.ShouldContain("Too many");
        }

        [Fact]
        public async Task VerifyPin_should_accept_correct_pin_within_attempt_limitAsync()
        {
            var (manager, _, operationId) = CreateManagerWithOtp(OtpSendType.Sms, maxVerifyAttempts: 3);

            for (var i = 0; i < 2; i++)
                (await manager.VerifyPinAsync(new VerifyPinInput { OperationId = operationId, Pin = "000000" })).IsSuccess.ShouldBeFalse();

            (await manager.VerifyPinAsync(new VerifyPinInput { OperationId = operationId, Pin = Pin })).IsSuccess.ShouldBeTrue();
        }

        [Fact]
        public async Task VerifyPin_should_use_default_limit_when_setting_not_configuredAsync()
        {
            var (manager, storage, operationId) = CreateManagerWithOtp(OtpSendType.Sms, maxVerifyAttempts: 0);

            for (var i = 0; i < OtpDefaults.DefaultMaxVerifyAttempts; i++)
                await manager.VerifyPinAsync(new VerifyPinInput { OperationId = operationId, Pin = "000000" });

            (await manager.VerifyPinAsync(new VerifyPinInput { OperationId = operationId, Pin = Pin })).IsSuccess.ShouldBeFalse();
            storage[operationId].VerifyAttempts.ShouldBe(OtpDefaults.DefaultMaxVerifyAttempts + 1);
        }

        [Fact]
        public async Task VerifyPin_should_not_limit_email_linksAsync()
        {
            var (manager, storage, operationId) = CreateManagerWithOtp(OtpSendType.EmailLink, maxVerifyAttempts: 1);

            for (var i = 0; i < 3; i++)
                await manager.VerifyPinAsync(new VerifyPinInput { OperationId = operationId, Pin = "wrong" });

            (await manager.VerifyPinAsync(new VerifyPinInput { OperationId = operationId, Pin = Pin })).IsSuccess.ShouldBeTrue();
            storage[operationId].VerifyAttempts.ShouldBe(0);
        }

        [Fact]
        public async Task ResendPin_should_be_rejected_once_max_attempts_reachedAsync()
        {
            var (manager, _, operationId) = CreateManagerWithOtp(OtpSendType.Sms, maxVerifyAttempts: 2);

            for (var i = 0; i < 2; i++)
                await manager.VerifyPinAsync(new VerifyPinInput { OperationId = operationId, Pin = "000000" });

            var ex = await Should.ThrowAsync<UserFriendlyException>(async () => { await manager.ResendPinAsync(new ResendPinInput { OperationId = operationId }); });
            ex.Message.ShouldContain("Too many");
        }

        [Fact]
        public async Task ResendPin_should_be_allowed_within_attempt_limitAsync()
        {
            var (manager, _, operationId) = CreateManagerWithOtp(OtpSendType.Sms, maxVerifyAttempts: 2);

            await manager.VerifyPinAsync(new VerifyPinInput { OperationId = operationId, Pin = "000000" });

            (await manager.ResendPinAsync(new ResendPinInput { OperationId = operationId })).OperationId.ShouldBe(operationId);
        }

        [Fact]
        public async Task CacheOtpStorage_should_count_concurrent_attempts_exactlyAsync()
        {
            var operationId = Guid.NewGuid();
            var storage = CreateCacheOtpStorage(new OtpDto { OperationId = operationId, Pin = Pin, ExpiresOn = DateTime.Now.AddMinutes(5) });

            var results = await Task.WhenAll(Enumerable.Range(0, 20).Select(_ => Task.Run(() => storage.IncrementVerifyAttemptsAsync(operationId))));

            results.OrderBy(r => r).ShouldBe(Enumerable.Range(1, 20));
            (await storage.GetAsync(operationId)).VerifyAttempts.ShouldBe(20);
        }

        [Fact]
        public async Task CacheOtpStorage_update_should_keep_attempts_counted_concurrentlyAsync()
        {
            var operationId = Guid.NewGuid();
            var storage = CreateCacheOtpStorage(new OtpDto { OperationId = operationId, Pin = Pin, ExpiresOn = DateTime.Now.AddMinutes(5) });

            var updates = Enumerable.Range(0, 5).Select(_ => Task.Run(() => storage.UpdateAsync(operationId, dto =>
            {
                dto.SendStatus = OtpSendStatus.Sent;
                return Task.CompletedTask;
            })));
            var increments = Enumerable.Range(0, 10).Select(_ => Task.Run(() => storage.IncrementVerifyAttemptsAsync(operationId)));
            await Task.WhenAll(updates.Concat(increments));

            (await storage.GetAsync(operationId)).VerifyAttempts.ShouldBe(10);
        }

        [Fact]
        public async Task CacheOtpStorage_should_consume_otp_onceAsync()
        {
            var operationId = Guid.NewGuid();
            var storage = CreateCacheOtpStorage(new OtpDto { OperationId = operationId, Pin = Pin, ExpiresOn = DateTime.Now.AddMinutes(5) });

            var results = await Task.WhenAll(Enumerable.Range(0, 10).Select(_ => Task.Run(() => storage.TryConsumeAsync(operationId))));

            results.Count(r => r).ShouldBe(1);
            (await storage.GetAsync(operationId)).ConsumedOn.ShouldNotBeNull();
        }

        [Fact]
        public async Task PreVerifyPin_should_count_an_attempt_without_using_up_the_otpAsync()
        {
            var (manager, storage, operationId) = CreateManagerWithOtp(OtpSendType.Sms, maxVerifyAttempts: 3);

            (await manager.PreVerifyPinAsync(new VerifyPinInput { OperationId = operationId, Pin = Pin })).IsSuccess.ShouldBeTrue();
            storage[operationId].VerifyAttempts.ShouldBe(1, "the attempt is counted before the result is known, a correct pin too");
            storage[operationId].ConsumedOn.ShouldBeNull();

            (await manager.PreVerifyPinAsync(new VerifyPinInput { OperationId = operationId, Pin = "000000" })).IsSuccess.ShouldBeFalse();
            storage[operationId].VerifyAttempts.ShouldBe(2);

            (await manager.ConsumePinAsync(new VerifyPinInput { OperationId = operationId, Pin = Pin })).IsSuccess.ShouldBeTrue();
            storage[operationId].VerifyAttempts.ShouldBe(2, "using the pin up doesn't count another attempt");
            storage[operationId].ConsumedOn.ShouldNotBeNull();
            (await manager.PreVerifyPinAsync(new VerifyPinInput { OperationId = operationId, Pin = Pin })).IsSuccess.ShouldBeFalse("a used OTP is no longer valid");
        }

        [Fact]
        public async Task PreVerifyPin_should_reject_a_correct_pin_once_max_attempts_reachedAsync()
        {
            var (manager, storage, operationId) = CreateManagerWithOtp(OtpSendType.Sms, maxVerifyAttempts: 3);
            storage[operationId].VerifyAttempts = 3;

            (await manager.PreVerifyPinAsync(new VerifyPinInput { OperationId = operationId, Pin = Pin })).IsSuccess.ShouldBeFalse();
        }

        [Fact]
        public async Task PreVerifyPin_should_reject_an_expired_pinAsync()
        {
            var (manager, storage, operationId) = CreateManagerWithOtp(OtpSendType.Sms, maxVerifyAttempts: 3);
            storage[operationId].ExpiresOn = DateTime.Now.AddMinutes(-1);

            (await manager.PreVerifyPinAsync(new VerifyPinInput { OperationId = operationId, Pin = Pin })).IsSuccess.ShouldBeFalse();
        }

        [Fact]
        public async Task PreVerifyPin_and_ConsumePin_should_accept_a_pin_without_an_expiry_like_VerifyPinAsync()
        {
            var (manager, storage, operationId) = CreateManagerWithOtp(OtpSendType.Sms, maxVerifyAttempts: 3);
            storage[operationId].ExpiresOn = null;

            (await manager.PreVerifyPinAsync(new VerifyPinInput { OperationId = operationId, Pin = Pin })).IsSuccess.ShouldBeTrue();
            (await manager.ConsumePinAsync(new VerifyPinInput { OperationId = operationId, Pin = Pin })).IsSuccess.ShouldBeTrue();
        }

        [Fact]
        public async Task ConsumePin_should_refuse_an_otp_no_attempt_was_counted_forAsync()
        {
            // a pin can't be used up without being counted: ConsumePinAsync is only for a pin PreVerifyPinAsync accepted
            var (manager, storage, operationId) = CreateManagerWithOtp(OtpSendType.Sms, maxVerifyAttempts: 3);

            (await manager.ConsumePinAsync(new VerifyPinInput { OperationId = operationId, Pin = Pin })).IsSuccess.ShouldBeFalse();
            storage[operationId].ConsumedOn.ShouldBeNull();
        }

        [Fact]
        public async Task ConsumePin_should_refuse_a_wrong_pinAsync()
        {
            var (manager, storage, operationId) = CreateManagerWithOtp(OtpSendType.Sms, maxVerifyAttempts: 3);
            (await manager.PreVerifyPinAsync(new VerifyPinInput { OperationId = operationId, Pin = Pin })).IsSuccess.ShouldBeTrue();

            (await manager.ConsumePinAsync(new VerifyPinInput { OperationId = operationId, Pin = "000000" })).IsSuccess.ShouldBeFalse();
            storage[operationId].ConsumedOn.ShouldBeNull();
        }

        [Fact]
        public async Task VerifyPin_should_count_one_attemptAsync()
        {
            var (manager, storage, operationId) = CreateManagerWithOtp(OtpSendType.Sms, maxVerifyAttempts: 3);

            (await manager.VerifyPinAsync(new VerifyPinInput { OperationId = operationId, Pin = Pin })).IsSuccess.ShouldBeTrue();

            storage[operationId].VerifyAttempts.ShouldBe(1);
            storage[operationId].ConsumedOn.ShouldNotBeNull();
        }

        [Fact]
        public async Task VerifyPin_should_fail_for_consumed_otpAsync()
        {
            var (manager, storage, operationId) = CreateManagerWithOtp(OtpSendType.Sms, maxVerifyAttempts: 3);
            storage[operationId].ConsumedOn = DateTime.Now;

            (await manager.VerifyPinAsync(new VerifyPinInput { OperationId = operationId, Pin = Pin })).IsSuccess.ShouldBeFalse();
        }

        [Fact]
        public async Task ResendPin_should_be_rejected_for_consumed_otpAsync()
        {
            var (manager, storage, operationId) = CreateManagerWithOtp(OtpSendType.Sms, maxVerifyAttempts: 3);
            storage[operationId].ConsumedOn = DateTime.Now;

            await Should.ThrowAsync<VerificationFailedException>(async () => { await manager.ResendPinAsync(new ResendPinInput { OperationId = operationId }); });
        }

        [Fact]
        public async Task VerifyPin_should_fail_when_otp_disappears_before_attempt_is_countedAsync()
        {
            var (manager, storage, operationId) = CreateManagerWithOtp(OtpSendType.Sms, maxVerifyAttempts: 3);
            var otp = storage[operationId];

            // the OTP is read, then removed before the attempt is counted
            var otpStorage = new Mock<IOtpStorage>();
            otpStorage.Setup(s => s.GetOrNullAsync(operationId)).ReturnsAsync(otp);
            otpStorage.Setup(s => s.IncrementVerifyAttemptsAsync(operationId)).ReturnsAsync(0);
            manager = new OtpManager(Mock.Of<ISmsGatewayFactory>(), Mock.Of<IEmailSender>(), otpStorage.Object, Mock.Of<IOtpGenerator>(),
                MockOtpSettings(new OtpSettings { MaxVerifyAttempts = 3 }), Mock.Of<IOtpSendThrottle>());

            (await manager.VerifyPinAsync(new VerifyPinInput { OperationId = operationId, Pin = Pin })).IsSuccess.ShouldBeFalse();
        }

        [Fact]
        public async Task VerifyPin_should_fail_for_unknown_operationAsync()
        {
            var (manager, _, _) = CreateManagerWithOtp(OtpSendType.Sms, maxVerifyAttempts: 3);

            var response = await manager.VerifyPinAsync(new VerifyPinInput { OperationId = Guid.NewGuid(), Pin = Pin });

            response.IsSuccess.ShouldBeFalse();
        }

        [Fact]
        public async Task VerifyPin_endpoint_should_accept_a_pin_only_onceAsync()
        {
            var (manager, storage, operationId) = CreateManagerWithOtp(OtpSendType.Sms, maxVerifyAttempts: 5);
            var appService = new OtpAppService(manager, MockOtpSettings(new OtpSettings { MaxVerifyAttempts = 5 }));
            var input = new VerifyPinInput { OperationId = operationId, Pin = Pin };

            (await appService.VerifyPinAsync(input)).IsSuccess.ShouldBeTrue();
            var second = await appService.VerifyPinAsync(input);

            storage[operationId].ConsumedOn.ShouldNotBeNull("the endpoint must mark the pin as used");
            second.IsSuccess.ShouldBeFalse("a pin must only be accepted once");
        }

        [Fact]
        public async Task VerifyPin_endpoint_should_not_use_a_wrong_pinAsync()
        {
            var (manager, storage, operationId) = CreateManagerWithOtp(OtpSendType.Sms, maxVerifyAttempts: 5);
            var appService = new OtpAppService(manager, MockOtpSettings(new OtpSettings { MaxVerifyAttempts = 5 }));

            (await appService.VerifyPinAsync(new VerifyPinInput { OperationId = operationId, Pin = "000000" })).IsSuccess.ShouldBeFalse();

            storage[operationId].ConsumedOn.ShouldBeNull();
            (await appService.VerifyPinAsync(new VerifyPinInput { OperationId = operationId, Pin = Pin })).IsSuccess.ShouldBeTrue();
        }

        [Fact]
        public async Task VerifyPin_should_mark_the_otp_as_used_and_accept_it_only_onceAsync()
        {
            var (manager, storage, operationId) = CreateManagerWithOtp(OtpSendType.Sms, maxVerifyAttempts: 3);
            var input = new VerifyPinInput { OperationId = operationId, Pin = Pin };

            (await manager.VerifyPinAsync(input)).IsSuccess.ShouldBeTrue();
            storage[operationId].ConsumedOn.ShouldNotBeNull("verification must mark the OTP as used");

            (await manager.VerifyPinAsync(input)).IsSuccess.ShouldBeFalse("a pin must only be accepted once");
        }

        [Fact]
        public async Task VerifyPin_should_accept_the_correct_pin_on_the_last_allowed_attemptAsync()
        {
            var (manager, storage, operationId) = CreateManagerWithOtp(OtpSendType.Sms, maxVerifyAttempts: 3);

            for (var i = 0; i < 2; i++)
                (await manager.VerifyPinAsync(new VerifyPinInput { OperationId = operationId, Pin = "000000" })).IsSuccess.ShouldBeFalse();

            (await manager.VerifyPinAsync(new VerifyPinInput { OperationId = operationId, Pin = Pin })).IsSuccess.ShouldBeTrue();
            storage[operationId].VerifyAttempts.ShouldBe(3);
        }

        [Fact]
        public async Task VerifyPin_should_not_mark_an_expired_otp_as_usedAsync()
        {
            var (manager, storage, operationId) = CreateManagerWithOtp(OtpSendType.Sms, maxVerifyAttempts: 3);
            storage[operationId].ExpiresOn = DateTime.Now.AddMinutes(-1);

            (await manager.VerifyPinAsync(new VerifyPinInput { OperationId = operationId, Pin = Pin })).IsSuccess.ShouldBeFalse();
            storage[operationId].ConsumedOn.ShouldBeNull();
        }

        [Fact]
        public async Task VerifyPin_should_accept_an_email_link_only_onceAsync()
        {
            var (manager, storage, operationId) = CreateManagerWithOtp(OtpSendType.EmailLink, maxVerifyAttempts: 3);
            var input = new VerifyPinInput { OperationId = operationId, Pin = Pin };

            (await manager.VerifyPinAsync(input)).IsSuccess.ShouldBeTrue();
            (await manager.VerifyPinAsync(input)).IsSuccess.ShouldBeFalse();
        }

        [Fact]
        public async Task ResendPin_should_return_too_many_requests_once_max_attempts_reachedAsync()
        {
            var (manager, storage, operationId) = CreateManagerWithOtp(OtpSendType.Sms, maxVerifyAttempts: 3);
            storage[operationId].VerifyAttempts = 3;

            await Should.ThrowAsync<TooManyRequestsException>(async () => { await manager.ResendPinAsync(new ResendPinInput { OperationId = operationId }); });
        }

        #endregion

        #region Settings and status codes

        [Theory]
        [InlineData(0, 0, OtpDefaults.DefaultMaxVerifyAttempts, OtpDefaults.DefaultMaxSendsPerDestinationPerHour)]
        [InlineData(3, 10, 3, 10)]
        public async Task GetSettings_should_return_the_limits_in_effectAsync(int maxVerifyAttempts, int maxSends, int expectedMaxVerifyAttempts, int expectedMaxSends)
        {
            var appService = new OtpAppService(Mock.Of<IOtpManager>(),
                MockOtpSettings(new OtpSettings { MaxVerifyAttempts = maxVerifyAttempts, MaxSendsPerDestinationPerHour = maxSends }));

            var settings = await appService.GetSettingsAsync();

            settings.MaxVerifyAttempts.ShouldBe(expectedMaxVerifyAttempts);
            settings.MaxSendsPerDestinationPerHour.ShouldBe(expectedMaxSends);
        }

        [Fact]
        public void Exception_filter_should_return_429_for_limits_and_400_for_failed_verification()
        {
            var filter = new TestExceptionFilter();

            filter.StatusCodeFor(new TooManyRequestsException("Too many OTP requests. Please try again later.")).ShouldBe(StatusCodes.Status429TooManyRequests);
            filter.StatusCodeFor(new VerificationFailedException("Failed to verify OTP provided")).ShouldBe(StatusCodes.Status400BadRequest);
            filter.StatusCodeFor(new BadRequestException("Your username is not recognised")).ShouldBe(StatusCodes.Status400BadRequest);
            filter.StatusCodeFor(new UserFriendlyException("Something else")).ShouldBe(StatusCodes.Status500InternalServerError);
        }

        [Fact]
        public void Exception_filter_should_send_retry_after_when_known()
        {
            var filter = new TestExceptionFilter();

            filter.HandleAndGetHeaders(new TooManyRequestsException("An OTP was recently sent.", 42))["Retry-After"].ToString().ShouldBe("42");
            filter.HandleAndGetHeaders(new TooManyRequestsException("Too many attempts.")).ContainsKey("Retry-After").ShouldBeFalse();
        }

        private class TestExceptionFilter : SheshaExceptionFilter
        {
            public TestExceptionFilter() : base(Mock.Of<IErrorInfoBuilder>(), Mock.Of<IAbpAspNetCoreConfiguration>(),
                Mock.Of<IAbpWebCommonModuleConfiguration>(c => c.WrapResultFilters == new WrapResultFilterCollection()))
            {
            }

            public int StatusCodeFor(Exception exception)
            {
                var actionContext = new ActionContext(new DefaultHttpContext(), new RouteData(), new ActionDescriptor());
                return GetStatusCode(new ExceptionContext(actionContext, new List<IFilterMetadata>()) { Exception = exception }, wrapOnError: true);
            }

            public IHeaderDictionary HandleAndGetHeaders(Exception exception)
            {
                var descriptor = new ControllerActionDescriptor { MethodInfo = typeof(TestExceptionFilter).GetMethod(nameof(SampleActionAsync), BindingFlags.NonPublic | BindingFlags.Static)! };
                var httpContext = new DefaultHttpContext();
                httpContext.Request.Scheme = "https";
                httpContext.Request.Host = new HostString("localhost");
                var actionContext = new ActionContext(httpContext, new RouteData(), descriptor);
                var context = new ExceptionContext(actionContext, new List<IFilterMetadata>()) { Exception = exception };
                HandleAndWrapException(context, new WrapResultAttribute());
                return context.HttpContext.Response.Headers;
            }

            private static Task<object> SampleActionAsync() => Task.FromResult<object>(null!);
        }

        #endregion

        #region Send throttling

        [Theory]
        [InlineData(0, 60)]
        [InlineData(60, 60)]
        [InlineData(3600, 60)]
        [InlineData(7200, 120)]
        public void Throttle_retention_should_cover_the_hour_and_the_cooldown(int cooldownSeconds, int expectedMinutes)
        {
            OtpSendThrottle.GetRetention(cooldownSeconds).ShouldBe(TimeSpan.FromMinutes(expectedMinutes));
        }

        [Fact]
        public async Task Throttle_should_not_remove_old_sends_when_sendingAsync()
        {
            // old sends are removed by OtpSendLogCleanupJob, not while a send is recorded
            var store = new Dictionary<string, List<DateTime>> { ["sms:0820000000"] = new List<DateTime> { DateTime.UtcNow.AddDays(-2) } };
            var throttle = CreateThrottle(cooldownSeconds: 60, maxSendsPerHour: 5, store);

            await throttle.CheckAndRegisterSendAsync("0821234567", OtpSendType.Sms);

            store["sms:0820000000"].Count.ShouldBe(1);
        }

        [Fact]
        public async Task Cleanup_job_should_keep_sends_for_a_dayAsync()
        {
            // a day covers the hourly cap and the longest cooldown the send limits apply, wherever the cooldown is set
            var now = DateTime.UtcNow;
            var store = new Dictionary<string, List<DateTime>>
            {
                ["sms:27821234567"] = new List<DateTime> { now.AddHours(-25), now.AddHours(-23), now.AddMinutes(-100), now.AddMinutes(-5) },
            };

            var deleted = await OtpSendLogCleanupJob.CleanupAsync(new InMemoryOtpSendLog(store));

            deleted.ShouldBe(1);
            store["sms:27821234567"].Count.ShouldBe(3);
        }

        [Theory]
        [InlineData(23, true)] // within the longest cooldown applied
        [InlineData(25, false)] // older than the longest cooldown applied, and than what the cleanup job keeps
        public async Task Throttle_should_apply_a_cooldown_of_at_most_a_dayAsync(int hoursAgo, bool refused)
        {
            var store = new Dictionary<string, List<DateTime>> { ["sms:27821234567"] = new List<DateTime> { DateTime.UtcNow.AddHours(-hoursAgo) } };
            var throttle = CreateThrottle(cooldownSeconds: 48 * 3600, maxSendsPerHour: 5, store);

            if (refused)
                await Should.ThrowAsync<TooManyRequestsException>(async () => { await throttle.CheckAndRegisterSendAsync("0821234567", OtpSendType.Sms); });
            else
                await throttle.CheckAndRegisterSendAsync("0821234567", OtpSendType.Sms);
        }

        [Theory]
        [InlineData("+27 82 123 4567")]
        [InlineData("27821234567")]
        [InlineData("0027821234567")]
        [InlineData("082-123-4567")]
        public async Task Throttle_should_count_every_form_of_a_mobile_number_as_oneAsync(string otherForm)
        {
            // the SMS gateway dials all of these as 27821234567
            var throttle = CreateThrottle(cooldownSeconds: 60, maxSendsPerHour: 5);
            await throttle.CheckAndRegisterSendAsync("0821234567", OtpSendType.Sms);

            await Should.ThrowAsync<TooManyRequestsException>(async () => { await throttle.CheckAndRegisterSendAsync(otherForm, OtpSendType.Sms); });
        }

        [Fact]
        public async Task A_longer_cooldown_should_see_a_send_made_under_a_shorter_one_after_cleanupAsync()
        {
            // a send under a one hour cooldown (e.g. one application), the cleanup job runs 100 minutes later, then a request
            // under a two hour cooldown (another application or tenant) for the same destination
            var store = new Dictionary<string, List<DateTime>> { ["sms:27821234567"] = new List<DateTime> { DateTime.UtcNow.AddMinutes(-100) } };
            var sendLog = new InMemoryOtpSendLog(store);
            await OtpSendLogCleanupJob.CleanupAsync(sendLog);

            var ex = await Should.ThrowAsync<TooManyRequestsException>(async () =>
            {
                await CreateThrottle(cooldownSeconds: 7200, maxSendsPerHour: 5, sendLog).CheckAndRegisterSendAsync("0821234567", OtpSendType.Sms);
            });
            ex.RetryAfterSeconds!.Value.ShouldBeInRange(19 * 60, 20 * 60 + 1);
        }

        [Theory]
        [InlineData(60, 10)] // cooldown
        [InlineData(0, 1)] // hourly cap of one
        public async Task Throttle_should_refuse_a_send_when_another_instance_sends_concurrentlyAsync(int cooldownSeconds, int maxSendsPerHour)
        {
            // another instance registers a send to the same destination after this request recorded its send but before it
            // read the history
            var store = new Dictionary<string, List<DateTime>>();
            var sendLog = new InMemoryOtpSendLog(store);
            sendLog.AfterAdd = destination =>
            {
                sendLog.AfterAdd = null;
                store[destination].Add(DateTime.UtcNow);
            };
            var throttle = CreateThrottle(cooldownSeconds, maxSendsPerHour, sendLog);

            await Should.ThrowAsync<TooManyRequestsException>(() => throttle.CheckAndRegisterSendAsync("0821234567", OtpSendType.Sms));

            // only the other instance's send is left
            store[store.Keys.Single()].Count.ShouldBe(1);
        }

        [Fact]
        public async Task Throttle_should_enforce_cooldown_per_destinationAsync()
        {
            var throttle = CreateThrottle(cooldownSeconds: 60, maxSendsPerHour: 10);

            await throttle.CheckAndRegisterSendAsync("0821234567", OtpSendType.Sms);

            var ex = await Should.ThrowAsync<TooManyRequestsException>(async () => { await throttle.CheckAndRegisterSendAsync("0821234567", OtpSendType.Sms); });
            ex.Message.ShouldContain("Please wait");

            // other destinations are not affected
            await throttle.CheckAndRegisterSendAsync("0827654321", OtpSendType.Sms);
        }

        [Fact]
        public async Task Throttle_should_enforce_cooldown_longer_than_an_hourAsync()
        {
            var store = new Dictionary<string, List<DateTime>>();
            var throttle = CreateThrottle(cooldownSeconds: 7200, maxSendsPerHour: 1, store);

            // sent 90 minutes ago: outside the hourly window, but still inside the two hour cooldown
            await throttle.CheckAndRegisterSendAsync("0821234567", OtpSendType.Sms);
            store[store.Keys.Single()] = new List<DateTime> { DateTime.UtcNow.AddMinutes(-90) };
            var ex = await Should.ThrowAsync<TooManyRequestsException>(async () => { await throttle.CheckAndRegisterSendAsync("0821234567", OtpSendType.Sms); });
            ex.Message.ShouldContain("Please wait");

            // once the cooldown has passed, the old send doesn't count towards the hourly cap either
            store[store.Keys.Single()] = new List<DateTime> { DateTime.UtcNow.AddMinutes(-121) };
            await throttle.CheckAndRegisterSendAsync("0821234567", OtpSendType.Sms);
        }

        [Fact]
        public async Task Throttle_should_say_when_to_retry_after_the_cooldownAsync()
        {
            var throttle = CreateThrottle(cooldownSeconds: 60, maxSendsPerHour: 10);
            await throttle.CheckAndRegisterSendAsync("0821234567", OtpSendType.Sms);

            var ex = await Should.ThrowAsync<TooManyRequestsException>(() => throttle.CheckAndRegisterSendAsync("0821234567", OtpSendType.Sms));
            ex.RetryAfterSeconds.ShouldNotBeNull();
            ex.RetryAfterSeconds.Value.ShouldBeInRange(59, 60);
        }

        [Fact]
        public async Task Throttle_should_say_when_to_retry_after_the_hourly_capAsync()
        {
            var store = new Dictionary<string, List<DateTime>>();
            var throttle = CreateThrottle(cooldownSeconds: 0, maxSendsPerHour: 2, store);
            await throttle.CheckAndRegisterSendAsync("0821234567", OtpSendType.Sms);

            // the oldest send drops out of the hourly window in 10 minutes
            store[store.Keys.Single()] = new List<DateTime> { DateTime.UtcNow.AddMinutes(-50), DateTime.UtcNow.AddMinutes(-5) };

            var ex = await Should.ThrowAsync<TooManyRequestsException>(() => throttle.CheckAndRegisterSendAsync("0821234567", OtpSendType.Sms));
            ex.RetryAfterSeconds.ShouldNotBeNull();
            ex.RetryAfterSeconds.Value.ShouldBeInRange(595, 600);
        }

        [Fact]
        public async Task Throttle_should_say_when_to_retry_when_the_hourly_cap_outlasts_the_cooldownAsync()
        {
            var store = new Dictionary<string, List<DateTime>>();
            var throttle = CreateThrottle(cooldownSeconds: 60, maxSendsPerHour: 2, store);
            await throttle.CheckAndRegisterSendAsync("0821234567", OtpSendType.Sms);

            // the cooldown ends in 30 seconds, but the cap refuses sends until the oldest send drops out of the window in 10 minutes
            store[store.Keys.Single()] = new List<DateTime> { DateTime.UtcNow.AddMinutes(-50), DateTime.UtcNow.AddSeconds(-30) };

            var ex = await Should.ThrowAsync<TooManyRequestsException>(() => throttle.CheckAndRegisterSendAsync("0821234567", OtpSendType.Sms));
            ex.Message.ShouldContain("Too many");
            ex.RetryAfterSeconds.ShouldNotBeNull();
            ex.RetryAfterSeconds.Value.ShouldBeInRange(595, 600);
        }

        [Fact]
        public async Task Throttle_should_say_when_to_retry_when_the_cooldown_outlasts_the_hourly_capAsync()
        {
            var store = new Dictionary<string, List<DateTime>>();
            var throttle = CreateThrottle(cooldownSeconds: 2 * 60 * 60, maxSendsPerHour: 2, store);
            await throttle.CheckAndRegisterSendAsync("0821234567", OtpSendType.Sms);

            // the cap refuses sends for another 10 minutes, the cooldown for another 115 minutes
            store[store.Keys.Single()] = new List<DateTime> { DateTime.UtcNow.AddMinutes(-50), DateTime.UtcNow.AddMinutes(-5) };

            var ex = await Should.ThrowAsync<TooManyRequestsException>(() => throttle.CheckAndRegisterSendAsync("0821234567", OtpSendType.Sms));
            ex.Message.ShouldContain("recently sent");
            ex.RetryAfterSeconds.ShouldNotBeNull();
            ex.RetryAfterSeconds.Value.ShouldBeInRange(115 * 60 - 5, 115 * 60);
        }

        [Fact]
        public async Task Throttle_should_enforce_hourly_cap_per_destinationAsync()
        {
            var throttle = CreateThrottle(cooldownSeconds: 0, maxSendsPerHour: 3);

            for (var i = 0; i < 3; i++)
                await throttle.CheckAndRegisterSendAsync("user@example.com", OtpSendType.Email);

            var ex = await Should.ThrowAsync<TooManyRequestsException>(async () => { await throttle.CheckAndRegisterSendAsync("user@example.com", OtpSendType.Email); });
            ex.Message.ShouldContain("Too many");
        }

        [Fact]
        public async Task Throttle_should_treat_formatting_variations_as_same_destinationAsync()
        {
            var throttle = CreateThrottle(cooldownSeconds: 0, maxSendsPerHour: 2);

            await throttle.CheckAndRegisterSendAsync("082 123 4567", OtpSendType.Sms);
            await throttle.CheckAndRegisterSendAsync("082-123-4567", OtpSendType.Sms);
            await Should.ThrowAsync<UserFriendlyException>(async () => { await throttle.CheckAndRegisterSendAsync("0821234567", OtpSendType.Sms); });

            // email and email link share a budget, and case is ignored
            await throttle.CheckAndRegisterSendAsync("User@Example.com", OtpSendType.Email);
            await throttle.CheckAndRegisterSendAsync("user@example.com ", OtpSendType.EmailLink);
            await Should.ThrowAsync<UserFriendlyException>(async () => { await throttle.CheckAndRegisterSendAsync("USER@EXAMPLE.COM", OtpSendType.Email); });
        }


        [Fact]
        public async Task SendPin_and_ResendPin_should_go_through_throttleAsync()
        {
            var storage = new Dictionary<Guid, OtpDto>();
            var throttle = new Mock<IOtpSendThrottle>();
            var manager = CreateManager(storage, maxVerifyAttempts: 5, throttle.Object);

            var response = await manager.SendPinAsync(new SendPinInput { SendTo = "0821234567", SendType = OtpSendType.Sms });
            await manager.ResendPinAsync(new ResendPinInput { OperationId = response.OperationId });

            throttle.Verify(t => t.CheckAndRegisterSendAsync("0821234567", OtpSendType.Sms), Times.Exactly(2));
        }

        [Fact]
        public async Task SendPin_should_throttle_and_store_email_by_plain_addressAsync()
        {
            var storage = new Dictionary<Guid, OtpDto>();
            var throttle = new Mock<IOtpSendThrottle>();
            var manager = CreateManager(storage, maxVerifyAttempts: 5, throttle.Object);

            // display names would otherwise give the same mailbox separate throttle keys
            var first = await manager.SendPinAsync(new SendPinInput { SendTo = "N1 <victim@example.com>", SendType = OtpSendType.Email });
            await manager.SendPinAsync(new SendPinInput { SendTo = " N2 <victim@example.com>", SendType = OtpSendType.EmailLink });

            throttle.Verify(t => t.CheckAndRegisterSendAsync("victim@example.com", OtpSendType.Email), Times.Once);
            throttle.Verify(t => t.CheckAndRegisterSendAsync("victim@example.com", OtpSendType.EmailLink), Times.Once);
            storage[first.OperationId].SendTo.ShouldBe("victim@example.com");
        }

        [Fact]
        public async Task ResendPin_should_throttle_an_email_stored_with_a_display_name_by_plain_addressAsync()
        {
            // an OTP stored before email recipients were reduced to their plain address
            var storage = new Dictionary<Guid, OtpDto>();
            var operationId = Guid.NewGuid();
            storage[operationId] = new OtpDto { OperationId = operationId, Pin = Pin, SendType = OtpSendType.Email, SendTo = "Name <victim@example.com>", ExpiresOn = DateTime.Now.AddMinutes(5) };
            var throttle = new Mock<IOtpSendThrottle>();
            var manager = CreateManager(storage, maxVerifyAttempts: 5, throttle.Object);

            await manager.ResendPinAsync(new ResendPinInput { OperationId = operationId });

            throttle.Verify(t => t.CheckAndRegisterSendAsync("victim@example.com", OtpSendType.Email), Times.Once);
        }

        [Theory]
        [InlineData("a@example.com, b@example.com")]
        [InlineData("not an email")]
        public async Task SendPin_should_reject_email_recipient_that_is_not_one_mailboxAsync(string sendTo)
        {
            var storage = new Dictionary<Guid, OtpDto>();
            var throttle = new Mock<IOtpSendThrottle>();
            var manager = CreateManager(storage, maxVerifyAttempts: 5, throttle.Object);

            await Should.ThrowAsync<UserFriendlyException>(async () => { await manager.SendPinAsync(new SendPinInput { SendTo = sendTo, SendType = OtpSendType.Email }); });

            throttle.Verify(t => t.CheckAndRegisterSendAsync(It.IsAny<string>(), It.IsAny<OtpSendType>()), Times.Never);
            storage.ShouldBeEmpty();
        }

        #endregion

        #region Endpoint rate limiting

        [Theory]
        [InlineData(typeof(OtpAppService), nameof(OtpAppService.SendPinAsync))]
        [InlineData(typeof(OtpAppService), nameof(OtpAppService.ResendPinAsync))]
        [InlineData(typeof(OtpAppService), nameof(OtpAppService.VerifyPinAsync))]
        [InlineData(typeof(UserAppService), nameof(UserAppService.ResetPasswordSendOtpAsync))]
        [InlineData(typeof(UserAppService), nameof(UserAppService.SendSmsOtpAsync))]
        [InlineData(typeof(UserAppService), nameof(UserAppService.SendEmailLinkAsync))]
        [InlineData(typeof(UserAppService), nameof(UserAppService.ValidateResetCodeAsync))]
        [InlineData(typeof(UserAppService), nameof(UserAppService.ResetPasswordVerifyOtpAsync))]
        [InlineData(typeof(TokenAuthController), nameof(TokenAuthController.OtpAuthenticateSendPinAsync))]
        [InlineData(typeof(TokenAuthController), nameof(TokenAuthController.OtpAuthenticateAsync))]
        public void Anonymous_otp_endpoints_should_be_rate_limited(Type serviceType, string methodName)
        {
            var method = serviceType.GetMethod(methodName, BindingFlags.Public | BindingFlags.Instance);
            method.ShouldNotBeNull();
            method.GetCustomAttribute<AllowAnonymousAttribute>().ShouldNotBeNull($"{serviceType.Name}.{methodName} is expected to be anonymous");
            var rateLimiting = method.GetCustomAttribute<EnableRateLimitingAttribute>();
            rateLimiting.ShouldNotBeNull($"{serviceType.Name}.{methodName} must have [EnableRateLimiting]");
            rateLimiting.PolicyName.ShouldBe(SheshaRateLimitingPolicies.Otp, $"{serviceType.Name}.{methodName} sends or checks a one-time pin, so it must use the OTP policy");
        }

        #endregion

        #region Helpers

        private static (OtpManager manager, Dictionary<Guid, OtpDto> storage, Guid operationId) CreateManagerWithOtp(OtpSendType sendType, int maxVerifyAttempts)
        {
            var storage = new Dictionary<Guid, OtpDto>();
            var operationId = Guid.NewGuid();
            storage[operationId] = new OtpDto
            {
                OperationId = operationId,
                Pin = Pin,
                SendType = sendType,
                SendTo = "0821234567",
                ExpiresOn = DateTime.Now.AddMinutes(5),
            };

            return (CreateManager(storage, maxVerifyAttempts, Mock.Of<IOtpSendThrottle>()), storage, operationId);
        }

        private static OtpManager CreateManager(Dictionary<Guid, OtpDto> storage, int maxVerifyAttempts, IOtpSendThrottle throttle)
        {
            var otpStorage = new Mock<IOtpStorage>();
            otpStorage.Setup(s => s.SaveAsync(It.IsAny<OtpDto>())).Returns<OtpDto>(dto =>
            {
                storage[dto.OperationId] = dto;
                return Task.CompletedTask;
            });
            otpStorage.Setup(s => s.GetOrNullAsync(It.IsAny<Guid>()))
                .Returns<Guid>(id => Task.FromResult(storage.TryGetValue(id, out var dto) ? dto : null));
            otpStorage.Setup(s => s.UpdateAsync(It.IsAny<Guid>(), It.IsAny<Func<OtpDto, Task>>()))
                .Returns<Guid, Func<OtpDto, Task>>((id, action) => action(storage[id]));
            otpStorage.Setup(s => s.IncrementVerifyAttemptsAsync(It.IsAny<Guid>()))
                .Returns<Guid>(id => Task.FromResult(storage.TryGetValue(id, out var dto) ? ++dto.VerifyAttempts : 0));
            otpStorage.Setup(s => s.TryConsumeAsync(It.IsAny<Guid>())).Returns<Guid>(id =>
            {
                if (!storage.TryGetValue(id, out var dto) || dto.ConsumedOn.HasValue)
                    return Task.FromResult(false);

                dto.ConsumedOn = DateTime.Now;
                return Task.FromResult(true);
            });

            var generator = new Mock<IOtpGenerator>();
            generator.Setup(g => g.GeneratePin()).Returns(Pin);

            var smsGatewayFactory = new Mock<ISmsGatewayFactory>();
            smsGatewayFactory.Setup(f => f.GetSmsGatewayAsync()).ReturnsAsync(new NullSmsGateway());

            var otpSettings = MockOtpSettings(new OtpSettings
            {
                DefaultLifetime = 180,
                MaxVerifyAttempts = maxVerifyAttempts,
                DefaultBodyTemplate = OtpDefaults.DefaultBodyTemplate,
            });

            return new OtpManager(smsGatewayFactory.Object, Mock.Of<IEmailSender>(), otpStorage.Object, generator.Object, otpSettings, throttle);
        }

        private static CacheOtpStorage CreateCacheOtpStorage(OtpDto otp)
        {
            // stores copies, like a distributed cache, and yields between read and write so that unsynchronized
            // read-modify-write would lose updates
            var store = new ConcurrentDictionary<Guid, OtpDto>();
            store[otp.OperationId] = otp;
            OtpDto Copy(OtpDto d) => new OtpDto { OperationId = d.OperationId, Pin = d.Pin, ExpiresOn = d.ExpiresOn, SendStatus = d.SendStatus, VerifyAttempts = d.VerifyAttempts, ConsumedOn = d.ConsumedOn };

            var typedCache = new Mock<ITypedCache<Guid, OtpDto>>();
            typedCache.Setup(c => c.GetOrDefaultAsync(It.IsAny<Guid>()))
                .Returns<Guid>(async id =>
                {
                    await Task.Delay(1);
                    return store.TryGetValue(id, out var d) ? Copy(d) : null!;
                });
            typedCache.Setup(c => c.SetAsync(It.IsAny<Guid>(), It.IsAny<OtpDto>(), It.IsAny<TimeSpan?>(), It.IsAny<DateTimeOffset?>()))
                .Returns<Guid, OtpDto, TimeSpan?, DateTimeOffset?>(async (id, d, _, _) =>
                {
                    await Task.Delay(1);
                    store[id] = Copy(d);
                });

            var otpCache = new Mock<IOtpCache>();
            otpCache.Setup(c => c.Cache).Returns(typedCache.Object);

            return new CacheOtpStorage(otpCache.Object);
        }

        private static OtpSendThrottle CreateThrottle(int cooldownSeconds, int maxSendsPerHour, Dictionary<string, List<DateTime>>? store = null)
        {
            return CreateThrottle(cooldownSeconds, maxSendsPerHour, new InMemoryOtpSendLog(store ?? new Dictionary<string, List<DateTime>>()));
        }

        private static OtpSendThrottle CreateThrottle(int cooldownSeconds, int maxSendsPerHour, IOtpSendLog sendLog)
        {

            var securityAccessor = new Mock<ISettingAccessor<SecuritySettings>>();
            securityAccessor.Setup(a => a.GetValueAsync(It.IsAny<SettingManagementContext>()))
                .ReturnsAsync(new SecuritySettings { OtpCooldownSeconds = cooldownSeconds });
            var securitySettings = new Mock<ISecuritySettings>();
            securitySettings.SetupGet(s => s.SecuritySettings).Returns(securityAccessor.Object);

            var otpSettings = MockOtpSettings(new OtpSettings { MaxSendsPerDestinationPerHour = maxSendsPerHour });

            return new OtpSendThrottle(sendLog, otpSettings, securitySettings.Object);
        }

        /// <summary>
        /// Send times per destination, like <see cref="DbOtpSendLog"/>. Tests can change the times directly
        /// </summary>
        private class InMemoryOtpSendLog : IOtpSendLog
        {
            private readonly Dictionary<string, List<DateTime>> _store;
            private readonly Dictionary<Guid, (string Destination, DateTime SentOn)> _added = new();

            public InMemoryOtpSendLog(Dictionary<string, List<DateTime>> store)
            {
                _store = store;
            }

            public Task<List<OtpSendRecord>> GetSendsAsync(string destination, DateTime sinceUtc)
            {
                var times = _store.TryGetValue(destination, out var list) ? list.Where(t => t > sinceUtc).ToList() : new List<DateTime>();
                var records = times.Select(t => new OtpSendRecord(FindId(destination, t) ?? Guid.NewGuid(), t)).ToList();
                return Task.FromResult(records);
            }

            public Task<Guid> AddAsync(string destination, DateTime sentOnUtc)
            {
                if (!_store.TryGetValue(destination, out var list))
                    _store[destination] = list = new List<DateTime>();
                list.Add(sentOnUtc);

                var id = Guid.NewGuid();
                _added[id] = (destination, sentOnUtc);
                AfterAdd?.Invoke(destination);
                return Task.FromResult(id);
            }

            /// <summary>
            /// Called after a send is recorded, e.g. to simulate a send registered by another instance
            /// </summary>
            public Action<string>? AfterAdd { get; set; }

            public Task<int> DeleteOlderThanAsync(DateTime utc)
            {
                var deleted = 0;
                foreach (var times in _store.Values)
                    deleted += times.RemoveAll(t => t < utc);
                return Task.FromResult(deleted);
            }

            public Task RemoveAsync(Guid id)
            {
                if (_added.Remove(id, out var send) && _store.TryGetValue(send.Destination, out var list))
                    list.Remove(send.SentOn);
                return Task.CompletedTask;
            }

            private Guid? FindId(string destination, DateTime sentOn)
            {
                foreach (var added in _added)
                    if (added.Value.Destination == destination && added.Value.SentOn == sentOn)
                        return added.Key;
                return null;
            }
        }

        private static IOtpSettings MockOtpSettings(OtpSettings value)
        {
            var accessor = new Mock<ISettingAccessor<OtpSettings>>();
            accessor.Setup(a => a.GetValueAsync(It.IsAny<SettingManagementContext>())).ReturnsAsync(value);
            accessor.Setup(a => a.GetValue(It.IsAny<SettingManagementContext>())).Returns(value);

            var settings = new Mock<IOtpSettings>();
            settings.SetupGet(s => s.OneTimePins).Returns(accessor.Object);
            return settings.Object;
        }

        #endregion
    }
}
