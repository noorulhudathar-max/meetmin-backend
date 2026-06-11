import { Resend } from 'resend'

const resend = new Resend('re_LJNoanEX_G9cmx9pqaEpUCZKaqgPQXWfG')

const FROM = process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev'

export const sendMeetingReadyEmail = async (
  toEmail: string,
  meetingTitle: string,
  meetingId: string,
  summary: string,
  actionItemsCount: number
) => {
  try {
    const appUrl = process.env.FRONTEND_URL || 'http://localhost:5173'

    await resend.emails.send({
      from: `MeetMin AI <${FROM}>`,
      to: toEmail,
      subject: `✅ Your meeting "${meetingTitle}" is ready`,
      html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <style>
    body { font-family: 'DM Sans', Arial, sans-serif; margin: 0; padding: 0; background: #f5f5ff; }
    .container { max-width: 580px; margin: 40px auto; background: white; border-radius: 20px; overflow: hidden; box-shadow: 0 4px 40px rgba(100,87,249,0.1); }
    .header { background: linear-gradient(135deg, #6457F9, #8B7FF7); padding: 40px 40px 32px; text-align: center; }
    .header h1 { color: white; margin: 0 0 8px; font-size: 28px; font-weight: 800; letter-spacing: -0.5px; }
    .header p { color: rgba(255,255,255,0.8); margin: 0; font-size: 15px; }
    .body { padding: 36px 40px; }
    .card { background: #f8f7ff; border-radius: 14px; padding: 20px 24px; margin-bottom: 20px; border: 1px solid #e8e6ff; }
    .card h3 { margin: 0 0 10px; font-size: 15px; color: #6457F9; font-weight: 700; }
    .card p { margin: 0; font-size: 14px; color: #555; line-height: 1.7; }
    .stat { display: inline-block; background: white; border-radius: 10px; padding: 12px 20px; margin: 6px; text-align: center; border: 1px solid #e8e6ff; }
    .stat-num { font-size: 24px; font-weight: 800; color: #6457F9; display: block; }
    .stat-label { font-size: 12px; color: #888; margin-top: 2px; }
    .btn { display: block; width: fit-content; margin: 24px auto 0; background: linear-gradient(135deg, #6457F9, #8B7FF7); color: white; text-decoration: none; padding: 14px 32px; border-radius: 12px; font-weight: 700; font-size: 15px; text-align: center; }
    .footer { padding: 24px 40px; background: #fafafa; border-top: 1px solid #f0f0f0; text-align: center; }
    .footer p { margin: 0; font-size: 12px; color: #aaa; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Meeting Ready! ✨</h1>
      <p>Your AI-generated minutes are ready to view</p>
    </div>
    <div class="body">
      <p style="font-size:15px;color:#333;margin:0 0 24px;line-height:1.7">
        Hi there! Your meeting <strong>"${meetingTitle}"</strong> has been processed by MeetMin AI.
        Here's a quick overview:
      </p>

      <div style="text-align:center;margin-bottom:24px">
        <div class="stat">
          <span class="stat-num">✅</span>
          <span class="stat-label">Processed</span>
        </div>
        <div class="stat">
          <span class="stat-num">${actionItemsCount}</span>
          <span class="stat-label">Action Items</span>
        </div>
      </div>

      <div class="card">
        <h3>📋 AI Summary</h3>
        <p>${summary || 'Your meeting has been transcribed and summarized successfully.'}</p>
      </div>

      <a href="${appUrl}/meetings/${meetingId}" class="btn">
        View Full Minutes →
      </a>
    </div>
    <div class="footer">
      <p>MeetMin AI — Turn your meetings into actionable minutes</p>
      <p style="margin-top:6px">You received this because you uploaded a meeting to MeetMin AI</p>
    </div>
  </div>
</body>
</html>
      `
    })
    console.log(`📧 Email sent to ${toEmail}`)
  } catch (err: any) {
    console.error('Email error:', err.message)
  }
}

export const sendFailedEmail = async (toEmail: string, meetingTitle: string) => {
  try {
    await resend.emails.send({
      from: `MeetMin AI <${FROM}>`,
      to: toEmail,
      subject: `❌ Processing failed for "${meetingTitle}"`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:500px;margin:40px auto;padding:32px;background:#fff;border-radius:16px;border:1px solid #f0f0f0">
          <h2 style="color:#ef4444">Processing Failed</h2>
          <p>Unfortunately, we couldn't process your meeting <strong>"${meetingTitle}"</strong>.</p>
          <p style="color:#666">This can happen with very long files or unsupported formats. Please try uploading again.</p>
          <p style="color:#888;font-size:12px;margin-top:24px">MeetMin AI Support</p>
        </div>
      `
    })
  } catch (err: any) {
    console.error('Email error:', err.message)
  }
}