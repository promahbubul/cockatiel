import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectDB(): Promise<void> {
  mongoose.set('strictQuery', true);
  await mongoose.connect(env.mongoUri, {
    serverSelectionTimeoutMS: 5000,
  });
  console.log(`[MongoDB] Connected successfully to: ${env.mongoUri.split('@').pop()}`);
}

export const connectDatabase = connectDB;
