import { messagingApi } from '@line/bot-sdk';
import type { MiddlewareConfig } from '@line/bot-sdk';
import { Pool } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

// LINE Bot Configuration
export const middlewareConfig: MiddlewareConfig = {
  channelSecret: process.env.LINE_CHANNEL_SECRET || '',
};

// LINE Messaging API Client
export const client = new messagingApi.MessagingApiClient({
  channelAccessToken: process.env.LINE_CHANNEL_ACCESS_TOKEN || ''
});

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes('@localhost') || 
       process.env.DATABASE_URL?.includes('@127.0.0.1')
    ? false
    : { rejectUnauthorized: false },
});

// Environment Variable Checks
const criticalEnv = ['JWT_SECRET', 'DATABASE_URL', 'LINE_CHANNEL_ACCESS_TOKEN', 'LINE_CHANNEL_SECRET'];
criticalEnv.forEach(env => {
  if (!process.env[env]) {
    console.error(`❌ CRITICAL ERROR : ${env} is not defined in .env`);
    throw new Error(`System cannot start without ${env} for security reasons.`);
  }
});

const featureEnvChecks = [
  { key: 'STAFF_LIFF_ID', feature: 'Staff LINE linking notifications' },
  { key: 'REQUEST_LIFF_ID', feature: 'Citizen LIFF request form' },
  { key: 'TRACKING_LIFF_ID', feature: 'Citizen LIFF tracking page' },
  { key: 'GOOGLE_MAPS_API_KEY', feature: 'Google Maps address location lookup' },
  { key: 'GEMINI_API_KEY', feature: 'AI Duplicate Auditor (will fallback to manual mode)' },
];

featureEnvChecks.forEach(({ key, feature }) => {
  if (!process.env[key]) {
    console.warn(`⚠️ Feature Warning : ${key} is not configured in .env (${feature})`);
  }
});

export const JWT_SECRET = process.env.JWT_SECRET as string;
