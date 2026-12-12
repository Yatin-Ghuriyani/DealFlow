import mongoose from 'mongoose';
import { config } from './config.js';

let connected = false;

export async function connectDB(uri = config.mongodbUri) {
  if (connected && mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }
  if (!uri) {
    throw new Error(
      'MONGODB_URI is not set. Add MONGODB_URI to your .env file or Vercel/Render Environment Variables (use a MongoDB Atlas SRV connection string).'
    );
  }
  mongoose.set('strictQuery', true);
  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000
    });
    connected = true;
    return mongoose.connection;
  } catch (err) {
    connected = false;
    throw new Error(
      `Could not connect to MongoDB at "${uri.replace(/\/\/([^:]+):([^@]+)@/, '//***:***@')}": ${err.message}. Start MongoDB locally (docker compose up -d) or configure MONGODB_URI for Atlas.`
    );
  }
}

export function isDBConnected() {
  return mongoose.connection.readyState === 1;
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    connected = false;
  }
}
