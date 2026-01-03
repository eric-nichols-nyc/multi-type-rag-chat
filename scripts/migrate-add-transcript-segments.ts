import { sql } from '../lib/db';

async function main() {
  console.log('Creating transcript_segments table...');

  try {
    // Create transcript_segments table for YouTube videos
    await sql`
      CREATE TABLE IF NOT EXISTS transcript_segments (
        id SERIAL PRIMARY KEY,
        note_id INTEGER NOT NULL,
        text TEXT NOT NULL,
        start_time FLOAT NOT NULL,
        duration FLOAT NOT NULL,
        segment_index INTEGER NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (note_id) REFERENCES notes(id) ON DELETE CASCADE
      )
    `;

    // Create index for faster queries
    await sql`
      CREATE INDEX IF NOT EXISTS transcript_segments_note_id_idx
      ON transcript_segments (note_id, segment_index)
    `;

    // Remove start_time from note_chunks (chunks are for semantic search, not display)
    await sql`
      ALTER TABLE note_chunks
      DROP COLUMN IF EXISTS start_time
    `;

    console.log('✅ Migration completed successfully!');
    console.log('  - Created transcript_segments table');
    console.log('  - Created index on (note_id, segment_index)');
    console.log('  - Removed start_time from note_chunks (chunks are for semantic search only)');
  } catch (error) {
    console.error('❌ Error running migration:', error);
    process.exit(1);
  }
}

main();
