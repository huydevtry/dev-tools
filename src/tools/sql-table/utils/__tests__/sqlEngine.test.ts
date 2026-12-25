import { afterEach, describe, expect, it } from 'vitest';
import { SQL_SAMPLES } from '../samples';
import { SqlSession } from '../sqlEngine';

describe('SqlSession (sql.js WASM)', () => {
  let session: SqlSession | null = null;

  afterEach(() => {
    session?.dispose();
    session = null;
  });

  it('executes all built-in sample scripts (MySQL, PostgreSQL, SQLite) without errors', async () => {
    for (const sample of SQL_SAMPLES) {
      session = new SqlSession();
      const res = await session.executeScript(sample.sql);
      expect(res.error, `Sample ${sample.id} failed: ${res.error?.message}`).toBeNull();
      expect(res.tables.length).toBeGreaterThan(0);
      session.dispose();
    }
  });

  it('preserves MySQL schema metadata, foreign keys, indexes, and SELECT results', async () => {
    session = new SqlSession();
    const res = await session.executeScript(SQL_SAMPLES[0].sql);

    expect(res.error).toBeNull();
    expect(res.tables.map((t) => t.name)).toEqual(['users', 'products', 'orders']);
    expect(res.queryResults).toHaveLength(1);
    expect(res.queryResults[0].columns).toEqual([
      'order_id',
      'customer',
      'product',
      'quantity',
      'total_usd',
      'status',
    ]);
    expect(res.queryResults[0].rows).toHaveLength(4);

    const users = res.tables[0];
    expect(users.engine).toBe('InnoDB');
    expect(users.comment).toBe('Registered customers');
    expect(users.columns[0].autoIncrement).toBe(true);
    expect(users.columns[0].originalType).toBe('BIGINT UNSIGNED');

    const orders = res.tables[2];
    expect(orders.foreignKeys.length).toBe(2);
    expect(orders.indexes.some((i) => i.name === 'idx_orders_user')).toBe(true);
  });

  it('runs Quick Query against existing tables without re-running DDL', async () => {
    session = new SqlSession();
    await session.executeScript(SQL_SAMPLES[2].sql);

    const quick = await session.runQuickQuery(
      "SELECT title, priority FROM tasks WHERE done = 0 ORDER BY id ASC;",
    );
    expect(quick.error).toBeNull();
    expect(quick.results).toHaveLength(1);
    expect(quick.results[0].rows).toHaveLength(2);
  });

  it('supports inline insertRow, updateCell, and deleteRow with generated SQL', async () => {
    session = new SqlSession();
    const init = await session.executeScript(`
      CREATE TABLE items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        price REAL
      );
      INSERT INTO items (name, price) VALUES ('Pen', 1.5);
    `);
    expect(init.error).toBeNull();
    let table = init.tables[0];
    expect(table.rowCount).toBe(1);

    // Insert
    const inserted = session.insertRow(table, {
      id: undefined,
      name: 'Notebook',
      price: 4.25,
    });
    expect(inserted.generatedSql).toBe(
      `INSERT INTO "items" ("name", "price") VALUES ('Notebook', 4.25);`,
    );
    table = inserted.tables[0];
    expect(table.rowCount).toBe(2);

    // Update
    const updated = session.updateCell(table, table.rows[1], 2, 5.0);
    expect(updated.generatedSql).toBe(`UPDATE "items" SET "price" = 5 WHERE "id" = 2;`);
    table = updated.tables[0];
    expect(table.rows[1].values[2]).toBe(5);

    // Delete
    const deleted = session.deleteRow(table, table.rows[0]);
    expect(deleted.generatedSql).toBe(`DELETE FROM "items" WHERE "id" = 1;`);
    table = deleted.tables[0];
    expect(table.rowCount).toBe(1);
    expect(table.rows[0].values[1]).toBe('Notebook');
  });

  it('reports line number and error message on invalid SQL without crashing', async () => {
    session = new SqlSession();
    const res = await session.executeScript(`
      CREATE TABLE good (id INT);
      SELEC * FORM good;
    `);
    expect(res.error).not.toBeNull();
    expect(res.error?.line).toBe(3);
    // Table created before error is still inspected
    expect(res.tables.map((t) => t.name)).toEqual(['good']);
  });

  it('auto-creates table and displays data when SQL only contains INSERT statements without CREATE TABLE', async () => {
    session = new SqlSession();
    const res = await session.executeScript(`
      INSERT INTO api_response_keys VALUES (1, 'user_id', 'integer'), (2, 'email', 'string');
      INSERT INTO api_response_keys VALUES (3, 'created_at', NULL);
    `);

    expect(res.error).toBeNull();
    expect(res.tables).toHaveLength(1);
    const table = res.tables[0];
    expect(table.name).toBe('api_response_keys');
    expect(table.autoCreated).toBe(true);
    expect(table.inferredColumns).toBe(true);
    expect(table.columns).toHaveLength(3);
    expect(table.rowCount).toBe(3);
    expect(table.rows[0].values).toEqual([1, 'user_id', 'integer']);
    expect(table.rows[2].values).toEqual([3, 'created_at', null]);
  });

  it('normalizes MySQL/MariaDB DEFAULT current_timestamp() without syntax error', async () => {
    session = new SqlSession();
    const res = await session.executeScript(`
      CREATE TABLE \`family_group_contracts\`(
        \`id\` int(11) unsigned NOT NULL AUTO_INCREMENT COMMENT 'Khoá chính',
        \`group_id\` int(11) unsigned NOT NULL COMMENT 'Mã nhóm',
        \`contract_no\` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'Hợp đồng chia sẻ vào nhóm',
        \`customer_id\` int(11) unsigned NOT NULL COMMENT 'Mã khách hàng chia sẻ hợp đồng',
        \`created_at\` datetime NOT NULL DEFAULT current_timestamp() COMMENT 'Ngày tạo',
        \`updated_at\` datetime NOT NULL DEFAULT current_timestamp() COMMENT 'Ngày cập nhật',
        PRIMARY KEY (\`id\`)
      );
    `);

    expect(res.error).toBeNull();
    expect(res.tables).toHaveLength(1);
    expect(res.tables[0].name).toBe('family_group_contracts');
    expect(res.tables[0].columns).toHaveLength(6);
    expect(res.tables[0].columns[0].comment).toBe('Khoá chính');
    expect(res.tables[0].columns[4].defaultValue).toBe('CURRENT_TIMESTAMP');
  });
});
