const escapeHtml = (value) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');

const buildOtpEmail = ({
  otp,
  firstName,
  purpose = 'verify your email',
}) => ({
  subject: 'Your Verdits verification code',

  html: `
    <div style="margin:0;padding:0;background:#f3f8fb;font-family:Arial,sans-serif;color:#062552;">
      <div style="max-width:560px;margin:0 auto;padding:32px 18px;">
        <div style="background:#ffffff;border:1px solid #d7e9ef;border-radius:18px;padding:28px;box-shadow:0 18px 45px rgba(6,37,82,0.08);">

          <h1 style="margin:0 0 12px;font-size:24px;color:#062552;">
            Verdits verification
          </h1>

          <p style="margin:0 0 18px;font-size:15px;line-height:1.6;color:#5f7488;">
            Hi ${escapeHtml(firstName || 'there')}, use this code to
            ${escapeHtml(purpose)}. It expires in 5 minutes.
          </p>

          <div style="letter-spacing:8px;font-size:34px;font-weight:800;color:#15a276;background:#f7fbfc;border:1px solid #d7e9ef;border-radius:14px;padding:18px;text-align:center;">
            ${escapeHtml(otp)}
          </div>

          <p style="margin:18px 0 0;font-size:13px;line-height:1.5;color:#5f7488;">
            If you did not request this, you can safely ignore this email.
          </p>

        </div>
      </div>
    </div>
  `,
});

const sendOtpEmail = async ({ to, otp, firstName, purpose }) => {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL;
  const senderName = process.env.BREVO_SENDER_NAME || 'Verdits';

  // Development fallback
  if (!apiKey || !senderEmail) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'Brevo configuration is required to send verification emails'
      );
    }

    console.log(`Email OTP for ${to}: ${otp}`);
    return;
  }

  const email = buildOtpEmail({
    otp,
    firstName,
    purpose,
  });

  try {
    const response = await fetch(
      'https://api.brevo.com/v3/smtp/email',
      {
        method: 'POST',

        headers: {
          accept: 'application/json',
          'api-key': apiKey,
          'content-type': 'application/json',
        },

        body: JSON.stringify({
          sender: {
            name: senderName,
            email: senderEmail,
          },

          to: [
            {
              email: to,
              name: firstName || undefined,
            },
          ],

          subject: email.subject,
          htmlContent: email.html,
        }),
      }
    );

    const responseText = await response.text();

    if (!response.ok) {
      console.error('[brevo] Email send failed:', {
        status: response.status,
        response: responseText,
      });

      throw new Error(
        `Brevo email send failed with status ${response.status}`
      );
    }

    let result = {};

    try {
      result = JSON.parse(responseText);
    } catch {
      result = {
        raw: responseText,
      };
    }

    console.log('[brevo] Email sent successfully:', {
      to,
      messageId: result.messageId,
    });

  } catch (error) {
    console.error('[brevo] Email delivery error:', {
      message: error.message,
      name: error.name,
    });

    throw error;
  }
};

module.exports = {
  sendOtpEmail,
};