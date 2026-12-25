import type { SqlCellValue, TableInfo } from '../types';

export function formatCellForDisplay(value: SqlCellValue): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Uint8Array) {
    return `[BLOB ${value.byteLength} bytes]`;
  }
  return String(value);
}

/**
 * Format a JavaScript value as a SQL literal.
 */
export function formatSqlLiteral(value: SqlCellValue): string {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : 'NULL';
  }
  if (value instanceof Uint8Array) {
    const hex = Array.from(value, (b) => b.toString(16).padStart(2, '0')).join('');
    return `X'${hex}'`;
  }
  return `'${String(value).replace(/'/g, "''")}'`;
}

/**
 * Quote a SQL identifier safely with double quotes.
 */
export function quoteIdentifier(name: string): string {
  return `"${name.replace(/"/g, '""')}"`;
}

function escapeCsvCell(value: SqlCellValue): string {
  if (value === null || value === undefined) return '';
  const str = formatCellForDisplay(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportToCsv(columns: string[], rows: SqlCellValue[][]): string {
  const header = columns.map((c) => escapeCsvCell(c)).join(',');
  const body = rows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(','));
  return [header, ...body].join('\n');
}

export function exportToJson(columns: string[], rows: SqlCellValue[][], indent = 2): string {
  const objects = rows.map((row) => {
    const obj: Record<string, string | number | null> = {};
    columns.forEach((col, idx) => {
      const val = row[idx];
      obj[col] = val instanceof Uint8Array ? formatCellForDisplay(val) : (val ?? null);
    });
    return obj;
  });
  return JSON.stringify(objects, null, indent);
}

function escapeMarkdownCell(value: SqlCellValue): string {
  if (value === null || value === undefined) return '*NULL*';
  return formatCellForDisplay(value)
    .replace(/\|/g, '\\|')
    .replace(/\r?\n/g, '<br/>');
}

export function exportToMarkdown(columns: string[], rows: SqlCellValue[][]): string {
  if (columns.length === 0) return '';
  const header = `| ${columns.map((c) => escapeMarkdownCell(c)).join(' | ')} |`;
  const divider = `| ${columns.map(() => '---').join(' | ')} |`;
  const body = rows.map(
    (row) => `| ${columns.map((_, idx) => escapeMarkdownCell(row[idx] ?? null)).join(' | ')} |`,
  );
  return [header, divider, ...body].join('\n');
}

export function exportTableToInsertSql(
  tableName: string,
  columns: string[],
  rows: SqlCellValue[][],
): string {
  if (rows.length === 0 || columns.length === 0) {
    return `-- No rows in table ${tableName}`;
  }
  const quotedTable = quoteIdentifier(tableName);
  const quotedCols = columns.map(quoteIdentifier).join(', ');
  return rows
    .map(
      (row) =>
        `INSERT INTO ${quotedTable} (${quotedCols}) VALUES (${columns
          .map((_, idx) => formatSqlLiteral(row[idx] ?? null))
          .join(', ')});`,
    )
    .join('\n');
}

export function generateInsertSql(
  tableName: string,
  columns: string[],
  values: SqlCellValue[],
): string {
  const quotedTable = quoteIdentifier(tableName);
  const quotedCols = columns.map(quoteIdentifier).join(', ');
  const formattedVals = values.map(formatSqlLiteral).join(', ');
  return `INSERT INTO ${quotedTable} (${quotedCols}) VALUES (${formattedVals});`;
}

function buildWhereClause(conditions: Array<{ column: string; value: SqlCellValue }>): string {
  return conditions
    .map(({ column, value }) =>
      value === null
        ? `${quoteIdentifier(column)} IS NULL`
        : `${quoteIdentifier(column)} = ${formatSqlLiteral(value)}`,
    )
    .join(' AND ');
}

export function generateUpdateSql(
  tableName: string,
  targetColumn: string,
  newValue: SqlCellValue,
  whereConditions: Array<{ column: string; value: SqlCellValue }>,
): string {
  const quotedTable = quoteIdentifier(tableName);
  const where = buildWhereClause(whereConditions);
  return `UPDATE ${quotedTable} SET ${quoteIdentifier(targetColumn)} = ${formatSqlLiteral(newValue)} WHERE ${where};`;
}

export function generateDeleteSql(
  tableName: string,
  whereConditions: Array<{ column: string; value: SqlCellValue }>,
): string {
  const quotedTable = quoteIdentifier(tableName);
  const where = buildWhereClause(whereConditions);
  return `DELETE FROM ${quotedTable} WHERE ${where};`;
}

export function exportSchemaToMarkdown(table: TableInfo): string {
  const headers = ['Column', 'Type', 'Nullable', 'Key', 'Default', 'Comment'];
  const rows: SqlCellValue[][] = table.columns.map((col) => {
    const keys: string[] = [];
    if (col.primaryKey > 0) keys.push('PK');
    if (col.autoIncrement) keys.push('AI');
    if (col.unique) keys.push('UQ');
    if (col.foreignKey) keys.push(`FK -> ${col.foreignKey.toTable}.${col.foreignKey.toColumn}`);
    return [
      col.name,
      col.originalType || col.type || 'ANY',
      col.notNull ? 'NO' : 'YES',
      keys.join(', ') || '-',
      col.defaultValue ?? '',
      col.comment ?? '',
    ];
  });
  return `### Table: \`${table.name}\`\n\n${exportToMarkdown(headers, rows)}`;
}

export function exportSchemaToCsv(table: TableInfo): string {
  const headers = ['column', 'type', 'nullable', 'primary_key', 'auto_increment', 'unique', 'foreign_key', 'default', 'comment'];
  const rows: SqlCellValue[][] = table.columns.map((col) => [
    col.name,
    col.originalType || col.type || 'ANY',
    col.notNull ? 'NO' : 'YES',
    col.primaryKey > 0 ? 'YES' : 'NO',
    col.autoIncrement ? 'YES' : 'NO',
    col.unique ? 'YES' : 'NO',
    col.foreignKey ? `${col.foreignKey.toTable}.${col.foreignKey.toColumn}` : '',
    col.defaultValue ?? '',
    col.comment ?? '',
  ]);
  return exportToCsv(headers, rows);
}

export function exportSchemaToJson(table: TableInfo, indent = 2): string {
  return JSON.stringify(
    {
      table: table.name,
      comment: table.comment ?? null,
      engine: table.engine ?? null,
      rowCount: table.rowCount,
      columns: table.columns,
      indexes: table.indexes,
      foreignKeys: table.foreignKeys,
    },
    null,
    indent,
  );
}
