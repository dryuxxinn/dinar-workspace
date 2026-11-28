import * as React from "react";

/**
 * Wraps a function with React.cache() inside Next.js Server Components so
 * repeated calls during a single HTTP request share the same memoized result,
 * while remaining safely callable in non-RSC environments (e.g. Vitest).
 */
export function createRequestCache<T extends (...args: never[]) => unknown>(
  fn: T
): T {
  if (typeof React.cache === "function") {
    return React.cache(fn);
  }
  return fn;
}
