import { useLayoutEffect, useRef, useState } from 'react';

type PassageId = 'returns' | 'delivery';

/**
 * Example content, labelled as such on the page. Each passage opens with its
 * markable sentence so the line reaches it without crossing other text.
 */
const passages: { id: PassageId; heading: string; mark: string; after: string }[] = [
  {
    id: 'returns',
    heading: 'Returns',
    mark: 'Sale items can be returned within 14 days if the tags are still on.',
    after: ' Full-price items have 30 days.',
  },
  {
    id: 'delivery',
    heading: 'Delivery',
    mark: 'Order before 2pm and we post it the same day.',
    after: ' Everything is packed in our studio, and large pieces travel by courier.',
  },
];

const questions: { ask: string; answer: string; source: PassageId | null }[] = [
  {
    ask: 'Can I return a sale item?',
    answer: 'Yes, within 14 days, as long as the tags are still on.',
    source: 'returns',
  },
  {
    ask: 'When will my order ship?',
    answer: 'The same day, if you order before 2pm.',
    source: 'delivery',
  },
  {
    ask: 'Do you repair old pieces?',
    answer: "I don't have enough information to answer that.",
    source: null,
  },
];

/**
 * The product's promise, made visible: every answer is joined by a line to the
 * passage it came from, and a question the page cannot answer gets no line.
 */
export function SourceTrace({ stacked = false }: { stacked?: boolean }) {
  const [active, setActive] = useState(0);
  const [path, setPath] = useState('');
  const frameRef = useRef<HTMLDivElement>(null);
  const answerRef = useRef<HTMLParagraphElement>(null);
  const markRef = useRef<HTMLElement>(null);
  const { answer, ask, source } = questions[active];

  // The line is measured, not positioned in CSS, because both ends move with
  // text wrapping and the two columns stack on narrow screens.
  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;

    const measure = () => {
      // No rects means an ancestor is display:none (the sign-in aside on phones).
      const m = markRef.current?.getClientRects()[0];
      if (!answerRef.current || !m) {
        setPath('');
        return;
      }
      const f = frame.getBoundingClientRect();
      const a = answerRef.current.getBoundingClientRect();
      const endY = m.top + m.height / 2 - f.top;

      if (m.left > a.right) {
        const x1 = a.right - f.left;
        const y1 = a.top + a.height / 2 - f.top;
        const x2 = m.left - f.left - 2;
        const bend = (x2 - x1) / 2;
        setPath(`M${x1} ${y1}C${x1 + bend} ${y1} ${x2 - bend} ${endY} ${x2} ${endY}`);
      } else {
        // Stacked: leave the answer's lower edge and run down the page margin.
        const x1 = a.left - f.left + 28;
        const y1 = a.bottom - f.top;
        const x2 = m.left - f.left - 2;
        const margin = x2 - 12;
        const turn = Math.min(y1 + 24, endY - 12);
        setPath(
          `M${x1} ${y1}C${x1} ${turn} ${margin} ${y1 + 4} ${margin} ${turn + 14}V${endY - 8}Q${margin} ${endY} ${x2} ${endY}`
        );
      }
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    // Fallback-font metrics differ, so measure again once the real one lands.
    document.fonts.ready.then(measure);
    return () => observer.disconnect();
  }, [active]);

  return (
    <figure>
      <div
        ref={frameRef}
        className={`relative grid gap-10 ${
          stacked ? '' : 'lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-28 lg:items-center'
        }`}
      >
        <div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Example questions">
            {questions.map((q, i) => (
              <button
                key={q.ask}
                type="button"
                aria-pressed={i === active}
                onClick={() => setActive(i)}
                className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                  i === active
                    ? 'bg-primary-600 text-white'
                    : 'bg-surface-800 text-surface-200 hover:bg-surface-700'
                }`}
              >
                {q.ask}
              </button>
            ))}
          </div>

          <div aria-live="polite" className="mt-6">
            <p className="sr-only">{ask}</p>
            <p
              ref={answerRef}
              className={`w-fit max-w-md rounded-2xl rounded-tl-sm px-5 py-4 text-lg leading-snug ${
                source
                  ? 'bg-surface-100 text-ink'
                  : 'border border-dashed border-surface-600 text-surface-200'
              }`}
            >
              {answer}
            </p>
            {!source && (
              <p className="mt-3 text-sm text-surface-400">
                Nothing on the page covers this, so it doesn't guess.
              </p>
            )}
          </div>
        </div>

        <div className="rounded-md bg-paper pl-9 pr-6 py-7 text-ink shadow-[0_20px_50px_rgb(8_5_30/0.45)] sm:pl-11 sm:pr-10">
          <p className="font-display text-xl font-semibold">Returns and delivery</p>
          {passages.map((p) => (
            <div key={p.id} className="mt-5">
              <p className="font-semibold">{p.heading}</p>
              <p className="mt-1 leading-relaxed text-[#4a4474]">
                {p.id === source ? (
                  <mark key={active} ref={markRef} className="trace-mark">
                    {p.mark}
                  </mark>
                ) : (
                  p.mark
                )}
                {p.after}
              </p>
            </div>
          ))}
        </div>

        {path && (
          <svg
            className="pointer-events-none absolute inset-0 size-full overflow-visible"
            fill="none"
            aria-hidden="true"
          >
            <path
              key={active}
              d={path}
              pathLength={1}
              className="trace-path stroke-signal"
              strokeWidth="3"
            />
          </svg>
        )}
      </div>
      <figcaption className="mt-5 text-sm text-surface-400">
        Example page from a small pottery shop. Pick a question to see where the answer comes from.
      </figcaption>
    </figure>
  );
}
