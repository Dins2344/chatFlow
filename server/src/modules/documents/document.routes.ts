import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { DocumentController } from './document.controller.js';
import { authenticate } from '../auth/auth.middleware.js';

const router = Router();
const documentController = new DocumentController();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, path.join(process.cwd(), 'uploads'));
  },
  filename: (_req, file, cb) => {
    const uniqueName = `${uuidv4()}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 20 * 1024 * 1024, // 20MB limit
  },
  fileFilter: (_req, file, cb) => {
    const allowedMimes = [
      'application/pdf',
      'text/plain',
      'text/markdown',
    ];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Accepted: PDF, TXT, MD'));
    }
  },
});

// All document routes require authentication
router.use(authenticate);

router.post(
  '/:botId/documents',
  upload.single('file'),
  (req, res, next) => documentController.upload(req, res, next)
);

router.get('/:botId/documents', (req, res, next) =>
  documentController.findAll(req, res, next)
);

router.delete('/:botId/documents/:documentId', (req, res, next) =>
  documentController.delete(req, res, next)
);

export { router as documentRoutes };
