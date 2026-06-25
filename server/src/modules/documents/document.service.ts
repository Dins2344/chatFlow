import { DocumentModel, IDocument } from './document.model.js';
import { Bot } from '../bots/bot.model.js';
import { VectorStoreService } from '../../services/vector-store.service.js';
import { AppError } from '../../middleware/error-handler.js';
import fs from 'fs';

const vectorStore = new VectorStoreService();

export class DocumentService {
  async create(
    botId: string,
    userId: string,
    file: {
      originalname: string;
      path: string;
      size: number;
      mimetype: string;
    }
  ): Promise<IDocument> {
    // Verify bot belongs to user
    const bot = await Bot.findOne({ _id: botId, userId });
    if (!bot) {
      throw new AppError('Bot not found', 404);
    }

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

    const doc = await DocumentModel.create({
      botId,
      fileName: file.originalname,
      fileType,
      filePath: file.path,
      fileSize: file.size,
      status: 'pending',
    });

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

    // Delete file from disk
    try {
      if (fs.existsSync(doc.filePath)) {
        fs.unlinkSync(doc.filePath);
      }
    } catch {
      // File might already be deleted
    }

    // Delete document record
    await DocumentModel.findByIdAndDelete(documentId);
  }
}
