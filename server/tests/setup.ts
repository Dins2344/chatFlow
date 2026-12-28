/**
 * Test environment.
 *
 * Set BEFORE any application module is imported, because config/env.ts parses
 * process.env at import time and exits the process if required vars are
 * missing. A stray import ordering change here shows up as the whole suite
 * dying with no output.
 */
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-at-least-16-chars-long';
process.env.GEMINI_API_KEY = 'test-not-used-no-network-calls';
process.env.OPENAI_API_KEY = 'sk-test-not-used-no-network-calls';
process.env.ANTHROPIC_API_KEY = 'sk-ant-test-not-used-no-network-calls';
process.env.STRIPE_SECRET_KEY = 'sk_test_fake';
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test_fake';
process.env.STRIPE_PRICE_STARTER = 'price_starter_test';
process.env.STRIPE_PRICE_PRO = 'price_pro_test';
// Redis is not available in tests. Every consumer of it (rate limiter, usage
// counters, response cache) is written to degrade gracefully, and these tests
// exercise that path deliberately.
process.env.REDIS_URL = 'redis://127.0.0.1:6399';
