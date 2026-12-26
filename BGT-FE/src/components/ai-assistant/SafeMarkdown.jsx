function inlineContent(value) {
  const parts = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\((?:https?:\/\/)[^)]+\))/g;
  let cursor = 0;
  let match;
  while ((match = pattern.exec(value)) !== null) {
    if (match.index > cursor) parts.push(value.slice(cursor, match.index));
    const token = match[0];
    if (token.startsWith('**')) {
      parts.push(<strong key={`${match.index}-strong`} className="font-semibold">{token.slice(2, -2)}</strong>);
    } else if (token.startsWith('`')) {
      parts.push(<code key={`${match.index}-code`} className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[0.9em]">{token.slice(1, -1)}</code>);
    } else {
      const link = token.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
      if (link) {
        parts.push(<a key={`${match.index}-link`} href={link[2]} target="_blank" rel="noreferrer noopener" className="font-medium text-teal-800 underline underline-offset-2">{link[1]}</a>);
      } else {
        parts.push(token);
      }
    }
    cursor = pattern.lastIndex;
  }
  if (cursor < value.length) parts.push(value.slice(cursor));
  return parts;
}

export function SafeMarkdown({ content }) {
  const lines = String(content ?? '').split(/\r?\n/);
  const blocks = [];
  let list = [];

  function flushList() {
    if (!list.length) return;
    blocks.push(
      <ul key={`list-${blocks.length}`} className="my-2 list-disc space-y-1 pl-5">
        {list.map((item, index) => <li key={`${index}-${item.slice(0, 16)}`}>{inlineContent(item)}</li>)}
      </ul>,
    );
    list = [];
  }

  lines.forEach((line, index) => {
    const bullet = line.match(/^\s*[-*]\s+(.+)$/);
    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (bullet) {
      list.push(bullet[1]);
      return;
    }
    flushList();
    if (!line.trim()) return;
    if (heading) {
      const Tag = heading[1].length === 1 ? 'h3' : 'h4';
      blocks.push(<Tag key={`heading-${index}`} className="my-2 font-semibold text-slate-950">{inlineContent(heading[2])}</Tag>);
    } else {
      blocks.push(<p key={`line-${index}`} className="my-2 whitespace-pre-wrap">{inlineContent(line)}</p>);
    }
  });
  flushList();
  return <div className="break-words text-sm leading-6">{blocks}</div>;
}
