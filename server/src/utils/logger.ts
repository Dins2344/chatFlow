export function createLogger(context: string) {
  return {
    info: (message: string, ...args: unknown[]) => {
      console.log(`[${context}] ${message}`, ...args);
    },
    warn: (message: string, ...args: unknown[]) => {
      console.warn(`[${context}] ⚠️  ${message}`, ...args);
    },
    error: (message: string, ...args: unknown[]) => {
      console.error(`[${context}] ❌ ${message}`, ...args);
    },
    debug: (message: string, ...args: unknown[]) => {
      if (process.env.NODE_ENV !== 'production') {
        console.debug(`[${context}] 🐛 ${message}`, ...args);
      }
    },
  };
}
