using Castle.Core.Logging;
using Shesha.Configuration;
using Shesha.Configuration.Email;
using Shesha.Domain;
using Shesha.Email.Dtos;
using Shesha.Notifications.Dto;
using Shesha.Notifications.MessageParticipants;
using Shesha.Utilities;
using System;
using System.Collections.Generic;
using System.Net;
using System.Net.Mail;
using System.Text;
using System.Threading.Tasks;

namespace Shesha.Notifications
{
    public class EmailChannelSender : INotificationChannelSender
    {
        private readonly IEmailSettings _emailSettings;
        public ILogger Logger { get; set; } = NullLogger.Instance;

        public EmailChannelSender(IEmailSettings emailSettings)
        {
            _emailSettings = emailSettings;
        }

        public string? GetRecipientId(Person person)
        {
            return person?.EmailAddress1;
        }

        private async Task<EmailSettings> GetSettingsAsync()
        {
            return await _emailSettings.EmailSettings.GetValueAsync();
        }

        public async Task<SendStatus> SendAsync(IMessageSender? sender, IMessageReceiver receiver, NotificationMessage message, List<EmailAttachment>? attachments = null)
        {
            var settings = await GetSettingsAsync();

            if (settings == null)
                return SendStatus.Failed("Email settings are not configured");

            if (!settings.EmailsEnabled)
            {
                Logger.Warn("Emails are disabled");
                return SendStatus.Failed("Emails are disabled");
            }

            var toAddress = !string.IsNullOrWhiteSpace(settings.RedirectAllMessagesTo)
                ? settings.RedirectAllMessagesTo
                : receiver.GetAddress(this);
            if (string.IsNullOrWhiteSpace(toAddress))
                return SendStatus.Failed("Recipient address is empty");

            var smtpSettings = await _emailSettings.SmtpSettings.GetValueAsync();

            try
            {
                using (var mail = BuildMessageWith(smtpSettings, sender?.GetAddress(this), toAddress, message.Subject, message.Message, message.Cc))
                {
                    if (attachments != null)
                    {
                        foreach (var attachment in attachments)
                        {
                            mail.Attachments.Add(new Attachment(attachment.Stream, attachment.FileName));
                        }
                    }
                    await SendEmailAsync(mail, smtpSettings);
                    return SendStatus.Success();
                }
            }
            catch (Exception e)
            {
                Logger.Error("Failed to send email", e);
                return SendStatus.Failed(e.Message);
            }
        }

        #region private methods

        /// <summary>
        /// 
        /// </summary>
        /// <param name="mail"></param>
        /// <param name="smtpSettings"></param>
        private async Task SendEmailAsync(MailMessage mail, SmtpSettings smtpSettings)
        {
            try
            {
                using (var smtpClient = GetSmtpClient(smtpSettings))
                {
                    // Note: use async send to avoid blocking a thread pool thread for the whole SMTP conversation
                    await smtpClient.SendMailAsync(mail);
                }
            }
            catch (Exception ex)
            {
                Logger.Error($"Error sending email: {ex.Message}", ex);
                throw new InvalidOperationException($"An error occurred while sending the email. Message: {ex.Message} ", ex);
            }
        }

        /// <summary>
        /// Returns SmtpClient configured according to the current application settings
        /// </summary>
        private SmtpClient GetSmtpClient(SmtpSettings smtpSettings)
        {
            var client = new SmtpClient(smtpSettings.Host, smtpSettings.Port)
            {
                EnableSsl = smtpSettings.EnableSsl,
                Credentials = string.IsNullOrWhiteSpace(smtpSettings.Domain)
                    ? new NetworkCredential(smtpSettings.UserName, smtpSettings.Password)
                    : new NetworkCredential(smtpSettings.UserName, smtpSettings.Password, smtpSettings.Domain)
            };

            return client;
        }

        /// <summary>
        /// 
        /// </summary>
        /// <param name="smtpSettings"></param>
        /// <param name="fromAddress"></param>
        /// <param name="toAddress"></param>
        /// <param name="subject"></param>
        /// <param name="body"></param>
        /// <param name="cc"></param>
        /// <returns></returns>
        private MailMessage BuildMessageWith(SmtpSettings smtpSettings, string? fromAddress, string toAddress, string subject, string body, string? cc = null)
        {
            var message = new MailMessage
            {
                Subject = (subject ?? "").Replace("\r", " ").Replace("\n", " ").RemoveDoubleSpaces(),
                Body = body.WrapAsHtmlDocument(),
                IsBodyHtml = true,
            };

            if (string.IsNullOrWhiteSpace(fromAddress) || !smtpSettings.UseSmtpRelay)
            {
                if (StringHelper.IsValidEmail(smtpSettings.DefaultFromAddress))
                {
                    message.From = new MailAddress(
                        smtpSettings.DefaultFromAddress,
                        smtpSettings.DefaultFromDisplayName,
                        Encoding.UTF8
                    );
                }
                else
                {
                    if (!StringHelper.IsValidEmail(smtpSettings.UserName))
                        throw new ArgumentException("Default from address is not valid email and neither is there a smtp username a valid email address");

                    message.From = new MailAddress(
                        smtpSettings.UserName == null ? "" : smtpSettings.UserName,
                        null,
                        Encoding.UTF8
                    );
                }
            }
            else if (StringHelper.IsValidEmail(fromAddress))
            {
                message.From = new MailAddress(fromAddress);
            }
            else
            {
                throw new ArgumentException("Invalid email address provided.");
            }

            string[] tos = toAddress.Split(';');

            foreach (string to in tos)
            {
                if (StringHelper.IsValidEmail(to))
                {
                    message.To.Add(new MailAddress(to.Trim()));
                }
                else
                {
                    throw new ArgumentException($"Invalid 'to' email address: {to}");
                }
            }

            if (!string.IsNullOrEmpty(cc))
            {
                string[] copies = cc.Split(',');
                foreach (var copyAddress in copies)
                {
                    var trimmedCopy = copyAddress.Trim();
                    if (StringHelper.IsValidEmail(trimmedCopy))
                    {
                        message.CC.Add(new MailAddress(trimmedCopy));
                    }
                    else
                    {
                        throw new ArgumentException($"Invalid 'cc' email address: {trimmedCopy}");
                    }
                }
            }

            return message;
        }

        #endregion
    }
}
