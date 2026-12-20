import type { CitationRecord, CitationStyle } from '../types/essaycraft';

/**
 * Formats a citation strictly from provided metadata without inventing missing dates, DOIs, or authors.
 */
export function formatCitation(record: CitationRecord, style: CitationStyle): string {
  const author = record.author.trim() || 'Author not provided';
  const year = record.year.trim() || 'n.d.';
  const title = record.title.trim() || 'Untitled source';
  const publisher = record.publisher.trim();
  const url = record.url.trim();

  switch (style) {
    case 'APA':
      return `${author} (${year}). ${title}.${publisher ? ` ${publisher}.` : ''}${url ? ` ${url}` : ''}`;
    case 'MLA':
      return `${author}. "${title}."${publisher ? ` ${publisher},` : ''} ${year}${url ? `, ${url}` : ''}.`;
    case 'Chicago':
      return `${author}. ${year}. "${title}."${publisher ? ` ${publisher}.` : ''}${url ? ` ${url}.` : ''}`;
    case 'IEEE':
      return `${author}, "${title},"${publisher ? ` ${publisher},` : ''} ${year}.${url ? ` [Online]. Available: ${url}` : ''}`;
    case 'Harvard':
      return `${author} (${year}) '${title}'${publisher ? `, ${publisher}` : ''}.${url ? ` Available at: ${url}` : ''}`;
    default:
      return `${author} (${year}). ${title}.${url ? ` ${url}` : ''}`;
  }
}

export function formatBibliography(records: CitationRecord[], style: CitationStyle): string {
  if (records.length === 0) return '';
  return records
    .map((r, i) => (style === 'IEEE' ? `[${i + 1}] ${formatCitation(r, style)}` : formatCitation(r, style)))
    .join('\n\n');
}
