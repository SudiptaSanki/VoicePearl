import { useEffect, useState } from 'react';

const DOCUMENT_KEY = 'voice.document.v1';

interface StoredDocument {
  text: string;
  sourceTitle: string;
}

function loadDocument(): StoredDocument {
  try {
    const raw = window.sessionStorage.getItem(DOCUMENT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredDocument>;
      return {
        text: typeof parsed.text === 'string' ? parsed.text : '',
        sourceTitle: typeof parsed.sourceTitle === 'string' ? parsed.sourceTitle : '',
      };
    }
  } catch {
    // A blocked session store simply means no restoration.
  }
  return { text: '', sourceTitle: '' };
}

/**
 * The document lives in sessionStorage, not localStorage. It survives a reload
 * in this tab, then disappears when the tab closes. A new tab starts empty.
 */
export function useDocument() {
  const [initial] = useState(loadDocument);
  const [text, setText] = useState(initial.text);
  const [sourceTitle, setSourceTitle] = useState(initial.sourceTitle);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(DOCUMENT_KEY, JSON.stringify({ text, sourceTitle }));
    } catch {
      // Large documents or private windows can hit the quota. Keep working.
    }
  }, [text, sourceTitle]);

  return { text, setText, sourceTitle, setSourceTitle };
}
