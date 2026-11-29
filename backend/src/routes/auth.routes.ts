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

// Brute-force protection for credential and code endpoints (per IP)
const strictLimit = { config: { rateLimit: { max: 10, timeWindow: '15 minutes' } } };
const emailLimit = { config: { rateLimit: { max: 5, timeWindow: '15 minutes' } } };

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
