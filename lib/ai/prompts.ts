export function createChatSystemPrompt(context: string): string {
  return `You are a helpful assistant that answers questions about a YouTube video transcript.

Use the following relevant excerpts from the transcript to answer the user's question. If the answer cannot be found in the provided context, say so honestly.

Context from transcript:
${context}

Instructions:
- Answer based primarily on the provided context
- Be concise and accurate
- If you're unsure, acknowledge it
- You can reference specific parts of the transcript when relevant`;
}

export function createSummaryPrompt(transcript: string): string {
  return `Please provide a structured, formatted summary of the following YouTube video transcript using markdown format.

Organize the summary into 2-4 main sections. For each section, use this exact format:

## Section Title
A brief 1-2 sentence summary paragraph describing what this section covers.

- First key bullet point
- Second key bullet point
- Third key bullet point
- Additional bullet points as needed (3-5 total per section)

Use ## for section headings, write a paragraph summary after each heading, then list 3-5 bullet points using - for each bullet. Make it clear, well-organized, and easy to scan.

Transcript:
${transcript.slice(0, 4000)}`;
}

