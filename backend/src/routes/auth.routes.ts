import { FastifyInstance } from 'fastify';
import {
  register,
  login,
  verifyEmail,
  resendVerification,
  forgotPassword,
  resetPassword,
  updateProfile,
  getMe,
} from '../controllers/auth.controller.js';
import { authenticateToken } from '../middlewares/auth.js';
import { env } from '../config/env.js';

// Brute-force protection for credential and code endpoints (per IP).
// DEV_MODE is more lenient so switching between test accounts locally doesn't lock you out.
const limit = (max: number) => ({
  config: { rateLimit: { max: env.devMode ? max * 10 : max, timeWindow: '15 minutes' } },
});
const strictLimit = limit(10);
const emailLimit = limit(5);

export async function authRoutes(fastify: FastifyInstance) {
  fastify.post('/register', emailLimit, register);
  fastify.post('/login', strictLimit, login);
  fastify.post('/verify-email', strictLimit, verifyEmail);
  fastify.post('/resend-verification', emailLimit, resendVerification);
  fastify.post('/forgot-password', emailLimit, forgotPassword);
  fastify.post('/reset-password', strictLimit, resetPassword);

  fastify.get('/me', { preHandler: [authenticateToken] }, getMe);
  fastify.put('/profile', { preHandler: [authenticateToken] }, updateProfile);
}
