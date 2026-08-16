import { DocumentModel, IDocument } from './document.model.js';
import { Bot } from '../bots/bot.model.js';
import { VectorStoreService } from '../../services/vector-store.service.js';
import { User } from '../../models/user.model.js';
import { getPlan } from '../../config/plans.js';
import { assertCrawlableUrl } from '../../utils/web-fetcher.js';
import { getStorage } from '../../services/storage.service.js';
import { AppError } from '../../middleware/error-handler.js';
import { createLogger } from '../../utils/logger.js';

const logger = createLogger('DocumentService');

const vectorStore = new VectorStoreService();

export class DocumentService {
  /**
   * Verifies the bot belongs to the user AND that their plan has room for
   * another document. Shared by every creation path so a new source type can
   * never accidentally skip the limit.
   */
  private async assertCanAddDocument(
    botId: string,
    userId: string
  ): Promise<void> {
    const bot = await Bot.findOne({ _id: botId, userId });
    if (!bot) {
      throw new AppError('Bot not found', 404);
    }

    const user = await User.findById(userId).select('plan');
    const plan = getPlan(user?.plan);
    const existing = await DocumentModel.countDocuments({ botId });

    if (existing >= plan.maxDocumentsPerBot) {
      throw new AppError(
        `Your ${plan.name} plan includes ${plan.maxDocumentsPerBot} documents per bot. Upgrade to add more.`,
        402
      );
    }
  }

  /**
   * Creates a document from a web page.
   *
   * The URL is validated (and SSRF-checked) here so the user gets an immediate
   * error for a bad address, but the page is not fetched until ingestion runs.
   * Creation stays fast; the slow work happens in the background job, exactly
   * as it does for uploads.
   */
  async createFromUrl(
    botId: string,
    userId: string,
    url: string
  ): Promise<IDocument> {
    await this.assertCanAddDocument(botId, userId);

    const normalized = await assertCrawlableUrl(url);

    const duplicate = await DocumentModel.findOne({
      botId,
      fileType: 'url',
      filePath: normalized,
    });
    if (duplicate) {
      throw new AppError('That page has already been added to this bot.', 409);
    }

    return DocumentModel.create({
      botId,
      // Provisional name; ingestion replaces it with the page's <title>.
      fileName: normalized,
      fileType: 'url',
      filePath: normalized,
      fileSize: 0,
      status: 'pending',
    });
  }

  async create(
    botId: string,
    userId: string,
    file: {
      originalname: string;
      buffer: Buffer;
      size: number;
      mimetype: string;
    }
  ): Promise<IDocument> {
    await this.assertCanAddDocument(botId, userId);

    // Determine file type
    let fileType: 'pdf' | 'text' | 'faq';
    if (file.mimetype === 'application/pdf') {
      fileType = 'pdf';
    } else if (
      file.mimetype === 'text/plain' ||
      file.mimetype === 'text/markdown'
    ) {
      fileType = 'text';
    } else {
      throw new AppError(
        'Unsupported file type. Accepted: PDF, TXT, MD',
        400
      );
    }

    // Persist the bytes BEFORE creating the record. A stored key that points
    // at nothing would be an undiagnosable ingestion failure; an orphaned
    // object with no record is merely wasted bytes.
    const storageKey = await getStorage().save(file.buffer, file.originalname);

    const doc = await DocumentModel.create({
      botId,
      fileName: file.originalname,
      fileType,
      // Historically a filesystem path; now an opaque storage key. The
      // storage driver decides what it means.
      filePath: storageKey,
      fileSize: file.size,
      status: 'pending',
    });

    return doc;
  }

  /**
   * Puts a stuck or failed document back to `pending` so ingestion can re-run.
   *
   * Clears any embeddings from a partial previous attempt first — re-ingesting
   * without that would leave the earlier chunks in pgvector alongside the new
   * ones, so the same passage would be retrieved twice and crowd out other
   * content in the top-5 results.
   */
  async resetForRetry(
    documentId: string,
    botId: string,
    userId: string
  ): Promise<IDocument> {
    const bot = await Bot.findOne({ _id: botId, userId });
    if (!bot) {
      throw new AppError('Bot not found', 404);
    }

    const doc = await DocumentModel.findOne({ _id: documentId, botId });
    if (!doc) {
      throw new AppError('Document not found', 404);
    }

    if (doc.status === 'pending' || doc.status === 'processing') {
      throw new AppError('That document is already being processed.', 409);
    }

    await vectorStore.deleteByDocument(documentId);

    doc.status = 'pending';
    doc.chunkCount = 0;
    doc.errorMessage = undefined;
    await doc.save();

    return doc;
  }

  async findAllByBot(botId: string, userId: string): Promise<IDocument[]> {
    // Verify bot belongs to user
    const bot = await Bot.findOne({ _id: botId, userId });
    if (!bot) {
      throw new AppError('Bot not found', 404);
    }

    return DocumentModel.find({ botId }).sort({ createdAt: -1 });
  }

  async delete(
    documentId: string,
    botId: string,
    userId: string
  ): Promise<void> {
    // Verify bot belongs to user
    const bot = await Bot.findOne({ _id: botId, userId });
    if (!bot) {
      throw new AppError('Bot not found', 404);
    }

    const doc = await DocumentModel.findOne({ _id: documentId, botId });
    if (!doc) {
      throw new AppError('Document not found', 404);
    }

    // Delete embeddings from vector store
    await vectorStore.deleteByDocument(documentId);

    // Delete the stored object. URL sources have no stored bytes — their
    // filePath is the page address, not a storage key.
    if (doc.fileType !== 'url') {
      try {
        await getStorage().delete(doc.filePath);
      } catch (error) {
        // Never let a storage hiccup block the record deletion; a stranded
        // object is cheaper than a document the user cannot remove.
        logger.warn(
          `Could not delete stored object ${doc.filePath}: ${(error as Error).message}`
        );
      }
    }

    // Delete document record
    await DocumentModel.findByIdAndDelete(documentId);
  }
}
