
const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

type Params = {
  firstName: string;
  verifyUrl: string;
  appName?: string;
  expiresIn?: string; // e.g. "24 hours"
};

export function verificationEmail({
  firstName,
  verifyUrl,
  appName = "NACOS DU Library Print Service",
  expiresIn = "10 minutes",
}: Params) {
  const name = escapeHtml(firstName);
  const app = escapeHtml(appName);
  const url = escapeHtml(verifyUrl);

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="x-apple-disable-message-reformatting" />
  <title>Verify your email</title>
</head>
<body style="margin:0;padding:0;background-color:#F4F4F8;font-family:'Bricolage Grotesque',Helvetica,Arial,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">
    Confirm your email address to finish setting up your account.
  </div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F4F4F8;">
    <tr>
      <td align="center" style="padding:32px 16px;">

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
               style="max-width:560px;background-color:#FFFFFF;border-radius:16px;overflow:hidden;">

          <!-- Header -->
          <tr>
            <td align="center"
                style="background-color:#4F46E5;background-image:linear-gradient(to right,#4F46E5,#3E70EC);padding:32px 24px;">
              <h1 style="margin:0;font-size:24px;line-height:1.3;font-weight:700;color:#FFFFFF;">${app}</h1>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:40px 32px 16px 32px;color:#000000;">
              <h2 style="margin:0 0 16px 0;font-size:22px;line-height:1.3;font-weight:600;color:#000000;">
                Verify your email address
              </h2>
              <p style="margin:0 0 12px 0;font-size:16px;line-height:1.6;color:#000000;">
                Hi ${name},
              </p>
              <p style="margin:0 0 28px 0;font-size:16px;line-height:1.6;color:#000000;">
                Thanks for signing up. Confirm your email address to finish setting up your account.
              </p>
            </td>
          </tr>

          <!-- Button -->
          <tr>
            <td align="center" style="padding:0 32px 28px 32px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="center" bgcolor="#4F46E5" style="border-radius:8px;">
                    <a href="${url}" target="_blank"
                       style="display:inline-block;padding:14px 32px;font-size:16px;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:8px;background-color:#4F46E5;border:1px solid #4F46E5;">
                      Verify email
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Expiry + fallback link -->
          <tr>
            <td style="padding:0 32px 32px 32px;">
              <p style="margin:0 0 16px 0;font-size:14px;line-height:1.6;color:#999999;">
                This link expires in ${escapeHtml(expiresIn)}. If you didn't create an account, you can safely ignore this email.
              </p>
              <p style="margin:0 0 4px 0;font-size:14px;line-height:1.6;color:#999999;">
                Button not working? Copy and paste this link into your browser:
              </p>
              <p style="margin:0;font-size:13px;line-height:1.5;word-break:break-all;">
                <a href="${url}" target="_blank" style="color:#3E70EC;text-decoration:underline;">${url}</a>
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="border-top:1px solid #E5E5EA;padding:20px 32px;">
              <p style="margin:0;font-size:12px;line-height:1.5;color:#999999;text-align:center;">
                &copy; ${new Date().getFullYear()} ${app}. All rights reserved.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = `Hi ${firstName},

Confirm your email address to finish setting up your account:

${verifyUrl}

This link expires in ${expiresIn}. If you didn't create an account, ignore this email.`;

  return { subject: `Verify your email for ${appName}`, html, text };
}