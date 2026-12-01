/**
 * Cockatiel transactional emails (verification and password-reset codes).
 * Sends over SMTP; without SMTP the email is printed to the console in DEV_MODE only.
 */

import nodemailer, { Transporter } from 'nodemailer';
import { env } from '../config/env.js';

interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text: string;
}

const CODE_TTL_MINUTES = 15;

export class EmailService {
  private transporter: Transporter | null = null;

  constructor() {
    const { host, port, user, pass } = env.smtp;
    if (host && user && pass) {
      this.transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
      });
    } else if (!env.devMode) {
      console.warn('⚠️  [EmailService] SMTP is not configured and DEV_MODE is off: verification emails cannot be delivered.');
    }
  }

  async sendMail(options: EmailOptions): Promise<{ success: boolean; simulated?: boolean }> {
    const { to, subject, text, html } = options;

    if (!this.transporter) {
      if (env.devMode) {
        console.log(`\n================== COCKATIEL EMAIL (DEV_MODE) ==================`);
        console.log(`To: ${to}`);
        console.log(`Subject: ${subject}`);
        console.log(`Body:\n${text}`);
        console.log(`=================================================================\n`);
        return { success: true, simulated: true };
      }
      return { success: false };
    }

    try {
      await this.transporter.sendMail({
        from: env.smtp.from || env.smtp.user,
        to,
        subject,
        text,
        html,
      });
      return { success: true };
    } catch (err) {
      console.error(`❌ [EmailService] Failed to send email to ${to}:`, err);
      return { success: false };
    }
  }

  async sendVerificationEmail(toEmail: string, code: string, displayName: string = 'there'): Promise<{ success: boolean }> {
    return this.sendMail({
      to: toEmail,
      // The code in the subject shows up in the notification, and lets keyboards offer it as a suggestion
      subject: `${code} is your Cockatiel verification code`,
      ...renderCodeEmail({
        heading: 'Verify your email',
        name: displayName,
        intro: 'Enter this code in the Cockatiel app to finish creating your account.',
        code,
        ignoreNote: "If you didn't create a Cockatiel account, you can ignore this email.",
      }),
    });
  }

  async sendPasswordResetEmail(toEmail: string, code: string, displayName: string = 'there'): Promise<{ success: boolean }> {
    return this.sendMail({
      to: toEmail,
      subject: `${code} is your Cockatiel password reset code`,
      ...renderCodeEmail({
        heading: 'Reset your password',
        name: displayName,
        intro: 'Enter this code in the Cockatiel app to choose a new password.',
        code,
        ignoreNote: "If you didn't ask to reset your password, you can ignore this email. Your password won't change.",
      }),
    });
  }
}

export const emailService = new EmailService();

interface CodeEmail {
  heading: string;
  name: string;
  intro: string;
  code: string;
  ignoreNote: string;
}

/**
 * One layout for every code email. Table-based with inline styles so it renders the same in
 * Gmail, Outlook, Apple Mail and phone mail apps. The code is a single run of digits (spacing
 * comes from letter-spacing), so copying it gives exactly "123456".
 */
function renderCodeEmail({ heading, name, intro, code, ignoreNote }: CodeEmail): { html: string; text: string } {
  const logoUrl = `${env.publicUrl}/email/logo.png`;
  const safeName = escapeHtml(name || 'there');
  const font = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(heading)}</title>
</head>
<body style="margin:0; padding:0; background-color:#F8FAFC;">
<div style="display:none; max-height:0; overflow:hidden; opacity:0; color:transparent;">Your code is ${code}. It expires in ${CODE_TTL_MINUTES} minutes.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F8FAFC;">
  <tr>
    <td align="center" style="padding:32px 16px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px;">
        <tr>
          <td align="center" style="padding-bottom:20px;">
            <img src="${logoUrl}" width="56" height="56" alt="Cockatiel" style="display:block; border:0; outline:none; width:56px; height:56px;">
          </td>
        </tr>
        <tr>
          <td style="background-color:#FFFFFF; border:1px solid #E2E8F0; border-radius:16px; padding:32px 28px; font-family:${font};">
            <h1 style="margin:0 0 16px; font-size:22px; line-height:28px; font-weight:700; color:#0F172A;">${escapeHtml(heading)}</h1>
            <p style="margin:0 0 8px; font-size:15px; line-height:22px; color:#334155;">Hi ${safeName},</p>
            <p style="margin:0 0 24px; font-size:15px; line-height:22px; color:#334155;">${escapeHtml(intro)}</p>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td align="center" style="background-color:#FFF7ED; border:1px solid #FED7AA; border-radius:12px; padding:18px 12px;">
                  <span style="font-family:'SF Mono', Menlo, Consolas, 'Courier New', monospace; font-size:34px; line-height:40px; font-weight:700; letter-spacing:10px; padding-left:10px; color:#0F172A;">${code}</span>
                </td>
              </tr>
            </table>
            <p style="margin:16px 0 0; font-size:13px; line-height:20px; color:#64748B; text-align:center;">This code expires in ${CODE_TTL_MINUTES} minutes. Never share it with anyone.</p>
            <hr style="border:none; border-top:1px solid #E2E8F0; margin:28px 0 20px;">
            <p style="margin:0; font-size:13px; line-height:20px; color:#64748B;">${escapeHtml(ignoreNote)}</p>
          </td>
        </tr>
        <tr>
          <td align="center" style="padding:20px 12px 0; font-family:${font}; font-size:12px; line-height:18px; color:#94A3B8;">
            <strong style="color:#EA580C;">Cockatiel</strong> &middot; Chat and call your flock.<br>
            This is an automated message, please don't reply.
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;

  const text = [
    `${heading}`,
    '',
    `Hi ${name || 'there'},`,
    '',
    intro,
    '',
    `Your code: ${code}`,
    '',
    `This code expires in ${CODE_TTL_MINUTES} minutes. Never share it with anyone.`,
    '',
    ignoreNote,
    '',
    '— Cockatiel · Chat and call your flock.',
  ].join('\n');

  return { html, text };
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}
