/**
 * Cockatiel Email & OTP Service
 * Handles transactional emails with branded HTML templates and safe dev fallbacks.
 */

import nodemailer, { Transporter } from 'nodemailer';
import { env } from '../config/env.js';

interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text: string;
}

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

  /**
   * Sends via SMTP when configured. Without SMTP, the email is printed to the console only in DEV_MODE.
   */
  async sendMail(options: EmailOptions): Promise<{ success: boolean; simulated?: boolean }> {
    const { to, subject, text, html } = options;

    if (!this.transporter) {
      if (env.devMode) {
        console.log(`
================== 🦜 COCKATIEL EMAIL (DEV_MODE) ==================`);
        console.log(`To: ${to}`);
        console.log(`Subject: ${subject}`);
        console.log(`Body:
${text}`);
        console.log(`=================================================================
`);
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

  /**
   * Send Account Verification OTP
   */
  async sendVerificationEmail(
    toEmail: string,
    code: string,
    displayName: string = 'User'
  ): Promise<{ success: boolean }> {
    const subject = 'Welcome to Cockatiel - verify your email';
    const text = `Hi ${displayName},\n\nWelcome to Cockatiel! Your email verification code is: ${code}\n\nThis code will expire in 15 minutes. If you did not create a Cockatiel account, please ignore this email.\n\nHappy chirping!\nThe Cockatiel Team`;

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; background-color: #FAF9F6; padding: 32px 24px; border-radius: 16px;">
        <div style="text-align: center; margin-bottom: 24px;">
          <h1 style="color: #F97316; margin: 0; font-size: 28px; font-weight: 800;">Cockatiel 🦜</h1>
          <p style="color: #64748B; font-size: 14px; margin-top: 4px;">Real-Time Messaging & Calling</p>
        </div>
        <div style="background-color: #FFFFFF; border-radius: 12px; padding: 28px 20px; border: 1px solid #E2E8F0; text-align: center;">
          <h2 style="color: #0F172A; font-size: 20px; margin-top: 0;">Welcome, ${escapeHtml(displayName)}!</h2>
          <p style="color: #475569; font-size: 15px; line-height: 1.5;">Please use the 6-digit verification code below to verify your email address and activate your Cockatiel account.</p>
          <div style="display: inline-block; background-color: #FFF2EB; border: 2px dashed #F97316; border-radius: 12px; padding: 14px 28px; margin: 20px 0;">
            <span style="font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #EA580C; font-family: monospace;">${code}</span>
          </div>
          <p style="color: #94A3B8; font-size: 13px; margin-bottom: 0;">⏳ This code is valid for <strong>15 minutes</strong>. Do not share this code with anyone.</p>
        </div>
        <div style="text-align: center; margin-top: 24px; color: #94A3B8; font-size: 12px;">
          <p style="margin: 0;">Cockatiel App • Instant messaging for everyone</p>
        </div>
      </div>
    `;

    return this.sendMail({ to: toEmail, subject, html, text });
  }

  /**
   * Send Password Reset Code
   */
  async sendPasswordResetEmail(
    toEmail: string,
    code: string,
    displayName: string = 'User'
  ): Promise<{ success: boolean }> {
    const subject = 'Cockatiel password reset code';
    const text = `Hi ${displayName},\n\nWe received a request to reset your Cockatiel password.\n\nYour 6-digit reset code is: ${code}\n\nThis code will expire in 15 minutes. If you did not request a password reset, please ignore this email and your password will remain unchanged.\n\nThe Cockatiel Team`;

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; background-color: #FAF9F6; padding: 32px 24px; border-radius: 16px;">
        <div style="text-align: center; margin-bottom: 24px;">
          <h1 style="color: #F97316; margin: 0; font-size: 28px; font-weight: 800;">Cockatiel 🦜</h1>
          <p style="color: #64748B; font-size: 14px; margin-top: 4px;">Account Security & Recovery</p>
        </div>
        <div style="background-color: #FFFFFF; border-radius: 12px; padding: 28px 20px; border: 1px solid #E2E8F0; text-align: center;">
          <h2 style="color: #0F172A; font-size: 20px; margin-top: 0;">Reset Your Password 🔑</h2>
          <p style="color: #475569; font-size: 15px; line-height: 1.5;">We received a request to reset your password. Use the verification code below to set a new password:</p>
          <div style="display: inline-block; background-color: #FEF3C7; border: 2px dashed #D97706; border-radius: 12px; padding: 14px 28px; margin: 20px 0;">
            <span style="font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #B45309; font-family: monospace;">${code}</span>
          </div>
          <p style="color: #94A3B8; font-size: 13px; margin-bottom: 0;">⏳ This code expires in <strong>15 minutes</strong>. If you did not request this, you can safely ignore this email.</p>
        </div>
        <div style="text-align: center; margin-top: 24px; color: #94A3B8; font-size: 12px;">
          <p style="margin: 0;">Cockatiel App • Instant messaging for everyone</p>
        </div>
      </div>
    `;

    return this.sendMail({ to: toEmail, subject, html, text });
  }
}

export const emailService = new EmailService();

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}
