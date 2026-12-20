import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import { jsPDF } from 'jspdf';
import type { EssayOutline } from '../types/essaycraft';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function sanitizeFilename(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 64) || 'essaycraft-document'
  );
}

export function outlineToMarkdown(outline: EssayOutline): string {
  const lines: string[] = [
    `# ${outline.suggestedTitle || outline.topic}`,
    '',
    `- **Essay Type:** ${outline.essayType}`,
    `- **Academic Level:** ${outline.academicLevel}`,
    `- **Target Word Count:** ${outline.wordLimit} words`,
    `- **Tone:** ${outline.tone}`,
    `- **Citation Style:** ${outline.citationStyle}`,
    `- **Language:** ${outline.language}`,
    '',
    '## Topic Overview',
    outline.topicExplanation,
    '',
    '## Essay Objective',
    outline.essayObjective,
    '',
    '## Core Thesis Statement',
    `> ${outline.thesisStatement}`,
    '',
  ];

  for (const sec of outline.sections) {
    lines.push(`## ${sec.heading} (${sec.allocatedWords} words)`);
    if (sec.hook) lines.push(`- **Hook:** ${sec.hook}`);
    if (sec.backgroundContext) lines.push(`- **Background Context:** ${sec.backgroundContext}`);
    lines.push(`- **Main Argument:** ${sec.mainArgument}`);
    if (sec.supportingPoints.length) {
      lines.push('- **Supporting Points:**');
      for (const p of sec.supportingPoints) lines.push(`  - ${p}`);
    }
    if (sec.suggestedEvidence.length) {
      lines.push('- **Suggested Evidence:**');
      for (const e of sec.suggestedEvidence) lines.push(`  - ${e}`);
    }
    if (sec.examples.length) {
      lines.push('- **Examples:**');
      for (const ex of sec.examples) lines.push(`  - ${ex}`);
    }
    if (sec.counterargument) lines.push(`- **Counterargument:** ${sec.counterargument}`);
    if (sec.rebuttal) lines.push(`- **Rebuttal:** ${sec.rebuttal}`);
    if (sec.transitionSentence) lines.push(`- **Transition:** ${sec.transitionSentence}`);
    lines.push(`- **Why This Section Matters:** ${sec.whyImportant}`);
    lines.push(`- **How to Develop Independently:** ${sec.howToDevelop}`);
    lines.push('');
  }

  lines.push('## Final Takeaway');
  lines.push(outline.conclusionTakeaway);
  lines.push('');

  if (outline.researchSuggestions.length) {
    lines.push('## Research Suggestions');
    for (const s of outline.researchSuggestions) lines.push(`- ${s}`);
  }

  return lines.join('\n');
}

export function htmlToPlainText(html: string): string {
  const div = document.createElement('div');
  div.innerHTML = html
    .replace(/<\/(p|h1|h2|h3|h4|li|blockquote|tr)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n');
  return (div.textContent || div.innerText || '').replace(/\n{3,}/g, '\n\n').trim();
}

export function downloadTextFile(content: string, filename: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  triggerDownload(blob, filename);
}

export function exportAsMarkdown(title: string, markdown: string) {
  downloadTextFile(markdown, `${sanitizeFilename(title)}.md`, 'text/markdown;charset=utf-8');
}

export function exportAsPlainText(title: string, text: string) {
  downloadTextFile(text, `${sanitizeFilename(title)}.txt`, 'text/plain;charset=utf-8');
}

export async function exportAsDocx(title: string, sections: Array<{ heading: string; body: string }>) {
  const children: Paragraph[] = [
    new Paragraph({
      text: title,
      heading: HeadingLevel.TITLE,
      spacing: { after: 240 },
    }),
  ];

  for (const sec of sections) {
    if (sec.heading) {
      children.push(
        new Paragraph({
          text: sec.heading,
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 240, after: 120 },
        })
      );
    }
    const paragraphs = sec.body.split(/\n+/).map((line) => line.trim()).filter(Boolean);
    for (const p of paragraphs) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: p, size: 22 })],
          spacing: { after: 120 },
        })
      );
    }
  }

  const doc = new Document({
    sections: [{ properties: {}, children }],
  });

  const blob = await Packer.toBlob(doc);
  triggerDownload(blob, `${sanitizeFilename(title)}.docx`);
}

export function exportAsPdf(title: string, sections: Array<{ heading: string; body: string }>) {
  const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 52;
  const maxWidth = pageWidth - margin * 2;
  let y = margin;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - margin) {
      pdf.addPage();
      y = margin;
    }
  };

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(18);
  const titleLines = pdf.splitTextToSize(title, maxWidth);
  ensureSpace(titleLines.length * 24 + 16);
  pdf.text(titleLines, margin, y);
  y += titleLines.length * 24 + 12;

  for (const sec of sections) {
    if (sec.heading) {
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(13);
      const hLines = pdf.splitTextToSize(sec.heading, maxWidth);
      ensureSpace(hLines.length * 18 + 14);
      pdf.text(hLines, margin, y);
      y += hLines.length * 18 + 6;
    }

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(10.5);
    const paras = sec.body.split(/\n+/).map((line) => line.trim()).filter(Boolean);
    for (const para of paras) {
      const lines = pdf.splitTextToSize(para, maxWidth);
      for (const line of lines) {
        ensureSpace(15);
        pdf.text(line, margin, y);
        y += 15;
      }
      y += 6;
    }
    y += 8;
  }

  pdf.save(`${sanitizeFilename(title)}.pdf`);
}
