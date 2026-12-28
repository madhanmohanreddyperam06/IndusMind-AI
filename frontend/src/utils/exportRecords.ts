export interface ExportableRecord {
  id: string;
  name: string;
  type: string;
  document: string;
  document_id: string;
  page: number | null;
  confidence: number;
  extracted: string;
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? '');
  if (str.includes('"') || str.includes(',') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  window.URL.revokeObjectURL(url);
  document.body.removeChild(anchor);
}

export function exportRecordsAsCsv(filename: string, items: ExportableRecord[]): void {
  const header = ['ID', 'Name', 'Category', 'Document', 'Document ID', 'Page', 'Confidence', 'Extracted At'];
  const lines = [
    header.join(','),
    ...items.map((item) =>
      [
        escapeCsvCell(item.id),
        escapeCsvCell(item.name),
        escapeCsvCell(item.type),
        escapeCsvCell(item.document),
        escapeCsvCell(item.document_id),
        escapeCsvCell(item.page ?? ''),
        escapeCsvCell(Math.round(item.confidence * 100) + '%'),
        escapeCsvCell(item.extracted),
      ].join(',')
    ),
  ];
  triggerDownload(filename, lines.join('\n'), 'text/csv;charset=utf-8;');
}

export function exportRecordsAsJson(filename: string, payload: unknown): void {
  triggerDownload(filename, JSON.stringify(payload, null, 2), 'application/json;charset=utf-8;');
}
