import { describe, expect, it } from 'vitest';
import {
  normalizeSqlForSqlite,
  splitSqlStatements,
  unquoteIdentifier,
} from '../sqlDialect';

describe('sqlDialect', () => {
  it('unquotes backtick, double-quote, and bracket identifiers', () => {
    expect(unquoteIdentifier('`users`')).toBe('users');
    expect(unquoteIdentifier('"orders"')).toBe('orders');
    expect(unquoteIdentifier('[products]')).toBe('products');
    expect(unquoteIdentifier('items')).toBe('items');
  });

  it('splits multi-statement SQL while preserving semicolons inside strings and skipping comments', () => {
    const sql = `
      -- Leading comment; with semicolon
      CREATE TABLE notes (id INT, body TEXT);
      # MySQL hash comment;
      /* Block comment;
         spanning lines */
      INSERT INTO notes VALUES (1, 'hello; world'), (2, 'it''s; fine'), (3, 'escaped \\' quote; ok');
      SELECT * FROM notes;
    `;
    const parts = splitSqlStatements(sql);
    expect(parts).toHaveLength(3);
    expect(parts[0].sql).toContain('CREATE TABLE notes');
    expect(parts[1].sql).toContain("'hello; world'");
    expect(parts[2].sql).toBe('SELECT * FROM notes');
  });

  it('normalizes MySQL CREATE TABLE with AUTO_INCREMENT, UNSIGNED, ENUM, COMMENT, ENGINE, and inline KEY', () => {
    const mysqlDdl = `
      USE shop;
      SET NAMES utf8mb4;
      CREATE TABLE \`users\` (
        \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'User PK',
        \`role\` ENUM('admin', 'member') NOT NULL DEFAULT 'member',
        \`email\` VARCHAR(191) NOT NULL,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uq_email\` (\`email\`),
        KEY \`idx_role\` (\`role\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='All users';
    `;

    const res = normalizeSqlForSqlite(mysqlDdl);
    // USE and SET should be skipped
    expect(res.statements).toHaveLength(2); // CREATE TABLE + CREATE INDEX
    expect(res.statements[0].sql).toContain('INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT');
    expect(res.statements[0].sql).toContain('TEXT NOT NULL DEFAULT');
    expect(res.statements[0].sql).toContain('UNIQUE (`email`)');
    expect(res.statements[0].sql).not.toContain('ENGINE=');
    expect(res.statements[0].sql).not.toContain('UNSIGNED');
    expect(res.statements[1].sql).toBe('CREATE INDEX IF NOT EXISTS "idx_role" ON "users" (`role`)');

    const meta = res.metadataByTable['users'];
    expect(meta.engine).toBe('InnoDB');
    expect(meta.comment).toBe('All users');
    expect(meta.columns['id'].originalType).toBe('BIGINT UNSIGNED');
    expect(meta.columns['id'].comment).toBe('User PK');
    expect(meta.columns['id'].autoIncrement).toBe(true);
    expect(meta.columns['id'].unsigned).toBe(true);
    expect(meta.columns['role'].originalType).toBe("ENUM('admin', 'member')");
  });

  it('normalizes PostgreSQL SERIAL, type casts, and COMMENT ON statements', () => {
    const pgSql = `
      CREATE TABLE public.employees (
        id SERIAL PRIMARY KEY,
        hired_on DATE NOT NULL
      );
      COMMENT ON TABLE public.employees IS 'Staff list';
      COMMENT ON COLUMN public.employees.hired_on IS 'Hire date';
      INSERT INTO public.employees (hired_on) VALUES ('2025-01-15'::date);
    `;

    const res = normalizeSqlForSqlite(pgSql);
    expect(res.statements).toHaveLength(2);
    expect(res.statements[0].sql).toContain('INTEGER PRIMARY KEY AUTOINCREMENT');
    expect(res.statements[1].sql).toContain("VALUES ('2025-01-15')");
    expect(res.statements[1].sql).not.toContain('::date');
    expect(res.statements[1].sql).not.toContain('public.');

    const meta = res.metadataByTable['employees'];
    expect(meta.comment).toBe('Staff list');
    expect(meta.columns['id'].autoIncrement).toBe(true);
    expect(meta.columns['hired_on'].comment).toBe('Hire date');
  });

  it('auto-creates table when INSERT INTO has no CREATE TABLE (without column names)', () => {
    const sql = `
      INSERT INTO api_response_keys VALUES (1, 'status', 'ok'), (2, 'code', '200');
      INSERT INTO api_response_keys VALUES (3, 'message', NULL);
    `;
    const res = normalizeSqlForSqlite(sql);
    expect(res.statements).toHaveLength(3); // 1 auto-CREATE + 2 INSERTs
    expect(res.statements[0].sql).toBe(
      'CREATE TABLE IF NOT EXISTS "api_response_keys" ("col_1", "col_2", "col_3")',
    );
    expect(res.metadataByTable['api_response_keys'].autoCreated).toBe(true);
    expect(res.metadataByTable['api_response_keys'].inferredColumns).toBe(true);
  });

  it('auto-creates table with explicit columns when INSERT INTO specifies column list', () => {
    const sql = `
      INSERT INTO mydb.api_response_keys (id, key_name, sample_val) VALUES (1, 'status', 'ok');
    `;
    const res = normalizeSqlForSqlite(sql);
    expect(res.statements).toHaveLength(2);
    expect(res.statements[0].sql).toBe(
      'CREATE TABLE IF NOT EXISTS "api_response_keys" ("id", "key_name", "sample_val")',
    );
    expect(res.statements[1].sql).toContain('INSERT INTO api_response_keys');
    expect(res.metadataByTable['api_response_keys'].autoCreated).toBe(true);
    expect(res.metadataByTable['api_response_keys'].inferredColumns).toBe(false);
  });
});
