import { sql } from '../lib/db';

async function main() {
  console.log('Adding source_type column to notes table...');

  try {
    // Add source_type column if it doesn't exist
    await sql`
      ALTER TABLE notes
      ADD COLUMN IF NOT EXISTS source_type TEXT
    `;

    // Create index for source_type for faster filtering
    await sql`
      CREATE INDEX IF NOT EXISTS notes_source_type_idx ON notes (source_type)
    `;

    // Migrate existing data: set source_type based on tags
    await sql`
      UPDATE notes
      SET source_type = 'youtube'
      WHERE 'youtube' = ANY(tags) AND source_type IS NULL
    `;

    console.log('✅ Migration completed successfully!');
    console.log('  - Added source_type column');
    console.log('  - Created index on source_type');
    console.log('  - Migrated existing YouTube notes to source_type = "youtube"');
  } catch (error) {
    console.error('❌ Error running migration:', error);
    process.exit(1);
  }
}

main();
