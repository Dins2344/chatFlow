import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../Logo';
import { SourceTrace } from '../SourceTrace';

/** Shared frame for sign in, sign up and password reset. */
export function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div className="flex flex-col px-6 py-6 sm:px-12">
        <Link to="/" className="self-start rounded-lg">
          <Logo />
        </Link>
        <main className="w-full max-w-sm m-auto py-12">
          <h1 className="text-3xl font-semibold text-surface-50">{title}</h1>
          {subtitle && <p className="text-surface-300 mt-2">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </main>
      </div>
      <aside className="hidden lg:flex items-center bg-surface-900 px-10 xl:px-16">
        <div className="w-full max-w-lg mx-auto">
          <SourceTrace stacked />
        </div>
      </aside>
    </div>
  );
}
