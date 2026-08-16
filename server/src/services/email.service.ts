import { env } from '../config/env.js';
import { createLogger } from '../utils/logger.js';

const logger = createLogger('EmailService');

const RESEND_ENDPOINT = 'https://api.resend.com/emails';

export function isEmailConfigured(): boolean {
  return Boolean(env.RESEND_API_KEY && env.EMAIL_FROM);
}

/**
 * Transactional email via Resend's HTTP API.
 *
 * Uses fetch rather than the Resend SDK: this sends two kinds of message, the
 * request is four fields, and a dependency for that is not worth the install
 * or the supply-chain surface.
 *
 * When email is not configured the reset link is logged instead of sent. That
 * keeps local development working without an email provider — but it means a
 * production deployment MUST set these vars, or password resets silently go
 * nowhere. The startup warning in server.ts exists for exactly that reason.
 */
async function send(options: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<void> {
  if (!isEmailConfigured()) {
    logger.warn(
      `Email not configured — would have sent "${options.subject}" to ${options.to}`
    );
    logger.warn(`Message body:\n${options.text}`);
    return;
  }

  const response = await fetch(RESEND_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to: [options.to],
      subject: options.subject,
      html: options.html,
      text: options.text,
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`Resend returned ${response.status}: ${detail}`);
  }
}

function layout(heading: string, body: string, cta?: { url: string; label: string }): string {
  return `<!doctype html>
<html><body style="margin:0;padding:24px;background:#f6f7f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:12px;padding:32px;">
    <h1 style="margin:0 0 16px;font-size:20px;color:#0f172a;">${heading}</h1>
    <div style="font-size:15px;line-height:1.6;color:#475569;">${body}</div>
    ${
      cta
        ? `<p style="margin:28px 0 0;">
             <a href="${cta.url}" style="display:inline-block;background:#6366f1;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:600;font-size:15px;">${cta.label}</a>
           </p>
           <p style="margin:20px 0 0;font-size:13px;color:#94a3b8;">
             If the button does not work, paste this into your browser:<br>
             <span style="word-break:break-all;">${cta.url}</span>
           </p>`
        : ''
    }
    <p style="margin:32px 0 0;font-size:13px;color:#94a3b8;">— The ChatFlow team</p>
  </div>
</body></html>`;
}

export class EmailService {
  async sendPasswordReset(to: string, resetUrl: string): Promise<void> {
    await send({
      to,
      subject: 'Reset your ChatFlow password',
      html: layout(
        'Reset your password',
        `<p>We received a request to reset the password for your ChatFlow account. This link expires in one hour.</p>
         <p>If you did not request this, you can safely ignore this email — your password will not change.</p>`,
        { url: resetUrl, label: 'Reset password' }
      ),
      text: `Reset your ChatFlow password\n\nOpen this link within the next hour:\n${resetUrl}\n\nIf you did not request this, ignore this email — your password will not change.`,
    });
  }

  async sendWelcome(to: string, name: string): Promise<void> {
    const url = `${env.APP_URL}/dashboard`;
    await send({
      to,
      subject: 'Welcome to ChatFlow',
      html: layout(
        `Welcome, ${name}`,
        `<p>Your ChatFlow account is ready. Three steps to a working chatbot:</p>
         <ol style="padding-left:20px;">
           <li>Create a bot</li>
           <li>Add a page from your website, or upload a PDF</li>
           <li>Paste the embed snippet onto your site</li>
         </ol>`,
        { url, label: 'Open your dashboard' }
      ),
      text: `Welcome to ChatFlow, ${name}.\n\nThree steps to a working chatbot:\n1. Create a bot\n2. Add a page from your website, or upload a PDF\n3. Paste the embed snippet onto your site\n\n${url}`,
    });
  }
}
