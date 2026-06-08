interface Chunk {
  content: string;
  index: number;
  metadata: Record<string, unknown>;
}

const CHUNK_SIZE = 2000; // ~512 tokens in chars
const CHUNK_OVERLAP = 250; // ~64 tokens
const SEPARATORS = ['\n\n', '\n', '. ', ' '];

function splitText(text: string, separator: string, chunkSize: number): string[] {
  const parts = text.split(separator);
  const chunks: string[] = [];
  let current = '';

  for (const part of parts) {
    const candidate = current ? current + separator + part : part;
    if (candidate.length <= chunkSize) {
      current = candidate;
    } else {
      if (current) chunks.push(current.trim());
      current = part;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
}

function recursiveSplit(text: string, separators: string[], chunkSize: number): string[] {
  if (text.length <= chunkSize) return [text];

  for (const sep of separators) {
    if (text.includes(sep)) {
      const parts = splitText(text, sep, chunkSize);
      const result: string[] = [];
      for (const part of parts) {
        if (part.length > chunkSize) {
          result.push(...recursiveSplit(part, separators.slice(1), chunkSize));
        } else {
          result.push(part);
        }
      }
      return result;
    }
  }

  // Fallback: hard cut with overlap
  const chunks: string[] = [];
  for (let i = 0; i < text.length; i += chunkSize - CHUNK_OVERLAP) {
    chunks.push(text.slice(i, i + chunkSize));
  }
  return chunks;
}

export function chunkText(text: string, metadata: Record<string, unknown> = {}): Chunk[] {
  const rawChunks = recursiveSplit(text, SEPARATORS, CHUNK_SIZE);

  // Apply overlap: carry end of previous chunk into start of next
  const overlapped: string[] = [];
  for (let i = 0; i < rawChunks.length; i++) {
    if (i === 0) {
      overlapped.push(rawChunks[i]);
    } else {
      const prev = rawChunks[i - 1];
      const overlap = prev.slice(-CHUNK_OVERLAP);
      overlapped.push(overlap + ' ' + rawChunks[i]);
    }
  }

  return overlapped
    .filter((c) => c.trim().length > 50) // skip tiny fragments
    .map((content, index) => ({
      content: content.trim(),
      index,
      metadata,
    }));
}
