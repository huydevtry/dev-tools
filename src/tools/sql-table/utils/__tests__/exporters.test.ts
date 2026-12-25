import { describe, expect, it } from 'vitest';
import {
  exportSchemaToCsv,
  exportSchemaToJson,
  exportSchemaToMarkdown,
  exportTableToInsertSql,
  exportToCsv,
  exportToJson,
  exportToMarkdown,
  generateDeleteSql,
  generateInsertSql,
  generateUpdateSql,
} from '../exporters';
import type { TableInfo } from '../../types';

describe('sql-table exporters', () => {
  const cols = ['id', 'name', 'note'];
  const rows = [
    [1, 'Alice, "A"', null],
    [2, 'Bob | Pipe', 'Line1\nLine2'],
  ];

  it('exports RFC 4180 CSV', () => {
    const csv = exportToCsv(cols, rows);
    expect(csv).toBe('id,name,note\n1,"Alice, ""A""",\n2,Bob | Pipe,"Line1\nLine2"');
  });

  it('exports formatted JSON array', () => {
    const parsed = JSON.parse(exportToJson(cols, rows));
    expect(parsed).toEqual([
      { id: 1, name: 'Alice, "A"', note: null },
      { id: 2, name: 'Bob | Pipe', note: 'Line1\nLine2' },
    ]);
  });

  it('exports GFM Markdown table with escaped pipes and line breaks', () => {
    const md = exportToMarkdown(cols, rows);
    expect(md).toContain('| id | name | note |');
    expect(md).toContain('| 1 | Alice, "A" | *NULL* |');
    expect(md).toContain('| 2 | Bob \\| Pipe | Line1<br/>Line2 |');
  });

  it('exports INSERT SQL script and single DML statements', () => {
    const inserts = exportTableToInsertSql('users', cols, rows);
    expect(inserts).toContain(
      `INSERT INTO "users" ("id", "name", "note") VALUES (1, 'Alice, "A"', NULL);`,
    );

    expect(generateInsertSql('users', ['name', 'note'], ["O'Reilly", null])).toBe(
      `INSERT INTO "users" ("name", "note") VALUES ('O''Reilly', NULL);`,
    );

    expect(
      generateUpdateSql('users', 'name', 'Updated', [{ column: 'id', value: 1 }]),
    ).toBe(`UPDATE "users" SET "name" = 'Updated' WHERE "id" = 1;`);

    expect(
      generateDeleteSql('users', [
        { column: 'id', value: 2 },
        { column: 'note', value: null },
      ]),
    ).toBe(`DELETE FROM "users" WHERE "id" = 2 AND "note" IS NULL;`);
  });

  it('exports schema to Markdown, CSV, and JSON', () => {
    const table: TableInfo = {
      name: 'users',
      rowCount: 2,
      rows: [],
      indexes: [],
      foreignKeys: [],
      hasRowId: true,
      comment: 'Accounts',
      engine: 'InnoDB',
      columns: [
        {
          cid: 0,
          name: 'id',
          type: 'INTEGER',
          originalType: 'BIGINT UNSIGNED',
          notNull: true,
          defaultValue: null,
          primaryKey: 1,
          autoIncrement: true,
          unique: false,
          unsigned: true,
          comment: 'Primary key',
        },
      ],
    };

    expect(exportSchemaToMarkdown(table)).toContain('BIGINT UNSIGNED');
    expect(exportSchemaToMarkdown(table)).toContain('PK, AI');
    expect(exportSchemaToCsv(table)).toContain('id,BIGINT UNSIGNED,NO,YES,YES,NO,,,Primary key');
    const json = JSON.parse(exportSchemaToJson(table));
    expect(json.table).toBe('users');
    expect(json.engine).toBe('InnoDB');
  });
});
