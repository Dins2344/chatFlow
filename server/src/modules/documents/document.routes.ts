import { Router } from 'express';
import multer from 'multer';
import { DocumentController } from './document.controller.js';
import { authenticate } from '../auth/auth.middleware.js';
import { validate } from '../../middleware/validate.js';
import { addUrlSchema } from './document.schema.js';

const router = Router();
const documentController = new DocumentController();

/**
 * Uploads are buffered in memory, not written to disk by multer.
 *
 * The storage driver decides where bytes actually land (local disk or S3),
 * and it cannot make that choice if multer has already committed the file to
 * a path. The 20 MB cap below is what keeps memory buffering safe.
 */
const upload = multer({
  storage: multer.memoryStorage(),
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

// Train from a web page. Most SMBs have a website but no PDF of their
// business, so this is often the only source they can actually provide.
router.post(
  '/:botId/documents/url',
  validate(addUrlSchema),
  (req, res, next) => documentController.addUrl(req, res, next)
);

router.get('/:botId/documents', (req, res, next) =>
  documentController.findAll(req, res, next)
);

router.post('/:botId/documents/:documentId/retry', (req, res, next) =>
  documentController.retry(req, res, next)
);

router.delete('/:botId/documents/:documentId', (req, res, next) =>
  documentController.delete(req, res, next)
);

export { router as documentRoutes };
