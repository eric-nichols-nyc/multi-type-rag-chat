// In-memory store to map URL to snapshot_id
// This allows us to find snapshot_id from URL when webhook completes
const urlToSnapshotMap = new Map<string, string>();

export function setSnapshotId(url: string, snapshotId: string): void {
  urlToSnapshotMap.set(url, snapshotId);
  console.log(`Mapped URL ${url} to snapshot_id ${snapshotId}`);
}

export function getSnapshotId(url: string): string | undefined {
  return urlToSnapshotMap.get(url);
}

export function getAllMappings(): Map<string, string> {
  return new Map(urlToSnapshotMap);
}

