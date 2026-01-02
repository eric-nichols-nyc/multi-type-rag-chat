import { initDB } from '../lib/db';

async function main() {
  console.log('Initializing database...');

  try {
    await initDB();
    console.log('✅ Database initialized successfully!');
    console.log('Tables created:');
    console.log('  - notes (with tags and source_id support)');
    console.log('  - note_chunks');
    console.log('  - Indexes created for vector search and tags');
  } catch (error) {
    console.error('❌ Error initializing database:', error);
    process.exit(1);
  }
}

main();
