import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import cors from 'cors';
import { initDB } from './database.js';
import { jsonParser } from './middleware.js';
import apiRoutes from './routes/api.js';
import webhookRoutes from './routes/webhook.js';

const app = express();

// CORS
const allowedOrigins = [
  'https://icanfixthat.onrender.com',
  'http://localhost:5173',
  'http://localhost:3000',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:3000'
];

const corsOptions: cors.CorsOptions = {
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(null, false);
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
};

// Request Logging Middleware

app.use((req, _res, next) => {
  if (req.url.startsWith('/api') || req.url.startsWith('/webhook')) {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  }
  next();
});

initDB();

app.use('/webhook', webhookRoutes);

app.use('/api', cors(corsOptions));
app.use(jsonParser);
app.use('/api', apiRoutes);
app.use(express.static('frontend/dist'));
app.use(express.static('public'));

app.use((req: Request, res: Response) => {
  if (req.path.startsWith('/api') || req.path.startsWith('/webhook')) {
    res.status(404).json({ message: 'Not Found' });
    return;
  }
  res.sendFile(path.resolve('frontend/dist/index.html'));
});

const PORT = Number(process.env.PORT || 3000);
app.listen(PORT, '0.0.0.0', () => {
  console.log('--------------------------------------------------------------------------------');
  console.log(`🚀 Server is running on port ${PORT}`);
  console.log('--------------------------------------------------------------------------------');
  });
