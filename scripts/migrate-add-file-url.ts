import { sql } from '../lib/db';

async function migrate() {
  try {
    console.log('Adding file_url column to notes table...');

    // Add file_url column if it doesn't exist
    await sql`
      ALTER TABLE notes
      ADD COLUMN IF NOT EXISTS file_url TEXT;
    `;

    console.log('Migration completed successfully!');
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  }
}

migrate();

