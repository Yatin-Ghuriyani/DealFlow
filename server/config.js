import dotenv from 'dotenv';

dotenv.config();

export const config = {
  port: Number(process.env.PORT || 3000),
  mongodbUri: process.env.MONGODB_URI || (process.env.VERCEL ? '' : 'mongodb://127.0.0.1:27017/dealflow'),
  nodeEnv: process.env.NODE_ENV || 'development',
  llmApiKey: process.env.LLM_API_KEY || '',
  llmProvider: (process.env.LLM_PROVIDER || 'openai').toLowerCase(),
  llmModel: process.env.LLM_MODEL || '',
  sessionSecret: process.env.SESSION_SECRET || 'dealflow-demo-session',
  appName: 'DealFlow',
  version: '1.0.0'
};
