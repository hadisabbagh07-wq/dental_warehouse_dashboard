import { useEffect, useRef, useState } from 'react';

/** Text typed in a filter reaches the URL (and the server) after a short pause. */
export function useDebouncedText(value: string, onCommit: (text: string) => void) {
  const [text, setText] = useState(value);
  // The URL changed from elsewhere (clear filters, back button): show it.
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    setText(value);
  }
  const commit = useRef(onCommit);
  useEffect(() => {
    commit.current = onCommit;
  });
  useEffect(() => {
    if (text === value) return undefined;
    const timer = setTimeout(() => {
      commit.current(text);
    }, 300);
    return () => {
      clearTimeout(timer);
    };
  }, [text, value]);
  return [text, setText] as const;
}
