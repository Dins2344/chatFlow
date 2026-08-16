import React from 'react';

/**
 * A deliberately tiny Markdown renderer for assistant messages.
 *
 * Why not a library: this bundle loads on every page view of every customer's
 * website. `marked` + a sanitizer is ~40kB for a feature where we need maybe
 * six constructs. LLMs emit a narrow, predictable subset — bold, italic,
 * inline code, fenced code, bullets, numbered lists — and that is all this
 * handles. Anything else renders as literal text, which is the correct
 * failure mode.
 *
 * Why it returns React nodes rather than an HTML string: the input is model
 * output, shaped by visitor questions and by whatever text sits in the
 * customer's uploaded documents. Building HTML and using
 * dangerouslySetInnerHTML would make prompt injection into script execution
 * on the customer's own domain a one-step attack. React escapes every text
 * node it renders, so this path cannot inject markup at all.
 */

/** Matches **bold**, *italic*, _italic_, and `code`, in that precedence. */
const INLINE_PATTERN = /(\*\*[^*]+\*\*|\*[^*]+\*|_[^_]+_|`[^`]+`)/g;

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const parts = text.split(INLINE_PATTERN).filter(Boolean);

  return parts.map((part, i) => {
    const key = `${keyPrefix}-${i}`;

    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={key}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return <code key={key} className="cf-code">{part.slice(1, -1)}</code>;
    }
    if (
      ((part.startsWith('*') && part.endsWith('*')) ||
        (part.startsWith('_') && part.endsWith('_'))) &&
      part.length > 2
    ) {
      return <em key={key}>{part.slice(1, -1)}</em>;
    }
    return <React.Fragment key={key}>{part}</React.Fragment>;
  });
}

const BULLET = /^\s*[-*+]\s+(.*)$/;
const NUMBERED = /^\s*\d+[.)]\s+(.*)$/;

export function Markdown({ content }: { content: string }): React.ReactElement {
  const lines = content.split('\n');
  const blocks: React.ReactNode[] = [];

  let paragraph: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let code: string[] | null = null;

  const flushParagraph = () => {
    if (paragraph.length === 0) return;
    const text = paragraph.join(' ');
    blocks.push(
      <p key={`p-${blocks.length}`} className="cf-md-p">
        {renderInline(text, `p-${blocks.length}`)}
      </p>
    );
    paragraph = [];
  };

  const flushList = () => {
    if (!list) return;
    const { ordered, items } = list;
    const key = `l-${blocks.length}`;
    const children = items.map((item, i) => (
      <li key={`${key}-${i}`}>{renderInline(item, `${key}-${i}`)}</li>
    ));
    blocks.push(
      ordered ? (
        <ol key={key} className="cf-md-list">{children}</ol>
      ) : (
        <ul key={key} className="cf-md-list">{children}</ul>
      )
    );
    list = null;
  };

  const flushAll = () => {
    flushParagraph();
    flushList();
  };

  for (const line of lines) {
    // Fenced code blocks swallow everything until the closing fence, so no
    // inline formatting is applied to their contents.
    if (line.trimStart().startsWith('```')) {
      if (code === null) {
        flushAll();
        code = [];
      } else {
        blocks.push(
          <pre key={`c-${blocks.length}`} className="cf-md-pre">
            <code>{code.join('\n')}</code>
          </pre>
        );
        code = null;
      }
      continue;
    }

    if (code !== null) {
      code.push(line);
      continue;
    }

    if (line.trim() === '') {
      flushAll();
      continue;
    }

    const bullet = line.match(BULLET);
    if (bullet) {
      flushParagraph();
      if (!list || list.ordered) {
        flushList();
        list = { ordered: false, items: [] };
      }
      list.items.push(bullet[1]);
      continue;
    }

    const numbered = line.match(NUMBERED);
    if (numbered) {
      flushParagraph();
      if (!list || !list.ordered) {
        flushList();
        list = { ordered: true, items: [] };
      }
      list.items.push(numbered[1]);
      continue;
    }

    flushList();
    paragraph.push(line.trim());
  }

  // An unterminated code fence still renders what it captured.
  if (code !== null && code.length > 0) {
    blocks.push(
      <pre key={`c-${blocks.length}`} className="cf-md-pre">
        <code>{code.join('\n')}</code>
      </pre>
    );
  }
  flushAll();

  return <>{blocks}</>;
}
