import { createApp } from './app';
import { loadConfig } from './config/env';
import { initializeDatabase } from './db/database';

const config = loadConfig();
const db = initializeDatabase(config.dbPath);

const app = createApp({
  db,
  jwtSecret: config.jwtSecret,
  jwtExpiresIn: config.jwtExpiresIn,
  corsOrigins: config.corsOrigins,
});

app.listen(config.port, () => {
  console.log(`Server listening on http://localhost:${config.port}`);
});
