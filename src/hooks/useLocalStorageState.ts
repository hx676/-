import { useEffect, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';

const safeParse = (value: string | null): unknown => {
  if (value == null) return undefined;
  try {
    return JSON.parse(value);
  } catch (e) {
    return value;
  }
};

const safeSerialize = (value: unknown): string => {
  try {
    return JSON.stringify(value);
  } catch (e) {
    return String(value);
  }
};

export const useLocalStorageState = <T>(
  key: string,
  defaultValue: T,
): [T, Dispatch<SetStateAction<T>>] => {
  const [state, setState] = useState<T>(() => {
    try {
      const stored = localStorage.getItem(key);
      if (stored == null) return defaultValue;
      const parsed = safeParse(stored) as T | undefined;
      return parsed === undefined ? defaultValue : parsed;
    } catch (e) {
      return defaultValue;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(key, safeSerialize(state));
    } catch (e) {
      // ignore storage errors
    }
  }, [key, state]);

  return [state, setState];
};
