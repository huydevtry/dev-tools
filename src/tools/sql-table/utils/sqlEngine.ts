import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js';
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import type {
  ColumnInfo,
  ForeignKeyInfo,
  IndexInfo,
  QueryResultSet,
  ScriptExecutionResult,
  SqlCellValue,
  SqlExecutionError,
  TableInfo,
  TableRow,
} from '../types';
import {
  generateDeleteSql,
  generateInsertSql,
  generateUpdateSql,
  quoteIdentifier,
} from './exporters';
import {
  normalizeSqlForSqlite,
  type ExtractedTableMeta,
} from './sqlDialect';

let sqlJsPromise: Promise<SqlJsStatic> | null = null;

async function getSqlJs(): Promise<SqlJsStatic> {
  if (!sqlJsPromise) {
    const isBrowser = typeof window !== 'undefined' && typeof document !== 'undefined';
    sqlJsPromise = initSqlJs(
      isBrowser
        ? {
            locateFile: () => wasmUrl,
          }
        : undefined,
    ).catch((err) => {
      sqlJsPromise = null;
      throw err;
    });
  }
  return sqlJsPromise;
}

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function buildPortableWhereConditions(
  table: TableInfo,
  row: TableRow,
): Array<{ column: string; value: SqlCellValue }> {
  const pkCols = table.columns
    .map((col, idx) => ({ col, idx }))
    .filter(({ col }) => col.primaryKey > 0)
    .sort((a, b) => a.col.primaryKey - b.col.primaryKey);

  if (pkCols.length > 0) {
    return pkCols.map(({ col, idx }) => ({
      column: col.name,
      value: row.values[idx] ?? null,
    }));
  }

  return table.columns.map((col, idx) => ({
    column: col.name,
    value: row.values[idx] ?? null,
  }));
}

export class SqlSession {
  private db: Database | null = null;
  private metadataByTable: Record<string, ExtractedTableMeta> = {};

  public hasDatabase(): boolean {
    return this.db !== null;
  }

  public dispose(): void {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
    this.metadataByTable = {};
  }

  public async executeScript(rawSql: string): Promise<ScriptExecutionResult> {
    const start = nowMs();
    const trimmed = rawSql.trim();

    if (!trimmed) {
      this.dispose();
      return {
        tables: [],
        queryResults: [],
        executedStatements: 0,
        executionTimeMs: 0,
        warnings: [],
        error: null,
      };
    }

    const SQL = await getSqlJs();
    this.dispose();
    this.db = new SQL.Database();

    const normalized = normalizeSqlForSqlite(rawSql);
    this.metadataByTable = normalized.metadataByTable;

    const queryResults: QueryResultSet[] = [];
    let executedStatements = 0;
    let error: SqlExecutionError | null = null;

    for (const stmt of normalized.statements) {
      const stmtStart = nowMs();
      try {
        const res = this.db.exec(stmt.sql);
        executedStatements++;

        for (const resultSet of res) {
          queryResults.push({
            id: `result-${queryResults.length + 1}`,
            label:
              queryResults.length === 0
                ? 'Query Result'
                : `Query Result #${queryResults.length + 1}`,
            sql: stmt.originalSql,
            columns: resultSet.columns,
            rows: resultSet.values as SqlCellValue[][],
            executionTimeMs: Math.max(0, Number((nowMs() - stmtStart).toFixed(2))),
          });
        }
      } catch (err) {
        error = {
          message: err instanceof Error ? err.message : String(err),
          statement: stmt.originalSql,
          line: stmt.startLine,
        };
        break;
      }
    }

    const tables = this.readAllTables();
    return {
      tables,
      queryResults,
      executedStatements,
      executionTimeMs: Math.max(0, Number((nowMs() - start).toFixed(2))),
      warnings: normalized.warnings,
      error,
    };
  }

  public async runQuickQuery(querySql: string): Promise<{
    results: QueryResultSet[];
    tables: TableInfo[];
    executionTimeMs: number;
    error: SqlExecutionError | null;
  }> {
    const start = nowMs();
    const trimmed = querySql.trim();
    if (!trimmed) {
      return {
        results: [],
        tables: this.readAllTables(),
        executionTimeMs: 0,
        error: null,
      };
    }

    if (!this.db) {
      const SQL = await getSqlJs();
      this.db = new SQL.Database();
    }

    const normalized = normalizeSqlForSqlite(querySql);
    const results: QueryResultSet[] = [];
    let error: SqlExecutionError | null = null;

    for (const stmt of normalized.statements) {
      const stmtStart = nowMs();
      try {
        const res = this.db.exec(stmt.sql);
        for (const resultSet of res) {
          results.push({
            id: `quick-${results.length + 1}`,
            label:
              results.length === 0
                ? 'Quick Query'
                : `Quick Query #${results.length + 1}`,
            sql: stmt.originalSql,
            columns: resultSet.columns,
            rows: resultSet.values as SqlCellValue[][],
            executionTimeMs: Math.max(0, Number((nowMs() - stmtStart).toFixed(2))),
          });
        }
      } catch (err) {
        error = {
          message: err instanceof Error ? err.message : String(err),
          statement: stmt.originalSql,
          line: stmt.startLine,
        };
        break;
      }
    }

    return {
      results,
      tables: this.readAllTables(),
      executionTimeMs: Math.max(0, Number((nowMs() - start).toFixed(2))),
      error,
    };
  }

  public updateCell(
    table: TableInfo,
    row: TableRow,
    colIndex: number,
    newValue: SqlCellValue,
  ): { tables: TableInfo[]; generatedSql: string } {
    if (!this.db) {
      throw new Error('No active SQL database session.');
    }

    const column = table.columns[colIndex];
    if (!column) {
      throw new Error('Invalid column index.');
    }

    const quotedTable = quoteIdentifier(table.name);
    const quotedCol = quoteIdentifier(column.name);

    if (table.hasRowId && row.rowid !== null) {
      this.db.run(
        `UPDATE ${quotedTable} SET ${quotedCol} = ? WHERE _rowid_ = ?`,
        [newValue, row.rowid],
      );
    } else {
      const whereConditions = buildPortableWhereConditions(table, row);
      const whereSql = whereConditions
        .map((c) =>
          c.value === null
            ? `${quoteIdentifier(c.column)} IS NULL`
            : `${quoteIdentifier(c.column)} = ?`,
        )
        .join(' AND ');
      const whereParams = whereConditions
        .filter((c) => c.value !== null)
        .map((c) => c.value);

      this.db.run(
        `UPDATE ${quotedTable} SET ${quotedCol} = ? WHERE ${whereSql}`,
        [newValue, ...whereParams],
      );
    }

    const portableWhere = buildPortableWhereConditions(table, row);
    const generatedSql = generateUpdateSql(
      table.name,
      column.name,
      newValue,
      portableWhere,
    );

    return {
      tables: this.readAllTables(),
      generatedSql,
    };
  }

  public insertRow(
    table: TableInfo,
    valuesByColumn: Record<string, SqlCellValue | undefined>,
  ): { tables: TableInfo[]; generatedSql: string } {
    if (!this.db) {
      throw new Error('No active SQL database session.');
    }

    const colsToInsert: string[] = [];
    const valsToInsert: SqlCellValue[] = [];

    for (const col of table.columns) {
      const val = valuesByColumn[col.name];
      // Omit undefined fields (e.g. AUTOINCREMENT or columns relying on DEFAULT)
      if (val === undefined) continue;
      colsToInsert.push(col.name);
      valsToInsert.push(val);
    }

    const quotedTable = quoteIdentifier(table.name);

    if (colsToInsert.length === 0) {
      this.db.run(`INSERT INTO ${quotedTable} DEFAULT VALUES`);
      return {
        tables: this.readAllTables(),
        generatedSql: `INSERT INTO ${quotedTable} DEFAULT VALUES;`,
      };
    }

    const placeholders = colsToInsert.map(() => '?').join(', ');
    const quotedCols = colsToInsert.map(quoteIdentifier).join(', ');
    this.db.run(
      `INSERT INTO ${quotedTable} (${quotedCols}) VALUES (${placeholders})`,
      valsToInsert,
    );

    return {
      tables: this.readAllTables(),
      generatedSql: generateInsertSql(table.name, colsToInsert, valsToInsert),
    };
  }

  public deleteRow(
    table: TableInfo,
    row: TableRow,
  ): { tables: TableInfo[]; generatedSql: string } {
    if (!this.db) {
      throw new Error('No active SQL database session.');
    }

    const quotedTable = quoteIdentifier(table.name);

    if (table.hasRowId && row.rowid !== null) {
      this.db.run(`DELETE FROM ${quotedTable} WHERE _rowid_ = ?`, [row.rowid]);
    } else {
      const whereConditions = buildPortableWhereConditions(table, row);
      const whereSql = whereConditions
        .map((c) =>
          c.value === null
            ? `${quoteIdentifier(c.column)} IS NULL`
            : `${quoteIdentifier(c.column)} = ?`,
        )
        .join(' AND ');
      const whereParams = whereConditions
        .filter((c) => c.value !== null)
        .map((c) => c.value);

      this.db.run(`DELETE FROM ${quotedTable} WHERE ${whereSql}`, whereParams);
    }

    const portableWhere = buildPortableWhereConditions(table, row);
    return {
      tables: this.readAllTables(),
      generatedSql: generateDeleteSql(table.name, portableWhere),
    };
  }

  public readAllTables(): TableInfo[] {
    if (!this.db) return [];

    const masterRes = this.db.exec(
      `SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY rowid ASC`,
    );
    if (masterRes.length === 0) return [];

    const tableNames = masterRes[0].values.map((row) => String(row[0]));
    const tables: TableInfo[] = [];

    for (const tableName of tableNames) {
      const quoted = quoteIdentifier(tableName);
      const tableMeta = this.metadataByTable[tableName.toLowerCase()];

      // Foreign keys
      const fkRes = this.db.exec(`PRAGMA foreign_key_list(${quoted})`);
      const foreignKeys: ForeignKeyInfo[] =
        fkRes.length > 0
          ? fkRes[0].values.map((r) => ({
              id: Number(r[0]),
              toTable: String(r[2]),
              fromColumn: String(r[3]),
              toColumn: String(r[4] ?? ''),
              onUpdate: String(r[5] ?? 'NO ACTION'),
              onDelete: String(r[6] ?? 'NO ACTION'),
            }))
          : [];
      const fkByCol = new Map(
        foreignKeys.map((fk) => [fk.fromColumn.toLowerCase(), fk]),
      );

      // Indexes
      const idxListRes = this.db.exec(`PRAGMA index_list(${quoted})`);
      const indexes: IndexInfo[] = [];
      const uniqueSingleCols = new Set<string>();

      if (idxListRes.length > 0) {
        for (const idxRow of idxListRes[0].values) {
          const idxName = String(idxRow[1]);
          const isUnique = Number(idxRow[2]) === 1;
          const origin = String(idxRow[3] ?? 'c');
          const idxInfoRes = this.db.exec(`PRAGMA index_info(${quoteIdentifier(idxName)})`);
          const idxCols =
            idxInfoRes.length > 0
              ? idxInfoRes[0].values.map((c) => String(c[2] ?? ''))
              : [];

          if (isUnique && idxCols.length === 1 && origin !== 'pk') {
            uniqueSingleCols.add(idxCols[0].toLowerCase());
          }
          indexes.push({
            name: idxName,
            unique: isUnique,
            columns: idxCols,
            origin,
          });
        }
      }

      // Columns
      const colRes = this.db.exec(`PRAGMA table_info(${quoted})`);
      const columns: ColumnInfo[] =
        colRes.length > 0
          ? colRes[0].values.map((r) => {
              const name = String(r[1]);
              const colKey = name.toLowerCase();
              const colMeta = tableMeta?.columns[colKey];
              const fk = fkByCol.get(colKey);

              return {
                cid: Number(r[0]),
                name,
                type: String(r[2] ?? ''),
                originalType: colMeta?.originalType,
                notNull: Number(r[3]) === 1,
                defaultValue: r[4] === null || r[4] === undefined ? null : String(r[4]),
                primaryKey: Number(r[5]),
                autoIncrement: Boolean(colMeta?.autoIncrement),
                unique: Boolean(colMeta?.unique || uniqueSingleCols.has(colKey)),
                unsigned: Boolean(colMeta?.unsigned),
                comment: colMeta?.comment,
                foreignKey: fk
                  ? { toTable: fk.toTable, toColumn: fk.toColumn }
                  : undefined,
              };
            })
          : [];

      // Rows (prefer _rowid_ for reliable inline updates/deletes)
      let rows: TableRow[] = [];
      let hasRowId = true;
      try {
        const dataRes = this.db.exec(`SELECT _rowid_, * FROM ${quoted}`);
        if (dataRes.length > 0) {
          rows = dataRes[0].values.map((r) => ({
            rowid: typeof r[0] === 'number' ? r[0] : Number(r[0]),
            values: r.slice(1) as SqlCellValue[],
          }));
        }
      } catch {
        hasRowId = false;
        const dataRes = this.db.exec(`SELECT * FROM ${quoted}`);
        if (dataRes.length > 0) {
          rows = dataRes[0].values.map((r) => ({
            rowid: null,
            values: r as SqlCellValue[],
          }));
        }
      }

      tables.push({
        name: tableName,
        columns,
        rows,
        rowCount: rows.length,
        indexes,
        foreignKeys,
        comment: tableMeta?.comment,
        engine: tableMeta?.engine,
        hasRowId,
        autoCreated: Boolean(tableMeta?.autoCreated),
        inferredColumns: Boolean(tableMeta?.inferredColumns),
      });
    }

    return tables;
  }
}
