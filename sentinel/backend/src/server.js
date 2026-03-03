import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { apiRouter } from './routes/api.js';
import { setupWebSocket } from './websocket.js';

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use('/api', apiRouter);
  return app;
}

if (process.env.NODE_ENV !== 'test') {
  const app = createApp();
  const server = createServer(app);
  setupWebSocket(server);
  const PORT = process.env.PORT || 3001;
  server.listen(PORT, () => console.log(`SENTINEL backend running on :${PORT}`));
}
