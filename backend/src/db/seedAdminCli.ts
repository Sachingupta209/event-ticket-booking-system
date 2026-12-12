import dotenv from 'dotenv';
import { initializeDatabase } from './database';
import { seedAdmin } from './seedAdmin';

dotenv.config();

async function run(): Promise<void> {
  const dbPath = process.env.DB_PATH?.trim() || './data/app.db';
  const db = initializeDatabase(dbPath);

  try {
    const result = await seedAdmin(db, {
      name: process.env.ADMIN_NAME,
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
    });

    if (result.created) {
      console.log(`Admin account created for ${result.email}`);
    } else {
      console.log(`Admin account already exists for ${result.email}`);
    }
  } finally {
    db.close();
  }
}

run().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Admin seed failed: ${message}`);
  process.exit(1);
});
