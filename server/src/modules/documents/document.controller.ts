import { Response, NextFunction } from 'express';
import { DocumentService } from './document.service.js';
import { IngestionService } from './ingestion.service.js';
import { AppError } from '../../middleware/error-handler.js';
import type { AuthRequest } from '../auth/auth.middleware.js';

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
        console.error('Ingestion failed:', error);
      });

      res.status(201).json({
        status: 'success',
        data: { document: doc },
      });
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
