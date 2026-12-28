export type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type Size = 'sm' | 'md' | 'lg';

const variants: Record<Variant, string> = {
  primary: 'bg-primary-600 text-white hover:bg-primary-700',
  secondary:
    'bg-surface-800 text-surface-100 border border-surface-700 hover:bg-surface-700',
  ghost: 'text-surface-300 hover:bg-surface-800 hover:text-surface-100',
  danger: 'text-rose-300 border border-rose-400/30 hover:bg-rose-400/10',
};

const sizes: Record<Size, string> = {
  sm: 'px-3.5 py-2 text-sm',
  md: 'px-4 py-2.5 text-sm',
  lg: 'px-6 py-3 text-base',
};

/** Shared with links, so a link that looks like a button is still a link. */
export function buttonClass(variant: Variant = 'primary', size: Size = 'md') {
  return `inline-flex items-center justify-center gap-2 rounded-lg font-semibold
    whitespace-nowrap transition-colors duration-150 active:translate-y-px
    disabled:opacity-50 disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]}`;
}
