import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import type { Bot } from '../types';

const modelNames: Record<Bot['model'], string> = {
  anthropic: 'Claude',
  openai: 'OpenAI',
  gemini: 'Gemini',
};

/** Rows rather than cards: names line up, so a list of ten can be scanned. */
export function BotList({
  bots,
  action,
}: {
  bots: Bot[];
  action?: (bot: Bot) => ReactNode;
}) {
  return (
    <ul className="panel divide-y divide-surface-700/50 overflow-hidden">
      {bots.map((bot) => (
        <li
          key={bot._id}
          className="relative flex items-center gap-4 py-4 pl-5 pr-3 transition-colors hover:bg-surface-800/60"
        >
          <span
            className="size-3 shrink-0 rounded-full"
            style={{ background: bot.widgetConfig?.primaryColor }}
            title="Widget colour"
          />
          <div className="min-w-0 flex-1">
            {/* The stretched pseudo-element makes the whole row the link. */}
            <Link
              to={`/bots/${bot._id}`}
              className="font-semibold text-surface-50 after:absolute after:inset-0"
            >
              {bot.name}
            </Link>
            {bot.description && (
              <p className="truncate text-sm text-surface-300">{bot.description}</p>
            )}
          </div>
          <span className="hidden text-sm text-surface-400 sm:block">
            Answers with {modelNames[bot.model]}
          </span>
          {action && <div className="relative z-10">{action(bot)}</div>}
          <ChevronRight size={18} className="shrink-0 text-surface-500" aria-hidden="true" />
        </li>
      ))}
    </ul>
  );
}
