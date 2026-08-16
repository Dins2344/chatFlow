import dns from 'dns/promises';
import net from 'net';
import { AppError } from '../middleware/error-handler.js';
import { createLogger } from '../utils/logger.js';

const logger = createLogger('WebFetcher');

const MAX_BYTES = 2 * 1024 * 1024; // 2 MB of HTML is a very large page
const TIMEOUT_MS = 15_000;
const USER_AGENT = 'ChatFlowBot/1.0 (+https://chatflow.ai/bot)';

/**
 * Rejects URLs that resolve to private, loopback, or link-local addresses.
 *
 * This is SSRF defence, and it is the reason this module exists rather than a
 * bare fetch(). The URL comes from a customer, and our server fetches it with
 * whatever network position the server has — inside a VPC that reaches
 * databases, internal admin panels, and cloud metadata endpoints. Without this
 * check, `http://169.254.169.254/latest/meta-data/iam/...` would let any
 * signed-up user read our cloud credentials through the ingestion feature.
 *
 * Note this narrows but does not eliminate the risk: a DNS entry could change
 * between this check and the actual connection (a TOCTOU rebinding attack).
 * Closing that fully needs connection-level pinning; egress firewall rules are
 * the appropriate second layer in production.
 */
async function assertPublicUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new AppError('That does not look like a valid URL.', 400);
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new AppError('Only http and https URLs can be crawled.', 400);
  }

  const hostname = url.hostname.toLowerCase();

  // Block obvious local names before paying for a DNS lookup.
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.internal') ||
    hostname.endsWith('.local')
  ) {
    throw new AppError('That host cannot be crawled.', 400);
  }

  const addresses: string[] = [];
  if (net.isIP(hostname)) {
    addresses.push(hostname);
  } else {
    try {
      const resolved = await dns.lookup(hostname, { all: true });
      addresses.push(...resolved.map((r) => r.address));
    } catch {
      throw new AppError(`Could not resolve ${hostname}.`, 400);
    }
  }

  for (const address of addresses) {
    if (isPrivateAddress(address)) {
      throw new AppError('That host cannot be crawled.', 400);
    }
  }

  return url;
}

function isPrivateAddress(address: string): boolean {
  if (net.isIPv4(address)) {
    const parts = address.split('.').map(Number);
    const [a, b] = parts;
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // loopback
    if (a === 0) return true; // "this network"
    if (a === 169 && b === 254) return true; // link-local + cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a >= 224) return true; // multicast / reserved
    return false;
  }

  const v6 = address.toLowerCase();
  if (v6 === '::1' || v6 === '::') return true;
  if (v6.startsWith('fe80')) return true; // link-local
  if (v6.startsWith('fc') || v6.startsWith('fd')) return true; // unique local
  // IPv4-mapped IPv6 (::ffff:10.0.0.1) — re-check the embedded v4 address.
  const mapped = v6.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return isPrivateAddress(mapped[1]);
  return false;
}

/**
 * Strips HTML to readable text.
 *
 * Deliberately regex-based rather than a DOM parser: we need "roughly the
 * words on the page" for embedding, not a faithful tree. script/style/nav
 * content is removed first because navigation chrome repeated across every
 * page produces near-identical chunks that pollute retrieval.
 */
export function htmlToText(html: string): string {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    // Block-level tags become newlines so sentences do not run together.
    .replace(/<\/(p|div|h[1-6]|li|tr|section|article|br)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n\s*\n+/g, '\n\n')
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .trim();
}

/** Extracts <title> for a human-readable document name. */
export function extractTitle(html: string): string | null {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!match) return null;
  const title = htmlToText(match[1]).trim();
  return title.length > 0 ? title.slice(0, 200) : null;
}

/**
 * Validates a user-supplied URL and returns its normalized form.
 *
 * Exposed so callers can reject a bad or private address at request time —
 * giving immediate feedback — rather than letting it fail later inside a
 * background job where the user only sees a "failed" badge.
 */
export async function assertCrawlableUrl(raw: string): Promise<string> {
  const url = await assertPublicUrl(raw);
  // Drop the fragment: it never changes what the server returns, so keeping
  // it would let #a and #b be stored as two copies of the same page.
  url.hash = '';
  return url.toString();
}

export interface FetchedPage {
  url: string;
  title: string | null;
  text: string;
  bytes: number;
}

/** Fetches one page and returns its readable text. */
export async function fetchPage(rawUrl: string): Promise<FetchedPage> {
  const url = await assertPublicUrl(rawUrl);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(url.toString(), {
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,text/plain' },
    });

    if (!response.ok) {
      throw new AppError(
        `The page returned ${response.status} ${response.statusText}.`,
        400
      );
    }

    const contentType = response.headers.get('content-type') ?? '';
    if (!/text\/html|text\/plain|application\/xhtml/i.test(contentType)) {
      throw new AppError(
        `Expected a web page but got "${contentType || 'unknown'}".`,
        400
      );
    }

    const body = await response.text();
    if (body.length > MAX_BYTES) {
      throw new AppError('That page is too large to process (over 2 MB).', 400);
    }

    const text = /html/i.test(contentType) ? htmlToText(body) : body.trim();

    return {
      url: url.toString(),
      title: /html/i.test(contentType) ? extractTitle(body) : null,
      text,
      bytes: Buffer.byteLength(body),
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    if ((error as Error).name === 'AbortError') {
      throw new AppError('That page took too long to respond.', 400);
    }
    logger.error(`Fetch failed for ${rawUrl}: ${(error as Error).message}`);
    throw new AppError('Could not fetch that page.', 400);
  } finally {
    clearTimeout(timer);
  }
}
