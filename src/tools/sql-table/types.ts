export type SqlCellValue = string | number | Uint8Array | null;

export interface ForeignKeyInfo {
  id: number;
  fromColumn: string;
  toTable: string;
  toColumn: string;
  onUpdate: string;
  onDelete: string;
}

export interface IndexInfo {
  name: string;
  unique: boolean;
  columns: string[];
  origin: string;
}

export interface ColumnInfo {
  cid: number;
  name: string;
  type: string;
  originalType?: string;
  notNull: boolean;
  defaultValue: string | null;
  primaryKey: number;
  autoIncrement: boolean;
  unique: boolean;
  unsigned: boolean;
  comment?: string;
  foreignKey?: {
    toTable: string;
    toColumn: string;
  };
}

export interface TableRow {
  rowid: number | null;
  values: SqlCellValue[];
}

export interface TableInfo {
  name: string;
  columns: ColumnInfo[];
  rows: TableRow[];
  rowCount: number;
  indexes: IndexInfo[];
  foreignKeys: ForeignKeyInfo[];
  comment?: string;
  engine?: string;
  hasRowId: boolean;
  autoCreated?: boolean;
  inferredColumns?: boolean;
}

export interface QueryResultSet {
  id: string;
  label: string;
  sql: string;
  columns: string[];
  rows: SqlCellValue[][];
  executionTimeMs: number;
}

export interface SqlExecutionError {
  message: string;
  statement?: string;
  line?: number;
}

export interface ScriptExecutionResult {
  tables: TableInfo[];
  queryResults: QueryResultSet[];
  executedStatements: number;
  executionTimeMs: number;
  warnings: string[];
  error: SqlExecutionError | null;
}

export interface GeneratedSqlEntry {
  id: string;
  type: 'INSERT' | 'UPDATE' | 'DELETE';
  tableName: string;
  sql: string;
  timestamp: number;
}
