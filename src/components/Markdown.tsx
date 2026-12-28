import { Fragment, type ReactNode } from 'react';

/**
 * The few marks the assistant uses: paragraphs, lists, headings, bold, italic.
 * Everything else, HTML and links included, is shown as plain text, so a reply
 * can never add a link or a script to the page.
 */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\s][^*\n]*\*)/g).map((part, index) => {
    if (/^(\*\*|__).+\1$/.test(part)) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (/^\*[^*]+\*$/.test(part)) return <em key={index}>{part.slice(1, -1)}</em>;
    return <Fragment key={index}>{part}</Fragment>;
  });
}

type Block = { kind: 'p' | 'h' | 'ul' | 'ol'; lines: string[]; start?: number };

export function parseBlocks(source: string): Block[] {
  const blocks: Block[] = [];
  let open = null as Block | null;
  for (const raw of source.split(/\r?\n/)) {
    const line = raw.trim();
    const bullet = line.match(/^[-*•]\s+(.*)$/);
    const numbered = line.match(/^(\d{1,3})[.)]\s+(.*)$/);
    const heading = line.match(/^#{1,6}\s+(.*)$/);
    if (!line) {
      if (open?.kind === 'p') open = null;
    } else if (heading) {
      blocks.push({ kind: 'h', lines: [heading[1]] });
      open = null;
    } else if (bullet || numbered) {
      const kind = bullet ? 'ul' : 'ol';
      if (open?.kind !== kind)
        blocks.push((open = { kind, lines: [], start: numbered ? Number(numbered[1]) : undefined }));
      open!.lines.push(bullet ? bullet[1] : numbered![2]);
    } else if (open?.kind === 'p') {
      open.lines.push(line);
    } else {
      blocks.push((open = { kind: 'p', lines: [line] }));
    }
  }
  return blocks;
}

export function Markdown({ children }: { children: string }) {
  return (
    <div className="prose">
      {parseBlocks(children).map((block, index) => {
        if (block.kind === 'h')
          return (
            <p className="prose-heading" key={index}>
              {inline(block.lines[0])}
            </p>
          );
        if (block.kind === 'p')
          return (
            <p key={index}>
              {block.lines.map((line, row) => (
                <Fragment key={row}>
                  {row > 0 && <br />}
                  {inline(line)}
                </Fragment>
              ))}
            </p>
          );
        const items = block.lines.map((line, row) => <li key={row}>{inline(line)}</li>);
        return block.kind === 'ul' ? (
          <ul key={index}>{items}</ul>
        ) : (
          <ol key={index} start={block.start}>
            {items}
          </ol>
        );
      })}
    </div>
  );
}
