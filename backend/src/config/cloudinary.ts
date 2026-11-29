import { v2 as cloudinary } from 'cloudinary';
import { env } from './env.js';

cloudinary.config({
  cloud_name: env.cloudinary.cloudName,
  api_key: env.cloudinary.apiKey,
  api_secret: env.cloudinary.apiSecret,
});

export const ALLOWED_UPLOAD_FOLDERS = [
  'cockatiel/chats',
  'cockatiel/voice',
  'cockatiel/stories',
  'cockatiel/avatars',
  'cockatiel/groups',
] as const;

export async function uploadToCloudinary(
  buffer: Buffer,
  folder: string = 'cockatiel/chats'
): Promise<any> {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'auto',
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );
    stream.end(buffer);
  });
}

export default cloudinary;
