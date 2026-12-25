export interface SplitStatement {
  sql: string;
  startLine: number;
}

export interface ExtractedColumnMeta {
  originalType?: string;
  comment?: string;
  autoIncrement?: boolean;
  unsigned?: boolean;
  unique?: boolean;
}

export interface ExtractedTableMeta {
  comment?: string;
  engine?: string;
  autoCreated?: boolean;
  inferredColumns?: boolean;
  columns: Record<string, ExtractedColumnMeta>;
}

export interface NormalizedSqlResult {
  statements: Array<{
    sql: string;
    originalSql: string;
    startLine: number;
  }>;
  metadataByTable: Record<string, ExtractedTableMeta>;
  warnings: string[];
}

/**
 * Strip surrounding quotes/backticks from a SQL identifier.
 */
export function unquoteIdentifier(raw: string): string {
  const trimmed = raw.trim();
  if (
    (trimmed.startsWith('`') && trimmed.endsWith('`')) ||
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith('[') && trimmed.endsWith(']'))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

/**
 * Split a multi-statement SQL script into individual statements while respecting
 * string literals, quoted identifiers, and SQL comments (--, #, /* ... * /).
 */
export function splitSqlStatements(sql: string): SplitStatement[] {
  const statements: SplitStatement[] = [];
  let current = '';
  let currentStartLine = 1;
  let line = 1;
  let hasNonWhitespace = false;

  let i = 0;
  const len = sql.length;

  while (i < len) {
    const ch = sql[i];
    const next = i + 1 < len ? sql[i + 1] : '';

    // Single-line comment: -- ...
    if (ch === '-' && next === '-') {
      while (i < len && sql[i] !== '\n') {
        i++;
      }
      continue;
    }

    // MySQL single-line comment: # ...
    if (ch === '#') {
      while (i < len && sql[i] !== '\n') {
        i++;
      }
      continue;
    }

    // Block comment: /* ... */
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < len) {
        if (sql[i] === '\n') line++;
        if (sql[i] === '*' && sql[i + 1] === '/') {
          i += 2;
          break;
        }
        i++;
      }
      continue;
    }

    // Single-quoted string literal
    if (ch === "'") {
      if (!hasNonWhitespace) {
        currentStartLine = line;
        hasNonWhitespace = true;
      }
      current += ch;
      i++;
      while (i < len) {
        const sc = sql[i];
        if (sc === '\n') line++;
        current += sc;
        if (sc === '\\' && i + 1 < len) {
          i++;
          if (sql[i] === '\n') line++;
          current += sql[i];
          i++;
          continue;
        }
        if (sc === "'") {
          if (sql[i + 1] === "'") {
            current += "'";
            i += 2;
            continue;
          }
          i++;
          break;
        }
        i++;
      }
      continue;
    }

    // Double-quoted or backtick identifier
    if (ch === '"' || ch === '`') {
      const quote = ch;
      if (!hasNonWhitespace) {
        currentStartLine = line;
        hasNonWhitespace = true;
      }
      current += ch;
      i++;
      while (i < len) {
        const ic = sql[i];
        if (ic === '\n') line++;
        current += ic;
        if (ic === quote) {
          if (sql[i + 1] === quote) {
            current += quote;
            i += 2;
            continue;
          }
          i++;
          break;
        }
        i++;
      }
      continue;
    }

    if (ch === '\n') {
      line++;
    }

    // Statement terminator
    if (ch === ';') {
      const trimmed = current.trim();
      if (trimmed) {
        statements.push({ sql: trimmed, startLine: currentStartLine });
      }
      current = '';
      hasNonWhitespace = false;
      i++;
      continue;
    }

    if (!hasNonWhitespace && !/\s/.test(ch)) {
      currentStartLine = line;
      hasNonWhitespace = true;
    }

    current += ch;
    i++;
  }

  const trailing = current.trim();
  if (trailing) {
    statements.push({ sql: trailing, startLine: currentStartLine });
  }

  return statements;
}

/**
 * Split a comma-separated list inside CREATE TABLE (...) respecting parentheses and quotes.
 */
function splitTopLevelCommas(body: string): string[] {
  const parts: string[] = [];
  let current = '';
  let depth = 0;
  let i = 0;

  while (i < body.length) {
    const ch = body[i];

    if (ch === "'" || ch === '"' || ch === '`') {
      const quote = ch;
      current += ch;
      i++;
      while (i < body.length) {
        const qch = body[i];
        current += qch;
        if (quote === "'" && qch === '\\' && i + 1 < body.length) {
          i++;
          current += body[i];
          i++;
          continue;
        }
        if (qch === quote) {
          if (body[i + 1] === quote) {
            current += quote;
            i += 2;
            continue;
          }
          i++;
          break;
        }
        i++;
      }
      continue;
    }

    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);

    if (ch === ',' && depth === 0) {
      const trimmed = current.trim();
      if (trimmed) parts.push(trimmed);
      current = '';
      i++;
      continue;
    }

    current += ch;
    i++;
  }

  const last = current.trim();
  if (last) parts.push(last);
  return parts;
}

/**
 * Find the matching closing parenthesis index for an opening '(' at openIdx.
 */
function findMatchingParen(text: string, openIdx: number): number {
  let depth = 0;
  let i = openIdx;

  while (i < text.length) {
    const ch = text[i];
    if (ch === "'" || ch === '"' || ch === '`') {
      const quote = ch;
      i++;
      while (i < text.length) {
        if (quote === "'" && text[i] === '\\' && i + 1 < text.length) {
          i += 2;
          continue;
        }
        if (text[i] === quote) {
          if (text[i + 1] === quote) {
            i += 2;
            continue;
          }
          i++;
          break;
        }
        i++;
      }
      continue;
    }
    if (ch === '(') depth++;
    else if (ch === ')') {
      depth--;
      if (depth === 0) return i;
    }
    i++;
  }
  return -1;
}

/**
 * Unescape a SQL single-quoted string literal (handles '' and \').
 */
function unescapeSqlString(raw: string): string {
  return raw
    .replace(/\\'/g, "'")
    .replace(/''/g, "'")
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .replace(/\\t/g, '\t')
    .replace(/\\\\/g, '\\');
}

/**
 * Transform outside single-quoted string literals and also convert MySQL \' escapes inside strings to ''.
 */
function normalizeQuotesAndExpressions(sql: string): string {
  let out = '';
  let i = 0;

  while (i < sql.length) {
    const ch = sql[i];

    // Inside single-quoted string: convert \' -> '' and \\ -> \
    if (ch === "'") {
      out += "'";
      i++;
      while (i < sql.length) {
        if (sql[i] === '\\' && i + 1 < sql.length) {
          const esc = sql[i + 1];
          if (esc === "'") {
            out += "''";
            i += 2;
            continue;
          }
          if (esc === '\\') {
            out += '\\';
            i += 2;
            continue;
          }
          if (esc === 'n') {
            out += '\n';
            i += 2;
            continue;
          }
          if (esc === 'r') {
            out += '\r';
            i += 2;
            continue;
          }
          if (esc === 't') {
            out += '\t';
            i += 2;
            continue;
          }
        }
        out += sql[i];
        if (sql[i] === "'") {
          if (sql[i + 1] === "'") {
            out += "'";
            i += 2;
            continue;
          }
          i++;
          break;
        }
        i++;
      }
      continue;
    }

    // Inside quoted identifiers: preserve verbatim
    if (ch === '"' || ch === '`') {
      const quote = ch;
      out += ch;
      i++;
      while (i < sql.length) {
        out += sql[i];
        if (sql[i] === quote) {
          if (sql[i + 1] === quote) {
            out += quote;
            i += 2;
            continue;
          }
          i++;
          break;
        }
        i++;
      }
      continue;
    }

    // Collect non-quoted segment up to next quote
    const start = i;
    while (i < sql.length && sql[i] !== "'" && sql[i] !== '"' && sql[i] !== '`') {
      i++;
    }
    let segment = sql.slice(start, i);
    // PostgreSQL type casts like ::date, ::timestamp, ::jsonb, ::varchar(50), ::int[]
    segment = segment.replace(/::[a-zA-Z_][a-zA-Z0-9_\s]*(?:\(\d+(?:\s*,\s*\d+)?\))?(?:\[\])?/g, '');
    // MySQL / MariaDB / PG timestamp functions with () or precision -> SQLite bare keywords
    segment = segment.replace(
      /\b(?:NOW|CURRENT_TIMESTAMP|LOCALTIMESTAMP|LOCALTIME|UTC_TIMESTAMP|SYSDATE)\s*\(\s*\d*\s*\)/gi,
      'CURRENT_TIMESTAMP',
    );
    segment = segment.replace(/\bCURRENT_DATE\s*\(\s*\)/gi, 'CURRENT_DATE');
    segment = segment.replace(/\bCURRENT_TIME\s*\(\s*\d*\s*\)/gi, 'CURRENT_TIME');
    // MySQL INSERT IGNORE -> INSERT OR IGNORE
    segment = segment.replace(/\bINSERT\s+IGNORE\s+INTO\b/gi, 'INSERT OR IGNORE INTO');
    out += segment;
  }

  return out;
}

const SKIP_STATEMENT_PATTERNS = [
  /^\s*USE\s+/i,
  /^\s*SET\s+/i,
  /^\s*LOCK\s+TABLES\b/i,
  /^\s*UNLOCK\s+TABLES\b/i,
  /^\s*CREATE\s+DATABASE\b/i,
  /^\s*DROP\s+DATABASE\b/i,
  /^\s*ALTER\s+DATABASE\b/i,
  /^\s*CREATE\s+SCHEMA\b/i,
  /^\s*DROP\s+SCHEMA\b/i,
];

function isTableConstraint(part: string): boolean {
  return /^(?:CONSTRAINT\s+\S+\s+)?(?:PRIMARY\s+KEY|FOREIGN\s+KEY|UNIQUE|CHECK|KEY|INDEX|FULLTEXT|SPATIAL)\b/i.test(
    part.trim(),
  );
}

function normalizeCreateTable(
  stmt: string,
  metadataByTable: Record<string, ExtractedTableMeta>,
  warnings: string[],
): string[] {
  const headerMatch = stmt.match(
    /^CREATE\s+(?:TEMP(?:ORARY)?\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:(?:`[^`]+`|"[^"]+"|[a-zA-Z_]\w*)\s*\.\s*)?(`[^`]+`|"[^"]+"|\[[^\]]+\]|[a-zA-Z_]\w*)\s*\(/i,
  );
  if (!headerMatch) {
    return [normalizeQuotesAndExpressions(stmt)];
  }

  const rawTableName = headerMatch[1];
  const tableName = unquoteIdentifier(rawTableName);
  const tableKey = tableName.toLowerCase();
  const openParenIdx = stmt.indexOf('(', headerMatch[0].length - 1);
  const closeParenIdx = findMatchingParen(stmt, openParenIdx);

  if (closeParenIdx === -1) {
    return [normalizeQuotesAndExpressions(stmt)];
  }

  const body = stmt.slice(openParenIdx + 1, closeParenIdx);
  const trailing = stmt.slice(closeParenIdx + 1).trim();

  const tableMeta: ExtractedTableMeta = metadataByTable[tableKey] ?? { columns: {} };

  // Extract MySQL table options from trailing clause
  if (trailing) {
    const engineMatch = trailing.match(/\bENGINE\s*=\s*([a-zA-Z0-9_]+)/i);
    if (engineMatch) tableMeta.engine = engineMatch[1];

    const tableCommentMatch = trailing.match(/\bCOMMENT\s*=?\s*'((?:\\'|''|[^'])*)'/i);
    if (tableCommentMatch) {
      tableMeta.comment = unescapeSqlString(tableCommentMatch[1]);
    }
  }

  const parts = splitTopLevelCommas(body);
  const normalizedParts: string[] = [];
  const extraIndexStatements: string[] = [];

  // Pre-check if there is a single-column table-level PRIMARY KEY (col) so AUTO_INCREMENT can promote cleanly
  let singleTablePkCol: string | null = null;
  for (const part of parts) {
    const pkMatch = part
      .trim()
      .match(/^(?:CONSTRAINT\s+\S+\s+)?PRIMARY\s+KEY\s*\(\s*(`[^`]+`|"[^"]+"|[a-zA-Z_]\w*)\s*\)$/i);
    if (pkMatch) {
      singleTablePkCol = unquoteIdentifier(pkMatch[1]).toLowerCase();
    }
  }

  let promotedAutoIncPkCol: string | null = null;

  for (const rawPart of parts) {
    const part = rawPart.trim();
    if (!part) continue;

    // Handle MySQL inline KEY / INDEX / FULLTEXT KEY / SPATIAL KEY
    const inlineIdxMatch = part.match(
      /^(?:FULLTEXT\s+|SPATIAL\s+)?(?:KEY|INDEX)\s+(?:(`[^`]+`|"[^"]+"|[a-zA-Z_]\w*)\s*)?(?:USING\s+(?:BTREE|HASH)\s*)?\((.+)\)(?:\s+USING\s+(?:BTREE|HASH))?(?:\s+COMMENT\s+'(?:\\'|''|[^'])*')?$/i,
    );
    if (inlineIdxMatch && !/^PRIMARY\b|^FOREIGN\b|^UNIQUE\b/i.test(part)) {
      const idxName = inlineIdxMatch[1]
        ? unquoteIdentifier(inlineIdxMatch[1])
        : `idx_${tableName}_${extraIndexStatements.length + 1}`;
      // Strip MySQL prefix lengths like col(100)
      const colsExpr = inlineIdxMatch[2].replace(
        /(`[^`]+`|"[^"]+"|[a-zA-Z_]\w*)\s*\(\s*\d+\s*\)/g,
        '$1',
      );
      extraIndexStatements.push(
        `CREATE INDEX IF NOT EXISTS "${idxName}" ON "${tableName}" (${colsExpr})`,
      );
      continue;
    }

    // Handle MySQL UNIQUE KEY / UNIQUE INDEX
    const uniqueKeyMatch = part.match(
      /^(?:CONSTRAINT\s+\S+\s+)?UNIQUE\s+(?:KEY|INDEX)\s+(?:(`[^`]+`|"[^"]+"|[a-zA-Z_]\w*)\s*)?(?:USING\s+(?:BTREE|HASH)\s*)?\((.+)\)(?:\s+USING\s+(?:BTREE|HASH))?(?:\s+COMMENT\s+'(?:\\'|''|[^'])*')?$/i,
    );
    if (uniqueKeyMatch) {
      const colsExpr = uniqueKeyMatch[2].replace(
        /(`[^`]+`|"[^"]+"|[a-zA-Z_]\w*)\s*\(\s*\d+\s*\)/g,
        '$1',
      );
      normalizedParts.push(`UNIQUE (${colsExpr})`);
      continue;
    }

    // Table-level constraints (PRIMARY KEY, FOREIGN KEY, CHECK, UNIQUE)
    if (isTableConstraint(part)) {
      let cleanedConstraint = normalizeQuotesAndExpressions(part);
      // Strip schema prefix in REFERENCES schema.table
      cleanedConstraint = cleanedConstraint.replace(
        /\bREFERENCES\s+(?:`[^`]+`|"[^"]+"|[a-zA-Z_]\w*)\s*\.\s*(`[^`]+`|"[^"]+"|[a-zA-Z_]\w*)/gi,
        'REFERENCES $1',
      );
      // Strip USING BTREE / HASH
      cleanedConstraint = cleanedConstraint.replace(/\bUSING\s+(?:BTREE|HASH)\b/gi, '');
      normalizedParts.push(cleanedConstraint.trim());
      continue;
    }

    // Column definition
    const colMatch = part.match(/^(`[^`]+`|"[^"]+"|\[[^\]]+\]|[a-zA-Z_]\w*)\s+([\s\S]+)$/);
    if (!colMatch) {
      normalizedParts.push(normalizeQuotesAndExpressions(part));
      continue;
    }

    const rawColName = colMatch[1];
    const colName = unquoteIdentifier(rawColName);
    const colKey = colName.toLowerCase();
    let rest = colMatch[2];

    const colMeta: ExtractedColumnMeta = tableMeta.columns[colKey] ?? {};

    // Extract original column type (including ENUM(...), VARCHAR(255), DECIMAL(10,2), UNSIGNED, etc.)
    const typeMatch = rest.match(
      /^([a-zA-Z_][a-zA-Z0-9_]*(?:\s+(?:PRECISION|VARYING|WITHOUT\s+TIME\s+ZONE|WITH\s+TIME\s+ZONE))?(?:\s*\([^)]*\))?(?:\s*\[\])?(?:\s+UNSIGNED)?)/i,
    );
    if (typeMatch) {
      colMeta.originalType = typeMatch[1].replace(/\s+/g, ' ').trim();
    }

    // Extract MySQL column COMMENT '...'
    const commentMatch = rest.match(/\bCOMMENT\s+'((?:\\'|''|[^'])*)'/i);
    if (commentMatch) {
      colMeta.comment = unescapeSqlString(commentMatch[1]);
      rest = rest.replace(/\bCOMMENT\s+'(?:\\'|''|[^'])*'/gi, '');
    }

    if (/\bUNSIGNED\b/i.test(rest)) {
      colMeta.unsigned = true;
      rest = rest.replace(/\bUNSIGNED\b/gi, '');
    }

    if (/\bUNIQUE\b/i.test(rest)) {
      colMeta.unique = true;
    }

    const hasAutoInc =
      /\bAUTO_INCREMENT\b/i.test(rest) ||
      /\bAUTOINCREMENT\b/i.test(rest) ||
      /\b(?:BIG|SMALL)?SERIAL\b/i.test(rest) ||
      /\bGENERATED\s+(?:ALWAYS|BY\s+DEFAULT)\s+AS\s+IDENTITY\b/i.test(rest);

    if (hasAutoInc) {
      colMeta.autoIncrement = true;
    }

    tableMeta.columns[colKey] = colMeta;

    // Normalize column definition for SQLite
    rest = rest.replace(/\bZEROFILL\b/gi, '');
    rest = rest.replace(/\bCHARACTER\s+SET\s+[a-zA-Z0-9_]+/gi, '');
    rest = rest.replace(/\bCOLLATE\s+[a-zA-Z0-9_]+/gi, '');
    rest = rest.replace(/\bON\s+UPDATE\s+CURRENT_TIMESTAMP(?:\s*\(\s*\d*\s*\))?/gi, '');
    rest = rest.replace(/\bGENERATED\s+(?:ALWAYS|BY\s+DEFAULT)\s+AS\s+IDENTITY(?:\s*\([^)]*\))?/gi, '');

    // ENUM(...) / SET(...) -> TEXT
    rest = rest.replace(/\b(?:ENUM|SET)\s*\([^)]*\)/gi, 'TEXT');

    // PostgreSQL SERIAL / BIGSERIAL / SMALLSERIAL
    if (/^\s*(?:BIG|SMALL)?SERIAL\b/i.test(rest)) {
      rest = rest.replace(/^\s*(?:BIG|SMALL)?SERIAL\b/i, 'INTEGER');
      if (/\bPRIMARY\s+KEY\b/i.test(rest)) {
        rest = rest.replace(/\bPRIMARY\s+KEY\b/i, 'PRIMARY KEY AUTOINCREMENT');
      } else if (singleTablePkCol === colKey) {
        rest = `${rest.trim()} PRIMARY KEY AUTOINCREMENT`;
        promotedAutoIncPkCol = colKey;
      }
    }

    // MySQL AUTO_INCREMENT
    if (/\bAUTO_INCREMENT\b/i.test(rest)) {
      rest = rest.replace(/\bAUTO_INCREMENT\b/gi, '');
      // SQLite requires INTEGER PRIMARY KEY AUTOINCREMENT
      rest = rest.replace(/^\s*(?:BIG|TINY|SMALL|MEDIUM)?INT(?:EGER)?(?:\s*\(\s*\d+\s*\))?/i, 'INTEGER');
      if (/\bPRIMARY\s+KEY\b/i.test(rest)) {
        rest = rest.replace(/\bPRIMARY\s+KEY\b/i, 'PRIMARY KEY AUTOINCREMENT');
      } else if (singleTablePkCol === colKey) {
        rest = `${rest.trim()} PRIMARY KEY AUTOINCREMENT`;
        promotedAutoIncPkCol = colKey;
      }
    }

    rest = normalizeQuotesAndExpressions(rest).replace(/\s+/g, ' ').trim();
    normalizedParts.push(`${rawColName} ${rest}`);
  }

  // If we promoted a single-column table-level PRIMARY KEY to column-level AUTOINCREMENT, remove the duplicate table-level PK
  const finalParts = promotedAutoIncPkCol
    ? normalizedParts.filter((p) => {
        const pkMatch = p
          .trim()
          .match(/^(?:CONSTRAINT\s+\S+\s+)?PRIMARY\s+KEY\s*\(\s*(`[^`]+`|"[^"]+"|[a-zA-Z_]\w*)\s*\)$/i);
        return !(pkMatch && unquoteIdentifier(pkMatch[1]).toLowerCase() === promotedAutoIncPkCol);
      })
    : normalizedParts;

  metadataByTable[tableKey] = tableMeta;

  const isTemp = /^CREATE\s+TEMP(?:ORARY)?\s+TABLE/i.test(stmt);
  const hasIfNotExists = /^CREATE\s+(?:TEMP(?:ORARY)?\s+)?TABLE\s+IF\s+NOT\s+EXISTS/i.test(stmt);
  const createPrefix = `CREATE ${isTemp ? 'TEMP ' : ''}TABLE ${hasIfNotExists ? 'IF NOT EXISTS ' : ''}${rawTableName}`;

  if (trailing && /\b(?:ENGINE|CHARSET|COLLATE|COMMENT|AUTO_INCREMENT|ROW_FORMAT)\b/i.test(trailing)) {
    const note = `Normalized table options on "${tableName}" for SQLite compatibility.`;
    if (!warnings.includes(note)) warnings.push(note);
  }

  return [`${createPrefix} (\n  ${finalParts.join(',\n  ')}\n)`, ...extraIndexStatements];
}

function parseInsertForAutoCreate(stmt: string): {
  tableName: string;
  columns: string[];
  inferredColumns: boolean;
} | null {
  const headerMatch = stmt.match(
    /^(?:INSERT(?:\s+OR\s+(?:ABORT|FAIL|IGNORE|REPLACE|ROLLBACK))?|REPLACE)\s+INTO\s+(?:(?:`[^`]+`|"[^"]+"|[a-zA-Z_]\w*)\s*\.\s*)?(`[^`]+`|"[^"]+"|\[[^\]]+\]|[a-zA-Z_]\w*)\s*/i,
  );
  if (!headerMatch) return null;

  const tableName = unquoteIdentifier(headerMatch[1]);
  const rest = stmt.slice(headerMatch[0].length).trim();

  // Case 1: Explicit column list: INSERT INTO table (col1, col2, ...) VALUES ...
  if (rest.startsWith('(')) {
    const closeIdx = findMatchingParen(rest, 0);
    if (closeIdx === -1) return null;
    const cols = splitTopLevelCommas(rest.slice(1, closeIdx))
      .map((c) => unquoteIdentifier(c))
      .filter(Boolean);
    if (cols.length === 0) return null;
    return { tableName, columns: cols, inferredColumns: false };
  }

  // Case 2: No column list: INSERT INTO table VALUES (v1, v2, ...)
  if (/^VALUES\s*\(/i.test(rest)) {
    const openIdx = rest.indexOf('(');
    const closeIdx = findMatchingParen(rest, openIdx);
    if (closeIdx === -1) return null;
    const values = splitTopLevelCommas(rest.slice(openIdx + 1, closeIdx));
    if (values.length === 0) return null;
    const cols = values.map((_, idx) => `col_${idx + 1}`);
    return { tableName, columns: cols, inferredColumns: true };
  }

  return null;
}

/**
 * Normalize a raw SQL script (MySQL / PostgreSQL / SQLite) into SQLite-executable statements
 * while extracting original DDL metadata (comments, original types, engine, auto-increment).
 */
export function normalizeSqlForSqlite(rawSql: string): NormalizedSqlResult {
  const split = splitSqlStatements(rawSql);
  const statements: NormalizedSqlResult['statements'] = [];
  const metadataByTable: Record<string, ExtractedTableMeta> = {};
  const warnings: string[] = [];
  const definedTables = new Set<string>();

  for (const item of split) {
    const trimmed = item.sql.trim();
    if (!trimmed) continue;

    // Skip non-SQLite admin/session statements
    if (SKIP_STATEMENT_PATTERNS.some((re) => re.test(trimmed))) {
      const firstWord = trimmed.split(/\s+/)[0].toUpperCase();
      const msg = `Skipped unsupported session/admin statement (${firstWord} ...).`;
      if (!warnings.includes(msg)) warnings.push(msg);
      continue;
    }

    // PostgreSQL COMMENT ON COLUMN table.col IS '...'
    const colCommentMatch = trimmed.match(
      /^COMMENT\s+ON\s+COLUMN\s+(?:(?:`[^`]+`|"[^"]+"|[a-zA-Z_]\w*)\s*\.\s*)?(`[^`]+`|"[^"]+"|[a-zA-Z_]\w*)\s*\.\s*(`[^`]+`|"[^"]+"|[a-zA-Z_]\w*)\s+IS\s+'((?:\\'|''|[^'])*)'$/i,
    );
    if (colCommentMatch) {
      const tKey = unquoteIdentifier(colCommentMatch[1]).toLowerCase();
      const cKey = unquoteIdentifier(colCommentMatch[2]).toLowerCase();
      const comment = unescapeSqlString(colCommentMatch[3]);
      if (!metadataByTable[tKey]) metadataByTable[tKey] = { columns: {} };
      metadataByTable[tKey].columns[cKey] = {
        ...metadataByTable[tKey].columns[cKey],
        comment,
      };
      continue;
    }

    // PostgreSQL COMMENT ON TABLE table IS '...'
    const tblCommentMatch = trimmed.match(
      /^COMMENT\s+ON\s+TABLE\s+(?:(?:`[^`]+`|"[^"]+"|[a-zA-Z_]\w*)\s*\.\s*)?(`[^`]+`|"[^"]+"|[a-zA-Z_]\w*)\s+IS\s+'((?:\\'|''|[^'])*)'$/i,
    );
    if (tblCommentMatch) {
      const tKey = unquoteIdentifier(tblCommentMatch[1]).toLowerCase();
      const comment = unescapeSqlString(tblCommentMatch[2]);
      if (!metadataByTable[tKey]) metadataByTable[tKey] = { columns: {} };
      metadataByTable[tKey].comment = comment;
      continue;
    }

    // CREATE TABLE
    if (/^CREATE\s+(?:TEMP(?:ORARY)?\s+)?TABLE\b/i.test(trimmed)) {
      const tblNameMatch = trimmed.match(
        /^CREATE\s+(?:TEMP(?:ORARY)?\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:(?:`[^`]+`|"[^"]+"|[a-zA-Z_]\w*)\s*\.\s*)?(`[^`]+`|"[^"]+"|\[[^\]]+\]|[a-zA-Z_]\w*)/i,
      );
      if (tblNameMatch) {
        definedTables.add(unquoteIdentifier(tblNameMatch[1]).toLowerCase());
      }
      const generated = normalizeCreateTable(trimmed, metadataByTable, warnings);
      for (const genSql of generated) {
        statements.push({
          sql: genSql,
          originalSql: trimmed,
          startLine: item.startLine,
        });
      }
      continue;
    }

    // Track DROP TABLE so subsequent INSERTs can recreate if needed
    const dropMatch = trimmed.match(
      /^DROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?(?:(?:`[^`]+`|"[^"]+"|[a-zA-Z_]\w*)\s*\.\s*)?(`[^`]+`|"[^"]+"|\[[^\]]+\]|[a-zA-Z_]\w*)/i,
    );
    if (dropMatch) {
      definedTables.delete(unquoteIdentifier(dropMatch[1]).toLowerCase());
    }

    // Other statements (INSERT, SELECT, UPDATE, DELETE, CREATE INDEX, ALTER TABLE, WITH, etc.)
    let normalized = normalizeQuotesAndExpressions(trimmed);
    // Strip schema prefix in INSERT/REPLACE INTO schema.table
    normalized = normalized.replace(
      /^((?:INSERT(?:\s+OR\s+(?:ABORT|FAIL|IGNORE|REPLACE|ROLLBACK))?|REPLACE)\s+INTO\s+)(?:`[^`]+`|"[^"]+"|[a-zA-Z_]\w*)\s*\.\s*/i,
      '$1',
    );
    // Strip public. schema prefix in DML/DDL
    normalized = normalized.replace(
      /\b(FROM|INTO|JOIN|TABLE|UPDATE)\s+(?:public|"public"|`public`)\s*\.\s*/gi,
      '$1 ',
    );

    // Auto-create table if INSERT/REPLACE targets a table with no CREATE TABLE statement
    const insertInfo = parseInsertForAutoCreate(normalized);
    if (insertInfo) {
      const tKey = insertInfo.tableName.toLowerCase();
      if (!definedTables.has(tKey)) {
        definedTables.add(tKey);
        const quotedTable = `"${insertInfo.tableName.replace(/"/g, '""')}"`;
        const colDefs = insertInfo.columns
          .map((c) => `"${c.replace(/"/g, '""')}"`)
          .join(', ');
        const autoCreateSql = `CREATE TABLE IF NOT EXISTS ${quotedTable} (${colDefs})`;

        const existingMeta = metadataByTable[tKey] ?? { columns: {} };
        metadataByTable[tKey] = {
          ...existingMeta,
          autoCreated: true,
          inferredColumns: insertInfo.inferredColumns,
        };

        const note = insertInfo.inferredColumns
          ? `Auto-created table "${insertInfo.tableName}" (${insertInfo.columns.length} unnamed columns) from INSERT statement.`
          : `Auto-created table "${insertInfo.tableName}" (${insertInfo.columns.length} columns) from INSERT statement.`;
        if (!warnings.includes(note)) warnings.push(note);

        statements.push({
          sql: autoCreateSql,
          originalSql: autoCreateSql,
          startLine: item.startLine,
        });
      }
    }

    statements.push({
      sql: normalized,
      originalSql: trimmed,
      startLine: item.startLine,
    });
  }

  return { statements, metadataByTable, warnings };
}
