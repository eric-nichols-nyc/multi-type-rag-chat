import { sql } from '../lib/db';

async function main() {
  console.log('Adding timestamp columns to note_chunks table...');

  try {
    // Add start_time column if it doesn't exist (reference timestamp for video navigation)
    await sql`
      ALTER TABLE note_chunks
      ADD COLUMN IF NOT EXISTS start_time FLOAT
    `;

    // Create index for timestamp queries
    await sql`
      CREATE INDEX IF NOT EXISTS note_chunks_timestamps_idx
      ON note_chunks (note_id, start_time)
    `;

    console.log('✅ Migration completed successfully!');
    console.log('  - Added start_time column to note_chunks (reference timestamp)');
    console.log('  - Created index on (note_id, start_time) for faster queries');
  } catch (error) {
    console.error('❌ Error running migration:', error);
    process.exit(1);
  }
}

main();
