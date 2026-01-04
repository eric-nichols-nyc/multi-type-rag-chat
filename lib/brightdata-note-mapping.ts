// In-memory store to map snapshot_id to note_id
// This allows the frontend to poll and find the note ID after webhook completes
const snapshotToNoteMap = new Map<string, number>();

export function setNoteId(snapshotId: string, noteId: number): void {
  snapshotToNoteMap.set(snapshotId, noteId);
  console.log(`Mapped snapshot_id ${snapshotId} to note_id ${noteId}`);
}

export function getNoteId(snapshotId: string): number | undefined {
  return snapshotToNoteMap.get(snapshotId);
}

export function getAllMappings(): Map<string, number> {
  return new Map(snapshotToNoteMap);
}

