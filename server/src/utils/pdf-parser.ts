import fs from 'fs';
import pdf from 'pdf-parse';

export interface ParsedPDF {
  text: string;
  numPages: number;
  info: Record<string, unknown>;
}

export async function parsePDF(filePath: string): Promise<ParsedPDF> {
  const dataBuffer = fs.readFileSync(filePath);
  const data = await pdf(dataBuffer);

  return {
    text: data.text,
    numPages: data.numpages,
    info: data.info as Record<string, unknown>,
  };
}

export function parseTextFile(filePath: string): string {
  return fs.readFileSync(filePath, 'utf-8');
}
