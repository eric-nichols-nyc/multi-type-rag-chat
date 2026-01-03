# YouTube RAG Chatbot

A full-stack Next.js application that allows you to add YouTube videos, extract their transcripts, and chat with them using RAG (Retrieval Augmented Generation) with LangChain and OpenAI.

## Features

- 📺 **YouTube Transcript Extraction**: Automatically fetch transcripts from YouTube videos
- 🤖 **AI-Powered Chat**: Ask questions about video content with context-aware responses
- 🔍 **Vector Search**: Uses embeddings and similarity search to find relevant context
- 💾 **Persistent Storage**: Stores videos and embeddings in Neon PostgreSQL
- 🎨 **Modern UI**: Built with shadcn/ui components and Tailwind CSS
- ⚡ **Streaming Responses**: Real-time AI responses using Vercel AI SDK

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript
- **Database**: Neon PostgreSQL with pgvector
- **AI/ML**: 
  - LangChain (OpenAI & Anthropic)
  - Vercel AI SDK
  - OpenAI Embeddings
- **UI**: shadcn/ui + Tailwind CSS
- **Transcript**: youtube-transcript

## Prerequisites

- Node.js 18+ 
- Neon Database account
- OpenAI API key
- (Optional) Anthropic API key

## Setup Instructions

### 1. Clone and Install

```bash
npm install
```

### 2. Set Up Neon Database

1. Create a Neon database at [neon.tech](https://neon.tech)
2. Enable the pgvector extension:
   ```sql
   CREATE EXTENSION IF NOT EXISTS vector;
   ```

### 3. Configure Environment Variables

Create a `.env.local` file:

```env
DATABASE_URL="postgresql://user:password@host/database?sslmode=require"
OPENAI_API_KEY="sk-..."
ANTHROPIC_API_KEY="sk-ant-..."  # Optional
```

### 4. Initialize Database

Run the initialization script:

```bash
npx tsx scripts/init-db.ts
```

This creates the necessary tables:
- `videos`: Stores video metadata and summaries
- `video_chunks`: Stores transcript chunks with embeddings
- Vector similarity search indexes

### 5. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## How It Works

### 1. Video Processing
```
YouTube URL → Extract Video ID → Fetch Transcript → Generate Summary
    ↓
Chunk Transcript → Generate Embeddings → Store in Database
```

### 2. Chat Flow
```
User Question → Generate Query Embedding → Vector Similarity Search
    ↓
Retrieve Relevant Chunks → Build Context → Send to LLM → Stream Response
```

### Architecture

```
┌─────────────┐
│  Next.js    │
│  Frontend   │
└──────┬──────┘
       │
┌──────┴──────────────────────────────┐
│         API Routes                  │
│  ┌────────────────────────────┐    │
│  │ /api/process-video         │    │
│  │ - Fetch transcript         │    │
│  │ - Generate summary         │    │
│  │ - Create embeddings        │    │
│  └────────────────────────────┘    │
│                                     │
│  ┌────────────────────────────┐    │
│  │ /api/chat                  │    │
│  │ - Query embeddings         │    │
│  │ - RAG with LangChain       │    │
│  │ - Stream AI response       │    │
│  └────────────────────────────┘    │
└─────────────┬───────────────────────┘
              │
    ┌─────────┴─────────┐
    │   Neon Database   │
    │   (PostgreSQL +   │
    │    pgvector)      │
    └───────────────────┘
```

## Project Structure

```
youtube-rag-chatbot/
├── app/
│   ├── api/
│   │   ├── chat/route.ts           # Chat endpoint with RAG
│   │   ├── process-video/route.ts  # Video processing
│   │   └── videos/route.ts         # List videos
│   ├── globals.css                 # Global styles
│   ├── layout.tsx                  # Root layout
│   └── page.tsx                    # Home page
├── components/
│   ├── ui/                         # shadcn components
│   │   ├── button.tsx
│   │   ├── card.tsx
│   │   ├── input.tsx
│   │   ├── scroll-area.tsx
│   │   └── avatar.tsx
│   ├── chat-interface.tsx          # Chat UI
│   ├── video-upload.tsx            # Upload form
│   └── video-list.tsx              # Video selector
├── lib/
│   ├── db.ts                       # Database utilities
│   ├── embeddings.ts               # Vector embeddings
│   ├── youtube.ts                  # Transcript fetching
│   └── utils.ts                    # Helpers
├── scripts/
│   └── init-db.ts                  # DB initialization
└── package.json
```

## Usage

1. **Add a Video**:
   - Paste a YouTube URL in the input field
   - Click "Process" to extract the transcript
   - Wait for processing (generates summary and embeddings)

2. **Select a Video**:
   - Click on any processed video in the list
   - View the generated summary

3. **Chat**:
   - Ask questions about the video content
   - Get AI responses based on the transcript
   - Chat history is maintained during the session

## Example Questions

- "What are the main topics discussed in this video?"
- "Can you explain the concept of X mentioned in the video?"
- "What did the speaker say about Y?"
- "Summarize the key takeaways"

## Configuration

### Adjust Chunk Size
In `lib/youtube.ts`:
```typescript
chunkText(transcript, 1000, 200); // chunkSize, overlap
```

### Change Embedding Model
In `lib/embeddings.ts`:
```typescript
modelName: 'text-embedding-3-small', // or 'text-embedding-3-large'
```

### Modify LLM
In `app/api/chat/route.ts`:
```typescript
const llm = new ChatOpenAI({
  modelName: 'gpt-4-turbo-preview', // or 'gpt-3.5-turbo'
  temperature: 0.7,
});
```

## Troubleshooting

### Video has no transcript
- Ensure the video has auto-generated or manual captions
- Try a different video

### Database connection issues
- Verify your `DATABASE_URL` in `.env.local`
- Ensure pgvector extension is enabled
- Check Neon dashboard for connection limits

### Embedding errors
- Verify OpenAI API key is valid
- Check API usage limits
- Ensure sufficient credits

## Performance Optimization

- **Caching**: Consider caching embeddings for repeated queries
- **Batch Processing**: Process multiple chunks in parallel
- **Index Tuning**: Adjust `lists` parameter in vector index
- **Rate Limiting**: Implement rate limiting for API calls

## Deployment

### Vercel

1. Push to GitHub
2. Import to Vercel
3. Add environment variables
4. Deploy

### Important Notes
- Run `init-db.ts` script once after first deployment
- Monitor API usage and costs
- Set up proper error tracking

## Future Enhancements

- [ ] Support for multiple LLM providers
- [ ] Batch video processing
- [ ] Video thumbnail display
- [ ] Export chat history
- [ ] User authentication
- [ ] Video playlists
- [ ] Advanced filters
- [ ] Analytics dashboard

## License

MIT

## Contributing

Contributions welcome! Please open an issue or PR.

## Support

For issues or questions, please open a GitHub issue.
# multi-type-rag-chat
# multi-type-rag-chat
# multi-type-rag-chat
# multi-type-rag-chat
