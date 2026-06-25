import { DocumentModel, IDocument } from './document.model.js';
import { parsePDF, parseTextFile } from '../../utils/pdf-parser.js';
import { chunkText } from '../../utils/chunker.js';
import { EmbeddingService } from '../../services/embedding.service.js';
import { VectorStoreService } from '../../services/vector-store.service.js';
import { getAIProvider } from '../../providers/provider.factory.js';
import { Bot } from '../bots/bot.model.js';
import { createLogger } from '../../utils/logger.js';

const logger = createLogger('IngestionService');

export class IngestionService {
  private vectorStore = new VectorStoreService();

  /**
   * Full ingestion pipeline: extract text → chunk → embed → store
   */
  async ingestDocument(documentId: string): Promise<void> {
    const doc = await DocumentModel.findById(documentId);
    if (!doc) {
      throw new Error(`Document ${documentId} not found`);
    }

    // Update status to processing
    doc.status = 'processing';
    await doc.save();

    try {
      // 1. Get the bot's AI provider
      const bot = await Bot.findById(doc.botId);
      if (!bot) {
        throw new Error(`Bot ${doc.botId} not found`);
      }

      const provider = getAIProvider(bot.model);
      const embeddingService = new EmbeddingService(provider);

      // 2. Extract text
      logger.info(`Extracting text from ${doc.fileName}`);
      let rawText: string;

      switch (doc.fileType) {
        case 'pdf': {
          const parsed = await parsePDF(doc.filePath);
          rawText = parsed.text;
          break;
        }
        case 'text':
        case 'faq':
          rawText = parseTextFile(doc.filePath);
          break;
        default:
          throw new Error(`Unsupported file type: ${doc.fileType}`);
      }

      if (!rawText || rawText.trim().length === 0) {
        throw new Error('No text could be extracted from the document');
      }

      logger.info(`Extracted ${rawText.length} characters`);

      // 3. Chunk the text
      const chunks = chunkText(rawText, {
        chunkSize: 500,
        chunkOverlap: 50,
      });

      logger.info(`Created ${chunks.length} chunks`);

      if (chunks.length === 0) {
        throw new Error('No chunks were generated from the document');
      }

      // 4. Generate embeddings
      logger.info('Generating embeddings...');
      const chunkTexts = chunks.map((c) => c.content);
      const embeddings = await embeddingService.embedBatch(chunkTexts);

      // 5. Store in vector database
      logger.info('Storing embeddings in vector database...');
      const records = chunks.map((chunk, i) => ({
        documentId: doc._id.toString(),
        botId: doc.botId.toString(),
        chunkIndex: chunk.index,
        content: chunk.content,
        embedding: embeddings[i],
        metadata: {
          fileName: doc.fileName,
          ...chunk.metadata,
        },
      }));

      await this.vectorStore.storeEmbeddings(records);

      // 6. Update document status
      doc.status = 'completed';
      doc.chunkCount = chunks.length;
      await doc.save();

      logger.info(
        `✅ Document "${doc.fileName}" ingested: ${chunks.length} chunks`
      );
    } catch (error) {
      // Update document status to failed
      doc.status = 'failed';
      doc.errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      await doc.save();

      logger.error(`Failed to ingest document "${doc.fileName}":`, error);
      throw error;
    }
  }
}
