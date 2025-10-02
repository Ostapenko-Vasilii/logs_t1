'use client';

import { useState, useEffect } from 'react';
import { ScrollArea } from './ui/scroll-area';

const JsonViewer = ({ jsonString }: { jsonString?: string }) => {
  const [parsedJson, setParsedJson] = useState<any>(null);

  useEffect(() => {
    if (jsonString) {
      try {
        setParsedJson(JSON.parse(jsonString));
      } catch {
        setParsedJson(jsonString);
      }
    } else {
      setParsedJson(null);
    }
  }, [jsonString]);

  if (parsedJson === null) {
    return <span className="text-muted-foreground italic">empty</span>;
  }

  return (
    <ScrollArea className="max-h-64">
      <pre className="font-code text-xs bg-muted/50 p-4 rounded-md">
        <code>{JSON.stringify(parsedJson, null, 2)}</code>
      </pre>
    </ScrollArea>
  );
};

export default JsonViewer;
