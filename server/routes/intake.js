import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { parseIntake } from '../services/parser.js';

const router = Router();

const intakeLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many intake parse requests. Please wait a minute.' } }
});

const IntakeBodySchema = z.object({
  text: z.string().min(5, 'Please enter at least a short description of what you need or offer.'),
  useLlm: z.boolean().optional().default(true)
});

router.post('/parse', intakeLimiter, async (req, res, next) => {
  try {
    const parsed = IntakeBodySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues.map((i) => i.message).join('; ')
        }
      });
    }
    const result = await parseIntake(parsed.data.text, { useLlm: parsed.data.useLlm });
    res.json({ draft: result });
  } catch (err) {
    next(err);
  }
});

export default router;
