import { Response, NextFunction } from 'express';
import { DocumentService } from './document.service.js';
import { IngestionService } from './ingestion.service.js';
import { AppError } from '../../middleware/error-handler.js';
import { createLogger } from '../../utils/logger.js';
import type { AuthRequest } from '../auth/auth.middleware.js';

const logger = createLogger('DocumentController');
const documentService = new DocumentService();
const ingestionService = new IngestionService();

export class DocumentController {
  async upload(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.file) {
        throw new AppError('No file uploaded', 400);
      }

      const doc = await documentService.create(
        req.params.botId as string,
        req.userId!,
        req.file
      );

      // Trigger async ingestion (fire and forget)
      ingestionService.ingestDocument(doc._id.toString()).catch((error) => {
        logger.error(`Ingestion failed for ${doc._id}:`, error);
      });

      res.status(201).json({
        status: 'success',
        data: { document: doc },
      });
    } catch (error) {
      next(error);
    }
  }

  /** Adds a web page as a training source. */
  async addUrl(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const doc = await documentService.createFromUrl(
        req.params.botId as string,
        req.userId!,
        req.body.url
      );

      ingestionService.ingestDocument(doc._id.toString()).catch((error) => {
        logger.error(`Ingestion failed for ${doc._id}:`, error);
      });

      res.status(201).json({
        status: 'success',
        data: { document: doc },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Re-runs ingestion for a document that failed.
   *
   * Ingestion is fire-and-forget in-process, so a server restart mid-upload
   * strands a document at `processing` forever and a transient error (a slow
   * page, a rate-limited embedding call) strands it at `failed`. Without this,
   * the only fix is delete-and-re-upload.
   */
  async retry(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const doc = await documentService.resetForRetry(
        req.params.documentId as string,
        req.params.botId as string,
        req.userId!
      );

      ingestionService.ingestDocument(doc._id.toString()).catch((error) => {
        logger.error(`Retry ingestion failed for ${doc._id}:`, error);
      });

      res.json({ status: 'success', data: { document: doc } });
    } catch (error) {
      next(error);
    }
  }

  async findAll(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const documents = await documentService.findAllByBot(
        req.params.botId as string,
        req.userId!
      );
      res.json({
        status: 'success',
        data: { documents },
      });
    } catch (error) {
      next(error);
    }
  }

  async delete(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      await documentService.delete(
        req.params.documentId as string,
        req.params.botId as string,
        req.userId!
      );
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
}
