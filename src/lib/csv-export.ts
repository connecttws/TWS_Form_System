const FORMULA_PREFIXES = ["=", "+", "-", "@", "\t", "\r"];

/**
 * Escapes a single CSV cell safely and neutralizes spreadsheet formula injection.
 */
export function escapeCsvCell(raw: string | number | null | undefined): string {
  if (raw === null || raw === undefined) return "";
  let str = String(raw);

  if (str.length > 0 && FORMULA_PREFIXES.some((prefix) => str.startsWith(prefix))) {
    str = `'${str}`;
  }

  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export interface CsvExportInput {
  headers: string[];
  rows: Array<Array<string | number | null | undefined>>;
}

/**
 * Produces a UTF-8 BOM-prefixed CSV string for clean Excel/Google Sheets import.
 */
export function buildSubmissionsCsv(input: CsvExportInput): string {
  const headerLine = input.headers.map((h) => escapeCsvCell(h)).join(",");
  const bodyLines = input.rows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(","));
  return `\uFEFF${[headerLine, ...bodyLines].join("\r\n")}`;
}
