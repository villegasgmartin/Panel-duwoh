/** Descarga un texto como archivo (CSV, etc.). Con BOM para que Excel lea bien los acentos. */
export function downloadText(filename: string, text: string, type: string): void {
  const blob = new Blob(['﻿', text], { type: `${type};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
