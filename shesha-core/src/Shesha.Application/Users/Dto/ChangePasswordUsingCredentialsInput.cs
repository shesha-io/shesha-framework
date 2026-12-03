using System.ComponentModel.DataAnnotations;

namespace Shesha.Users.Dto
{
    /// <summary>
    /// Input for a self-service password change by a user who is not logged in
    /// </summary>
    public class ChangePasswordUsingCredentialsInput
    {
        [Required(AllowEmptyStrings = false)]
        public string Username { get; set; }

        [Required(AllowEmptyStrings = false)]
        public string CurrentPassword { get; set; }

        [Required(AllowEmptyStrings = false)]
        public string NewPassword { get; set; }
    }
}
