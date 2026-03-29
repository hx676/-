type ConsoleWithFilter = typeof console & { __paicanvasFilterApplied?: boolean };

export const initConsoleFilter = (): void => {
  if (typeof console === 'undefined') return;
  const consoleRef = console as ConsoleWithFilter;
  if (consoleRef.__paicanvasFilterApplied) return;
  consoleRef.__paicanvasFilterApplied = true;

  const originalError = console.error;
  const originalWarn = console.warn;
  const originalLog = console.log;

  const shouldFilter = (args: unknown[]): boolean => {
    for (const arg of args) {
      let msg = '';
      if (typeof arg === 'string') {
        msg = arg;
      } else if (arg && typeof arg === 'object') {
        const maybeMessage = (arg as { message?: string }).message;
        const maybeToString = (arg as { toString?: () => string }).toString;
        if (maybeMessage) msg = maybeMessage;
        else if (typeof maybeToString === 'function') msg = maybeToString.call(arg);
        else msg = JSON.stringify(arg);
      } else if (arg != null) {
        msg = String(arg);
      }

      if (
        msg.includes('Unable to preventDefault inside passive event listener') ||
        msg.includes('passive event listener invocation') ||
        (msg.includes('preventDefault') && msg.includes('passive')) ||
        msg.includes('The message port closed before a response was received')
      ) {
        return true;
      }
    }
    return false;
  };

  console.error = (...args: unknown[]) => {
    if (shouldFilter(args)) return;
    originalError.apply(console, args);
  };

  console.warn = (...args: unknown[]) => {
    if (shouldFilter(args)) return;
    originalWarn.apply(console, args);
  };

  console.log = (...args: unknown[]) => {
    if (shouldFilter(args)) return;
    originalLog.apply(console, args);
  };
};
