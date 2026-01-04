import { neon } from '@neondatabase/serverless';

const DATABASE_URL = "postgresql://neondb_owner:npg_UKLxZ5AfoOi4@ep-small-rain-ad7nzkwq-pooler.c-2.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"

export const sql = neon(DATABASE_URL);

// Database schema - run this to initialize your database
export const initDB = async () => {
  // Enable pgvector extension
  await sql`CREATE EXTENSION IF NOT EXISTS vector`;

  await sql`
    CREATE TABLE IF NOT EXISTS notes (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      tags TEXT[] DEFAULT ARRAY[]::TEXT[],
      source_id TEXT,
      source_type TEXT,
      summary TEXT,
      file_url TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `;

  // Create index for tags for faster filtering
  await sql`
    CREATE INDEX IF NOT EXISTS notes_tags_idx ON notes USING GIN (tags)
  `;

  // Create index for source_id
  await sql`
    CREATE INDEX IF NOT EXISTS notes_source_id_idx ON notes (source_id)
  `;

  // Create index for source_type
  await sql`
    CREATE INDEX IF NOT EXISTS notes_source_type_idx ON notes (source_type)
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS note_chunks (
      id SERIAL PRIMARY KEY,
      note_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      embedding vector(1536),
      chunk_index INTEGER NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (note_id) REFERENCES notes(id) ON DELETE CASCADE
    )
  `;

  // Create index for note chunks vector similarity search
  await sql`
    CREATE INDEX IF NOT EXISTS note_chunks_embedding_idx
    ON note_chunks
    USING ivfflat (embedding vector_cosine_ops)
    WITH (lists = 100)
  `;

  // Create transcript_segments table for YouTube videos (display purposes)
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

  // Create index for transcript segments
  await sql`
    CREATE INDEX IF NOT EXISTS transcript_segments_note_id_idx
    ON transcript_segments (note_id, segment_index)
  `;
};

export interface Note {
  id: number;
  title: string;
  content: string;
  tags: string[];
  source_id: string | null;
  source_type: string | null; // 'youtube' | 'pdf' | etc.
  summary: string | null;
  file_url: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface NoteChunk {
  id: number;
  note_id: number;
  content: string;
  embedding: number[] | null;
  chunk_index: number;
  created_at: Date;
}

export interface TranscriptSegmentRecord {
  id: number;
  note_id: number;
  text: string;
  start_time: number; // in seconds
  duration: number; // in seconds
  segment_index: number;
  created_at: Date;
}
