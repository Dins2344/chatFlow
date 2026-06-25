export interface ChunkOptions {
  chunkSize: number;
  chunkOverlap: number;
  separators: string[];
}

export interface TextChunk {
  content: string;
  index: number;
  metadata: {
    startChar: number;
    endChar: number;
  };
}

const DEFAULT_OPTIONS: ChunkOptions = {
  chunkSize: 500,
  chunkOverlap: 50,
  separators: ['\n\n', '\n', '. ', ' '],
};

/**
 * Recursively splits text into chunks using a hierarchy of separators.
 * Similar to LangChain's RecursiveCharacterTextSplitter.
 */
export function chunkText(
  text: string,
  options: Partial<ChunkOptions> = {}
): TextChunk[] {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const { chunkSize, chunkOverlap, separators } = opts;

  // Clean the text
  const cleanedText = text.replace(/\r\n/g, '\n').trim();
  if (!cleanedText) return [];

  const rawChunks = splitRecursive(cleanedText, separators, chunkSize);

  // Merge small chunks and handle overlap
  const mergedChunks = mergeChunks(rawChunks, chunkSize, chunkOverlap);

  // Create structured chunks with metadata
  let charOffset = 0;
  return mergedChunks.map((content, index) => {
    const startChar = cleanedText.indexOf(content.slice(0, 50), charOffset);
    const actualStart = startChar >= 0 ? startChar : charOffset;
    charOffset = actualStart + content.length;

    return {
      content: content.trim(),
      index,
      metadata: {
        startChar: actualStart,
        endChar: actualStart + content.length,
      },
    };
  }).filter(chunk => chunk.content.length > 0);
}

function splitRecursive(
  text: string,
  separators: string[],
  chunkSize: number
): string[] {
  if (text.length <= chunkSize) {
    return [text];
  }

  // Find the best separator
  let bestSeparator = '';
  for (const sep of separators) {
    if (text.includes(sep)) {
      bestSeparator = sep;
      break;
    }
  }

  // If no separator works, split by character
  if (!bestSeparator) {
    const chunks: string[] = [];
    for (let i = 0; i < text.length; i += chunkSize) {
      chunks.push(text.slice(i, i + chunkSize));
    }
    return chunks;
  }

  // Split by separator
  const splits = text.split(bestSeparator);
  const chunks: string[] = [];
  let currentChunk = '';

  for (const split of splits) {
    const candidate = currentChunk
      ? currentChunk + bestSeparator + split
      : split;

    if (candidate.length <= chunkSize) {
      currentChunk = candidate;
    } else {
      if (currentChunk) {
        chunks.push(currentChunk);
      }

      // If the split itself is too large, recursively split it
      if (split.length > chunkSize) {
        const remainingSeparators = separators.slice(
          separators.indexOf(bestSeparator) + 1
        );
        const subChunks = splitRecursive(split, remainingSeparators, chunkSize);
        chunks.push(...subChunks);
        currentChunk = '';
      } else {
        currentChunk = split;
      }
    }
  }

  if (currentChunk) {
    chunks.push(currentChunk);
  }

  return chunks;
}

function mergeChunks(
  chunks: string[],
  chunkSize: number,
  chunkOverlap: number
): string[] {
  if (chunks.length <= 1) return chunks;

  const result: string[] = [];

  for (let i = 0; i < chunks.length; i++) {
    let chunk = chunks[i];

    // Add overlap from previous chunk
    if (i > 0 && chunkOverlap > 0) {
      const prevChunk = chunks[i - 1];
      const overlapText = prevChunk.slice(-chunkOverlap);
      chunk = overlapText + chunk;
    }

    // Trim if too long
    if (chunk.length > chunkSize + chunkOverlap) {
      chunk = chunk.slice(0, chunkSize + chunkOverlap);
    }

    result.push(chunk);
  }

  return result;
}
