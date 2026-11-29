import { FastifyRequest, FastifyReply } from 'fastify';
import bcrypt from 'bcryptjs';
import { User, IUser } from '../models/User.js';
import { emailService } from '../services/email.service.js';
import { createOtp, checkOtp, OTP_ERROR_MESSAGES } from '../services/otp.service.js';
import {
  RegisterSchema,
  LoginSchema,
  VerifyEmailSchema,
  ForgotPasswordSchema,
  ResetPasswordSchema,
  ResendVerificationSchema,
  UpdateProfileSchema,
} from '../schemas/index.js';

function serializeUser(user: IUser) {
  return {
    id: user._id.toString(),
    email: user.email,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    about: user.about,
    isOnline: user.isOnline,
    lastSeen: user.lastSeen,
    settings: user.settings || {},
  };
}

function signToken(request: FastifyRequest, user: IUser): string {
  return request.server.jwt.sign({
    userId: user._id.toString(),
    email: user.email,
  });
}

async function sendVerificationCode(user: IUser): Promise<boolean> {
  const { code, record } = createOtp();
  user.verificationCode = record;
  await user.save();
  const result = await emailService.sendVerificationEmail(user.email, code, user.displayName);
  return result.success;
}

// 1. REGISTER
export async function register(request: FastifyRequest, reply: FastifyReply) {
  const result = RegisterSchema.safeParse(request.body);
  if (!result.success) {
    return reply.status(400).send({ error: result.error.errors[0].message });
  }

  const { displayName, email, password } = result.data;
  const normalizedEmail = email.toLowerCase().trim();

  let user = await User.findOne({ email: normalizedEmail });
  if (user && user.isVerified) {
    return reply.status(400).send({ error: 'An account with this email already exists. Please log in.' });
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  if (user) {
    // Unverified account: allow re-registration (the email owner still has to verify it)
    user.displayName = displayName;
    user.password = hashedPassword;
    user.isVerified = false;
  } else {
    user = new User({
      email: normalizedEmail,
      displayName,
      password: hashedPassword,
      avatarUrl: `https://api.dicebear.com/7.x/initials/png?seed=${encodeURIComponent(displayName)}`,
      isVerified: false,
    });
  }

  const sent = await sendVerificationCode(user);
  if (!sent) {
    return reply.status(502).send({ error: 'Could not send the verification email. Please try again later.' });
  }

  return reply.send({
    success: true,
    message: `Verification code sent to ${normalizedEmail}`,
  });
}

// 2. RESEND VERIFICATION CODE
export async function resendVerification(request: FastifyRequest, reply: FastifyReply) {
  const result = ResendVerificationSchema.safeParse(request.body);
  if (!result.success) {
    return reply.status(400).send({ error: result.error.errors[0].message });
  }

  const normalizedEmail = result.data.email.toLowerCase().trim();
  const user = await User.findOne({ email: normalizedEmail });

  // Same response whether or not the account exists, so this can't be used to probe emails
  if (user && !user.isVerified) {
    const sent = await sendVerificationCode(user);
    if (!sent) {
      return reply.status(502).send({ error: 'Could not send the verification email. Please try again later.' });
    }
  }

  return reply.send({
    success: true,
    message: `If ${normalizedEmail} needs verification, a new code has been sent.`,
  });
}

// 3. VERIFY EMAIL
export async function verifyEmail(request: FastifyRequest, reply: FastifyReply) {
  const result = VerifyEmailSchema.safeParse(request.body);
  if (!result.success) {
    return reply.status(400).send({ error: result.error.errors[0].message });
  }

  const { email, code } = result.data;
  const normalizedEmail = email.toLowerCase().trim();

  const user = await User.findOne({ email: normalizedEmail });
  if (!user || user.isVerified) {
    return reply.status(400).send({ error: OTP_ERROR_MESSAGES.invalid });
  }

  const check = checkOtp(user.verificationCode, code);
  if (check !== 'valid') {
    user.markModified('verificationCode');
    await user.save();
    return reply.status(400).send({ error: OTP_ERROR_MESSAGES[check] });
  }

  user.isVerified = true;
  user.isOnline = true;
  user.lastSeen = new Date();
  user.verificationCode = undefined;
  await user.save();

  return reply.send({
    success: true,
    message: 'Email verified successfully',
    token: signToken(request, user),
    user: serializeUser(user),
  });
}

// 4. LOGIN (Email & Password)
export async function login(request: FastifyRequest, reply: FastifyReply) {
  const result = LoginSchema.safeParse(request.body);
  if (!result.success) {
    return reply.status(400).send({ error: result.error.errors[0].message });
  }

  const { email, password } = result.data;
  const normalizedEmail = email.toLowerCase().trim();

  const user = await User.findOne({ email: normalizedEmail }).select('+password');
  const passwordMatches = Boolean(user?.password) && (await bcrypt.compare(password, user!.password!));

  if (!user || !passwordMatches) {
    return reply.status(400).send({ error: 'Invalid email or password' });
  }

  if (!user.isVerified) {
    await sendVerificationCode(user);
    return reply.status(403).send({
      error: 'Please verify your email first. We sent you a new code.',
      needsVerification: true,
    });
  }

  user.isOnline = true;
  user.lastSeen = new Date();
  await user.save();

  return reply.send({
    success: true,
    token: signToken(request, user),
    user: serializeUser(user),
  });
}

// 5. FORGOT PASSWORD
export async function forgotPassword(request: FastifyRequest, reply: FastifyReply) {
  const result = ForgotPasswordSchema.safeParse(request.body);
  if (!result.success) {
    return reply.status(400).send({ error: result.error.errors[0].message });
  }

  const normalizedEmail = result.data.email.toLowerCase().trim();
  const user = await User.findOne({ email: normalizedEmail });

  // Same response whether or not the account exists, so this can't be used to probe emails
  if (user) {
    const { code, record } = createOtp();
    user.resetPasswordCode = record;
    await user.save();
    const sent = await emailService.sendPasswordResetEmail(normalizedEmail, code, user.displayName);
    if (!sent.success) {
      return reply.status(502).send({ error: 'Could not send the reset email. Please try again later.' });
    }
  }

  return reply.send({
    success: true,
    message: `If an account exists for ${normalizedEmail}, a reset code has been sent.`,
  });
}

// 6. RESET PASSWORD
export async function resetPassword(request: FastifyRequest, reply: FastifyReply) {
  const result = ResetPasswordSchema.safeParse(request.body);
  if (!result.success) {
    return reply.status(400).send({ error: result.error.errors[0].message });
  }

  const { email, code, newPassword } = result.data;
  const normalizedEmail = email.toLowerCase().trim();

  const user = await User.findOne({ email: normalizedEmail }).select('+password');
  if (!user) {
    return reply.status(400).send({ error: OTP_ERROR_MESSAGES.invalid });
  }

  const check = checkOtp(user.resetPasswordCode, code);
  if (check !== 'valid') {
    user.markModified('resetPasswordCode');
    await user.save();
    return reply.status(400).send({ error: OTP_ERROR_MESSAGES[check] });
  }

  user.password = await bcrypt.hash(newPassword, 10);
  user.resetPasswordCode = undefined;
  // Receiving the code by email proves ownership of the address
  user.isVerified = true;
  await user.save();

  return reply.send({
    success: true,
    message: 'Password reset successful! You can now log in with your new password.',
  });
}

// 7. PROFILE & CURRENT USER
export async function updateProfile(request: FastifyRequest, reply: FastifyReply) {
  const result = UpdateProfileSchema.safeParse(request.body);
  if (!result.success) {
    return reply.status(400).send({ error: result.error.errors[0].message });
  }

  const user = await User.findById(request.user.userId);
  if (!user) {
    return reply.status(404).send({ error: 'User not found' });
  }

  if (result.data.displayName) user.displayName = result.data.displayName;
  if (result.data.about !== undefined) user.about = result.data.about;
  if (result.data.avatarUrl) user.avatarUrl = result.data.avatarUrl;

  await user.save();

  return reply.send({
    success: true,
    user: serializeUser(user),
  });
}

export async function getMe(request: FastifyRequest, reply: FastifyReply) {
  const user = await User.findById(request.user.userId);
  if (!user) {
    return reply.status(404).send({ error: 'User not found' });
  }

  return reply.send({
    success: true,
    user: serializeUser(user),
  });
}
