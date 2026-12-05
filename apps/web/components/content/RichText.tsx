import React from 'react';

type Block = { type: 'heading' | 'paragraph'; text: string } | { type: 'list'; items: string[] };

/**
 * Plain-text editorial body to React elements: blank lines separate blocks,
 * "## " starts a heading and "- " starts a list item. Text is never parsed
 * as HTML, so stored content cannot inject markup.
 */
function parse(body: string): Block[] {
  const blocks: Block[] = [];
  for (const chunk of body.replace(/\r\n/g, '\n').split(/\n{2,}/)) {
    const lines = chunk.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) continue;
    if (lines.every((l) => l.startsWith('- '))) {
      blocks.push({ type: 'list', items: lines.map((l) => l.slice(2)) });
    } else if (lines[0].startsWith('## ')) {
      blocks.push({ type: 'heading', text: lines[0].slice(3) });
      if (lines.length > 1) blocks.push({ type: 'paragraph', text: lines.slice(1).join(' ') });
    } else {
      blocks.push({ type: 'paragraph', text: lines.join(' ') });
    }
  }
  return blocks;
}

export function RichText({ body, compact = false }: { body: string; compact?: boolean }) {
  const text = compact ? 'text-xs sm:text-sm' : 'text-sm sm:text-base';
  return (
    <div className={compact ? 'space-y-2' : 'space-y-4'}>
      {parse(body).map((block, i) =>
        block.type === 'heading' ? (
          <h2 key={i} className="text-lg sm:text-xl font-extrabold text-[#102F60] dark:text-white">
            {block.text}
          </h2>
        ) : block.type === 'list' ? (
          <ul key={i} className={`list-disc pl-5 space-y-1 ${text} text-[#172033] dark:text-slate-200 leading-relaxed`}>
            {block.items.map((item, j) => (
              <li key={j}>{item}</li>
            ))}
          </ul>
        ) : (
          <p key={i} className={`${text} text-[#172033] dark:text-slate-200 leading-relaxed`}>
            {block.text}
          </p>
        ),
      )}
    </div>
  );
}
