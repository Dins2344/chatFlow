export function PageLoader() {
  return (
    <div className="flex flex-col items-center justify-center gap-4 min-h-[60vh]" role="status">
      <div className="trace-progress w-40" />
      <p className="text-surface-400 text-sm">Loading</p>
    </div>
  );
}
