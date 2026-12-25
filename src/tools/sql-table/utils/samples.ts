export interface SqlSample {
  id: string;
  label: string;
  dialect: 'MySQL' | 'PostgreSQL' | 'SQLite';
  sql: string;
}

export const SQL_SAMPLES: SqlSample[] = [
  {
    id: 'ecommerce-mysql',
    label: 'E-Commerce (MySQL)',
    dialect: 'MySQL',
    sql: `-- MySQL E-Commerce Schema + Seed + JOIN Query
CREATE TABLE users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Primary user ID',
  full_name VARCHAR(120) NOT NULL COMMENT 'Customer display name',
  email VARCHAR(191) NOT NULL UNIQUE COMMENT 'Unique login email',
  tier ENUM('free', 'pro', 'enterprise') NOT NULL DEFAULT 'free' COMMENT 'Subscription tier',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_users_tier (tier)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='Registered customers';

CREATE TABLE products (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  sku VARCHAR(40) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  price DECIMAL(10, 2) NOT NULL COMMENT 'Unit price in USD',
  stock INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE orders (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  product_id BIGINT UNSIGNED NOT NULL,
  quantity INT UNSIGNED NOT NULL DEFAULT 1,
  status ENUM('pending', 'paid', 'shipped', 'cancelled') NOT NULL DEFAULT 'pending',
  note VARCHAR(255) NULL,
  ordered_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_orders_user (user_id),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (product_id) REFERENCES products(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO users (full_name, email, tier) VALUES
  ('Nguyen Minh Anh', 'anh.nguyen@example.com', 'pro'),
  ('Tran Quoc Bao', 'bao.tran@example.com', 'enterprise'),
  ('Le Thu Ha', 'ha.le@example.com', 'free'),
  ('Pham Duc Huy', 'huy.pham@example.com', 'pro');

INSERT INTO products (sku, name, price, stock) VALUES
  ('KB-MECH-75', 'Mechanical Keyboard 75%', 129.00, 34),
  ('MS-ERGO-01', 'Wireless Ergonomic Mouse', 69.50, 58),
  ('MN-4K-27', '27" 4K IPS Monitor', 389.00, 12),
  ('USB-HUB-8', 'USB-C 8-in-1 Hub', 45.00, 80);

INSERT INTO orders (user_id, product_id, quantity, status, note) VALUES
  (1, 1, 1, 'paid', 'Express delivery'),
  (2, 3, 2, 'shipped', 'Office invoice required'),
  (1, 2, 1, 'pending', NULL),
  (4, 4, 3, 'paid', 'Gift wrap');

-- Summary query across tables
SELECT
  o.id AS order_id,
  u.full_name AS customer,
  p.name AS product,
  o.quantity,
  ROUND(p.price * o.quantity, 2) AS total_usd,
  o.status
FROM orders o
JOIN users u ON u.id = o.user_id
JOIN products p ON p.id = o.product_id
ORDER BY total_usd DESC;`,
  },
  {
    id: 'hr-postgres',
    label: 'Company HR (PostgreSQL)',
    dialect: 'PostgreSQL',
    sql: `-- PostgreSQL HR Schema + Seed + Aggregation
CREATE TABLE departments (
  id SERIAL PRIMARY KEY,
  code VARCHAR(16) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  budget NUMERIC(12, 2) NOT NULL DEFAULT 0
);

CREATE TABLE employees (
  id SERIAL PRIMARY KEY,
  department_id INTEGER NOT NULL REFERENCES departments(id),
  full_name VARCHAR(120) NOT NULL,
  role VARCHAR(80) NOT NULL,
  salary NUMERIC(10, 2) NOT NULL,
  hired_on DATE NOT NULL
);

COMMENT ON TABLE employees IS 'Active company staff directory';
COMMENT ON COLUMN employees.salary IS 'Monthly gross salary in USD';
COMMENT ON COLUMN employees.hired_on IS 'Start date of employment';

INSERT INTO departments (code, name, budget) VALUES
  ('ENG', 'Engineering', 450000.00),
  ('PRD', 'Product & Design', 220000.00),
  ('OPS', 'Operations', 150000.00);

INSERT INTO employees (department_id, full_name, role, salary, hired_on) VALUES
  (1, 'Linh Vu', 'Staff Backend Engineer', 6200, '2022-03-14'::date),
  (1, 'Khang Do', 'Frontend Engineer', 4800, '2023-07-01'::date),
  (1, 'Tuan Nguyen', 'DevOps Engineer', 5300, '2023-01-10'::date),
  (2, 'Mai Tran', 'Senior Product Designer', 5100, '2022-09-05'::date),
  (3, 'Hoang Le', 'Operations Lead', 4400, '2021-11-20'::date);

SELECT
  d.name AS department,
  COUNT(e.id) AS headcount,
  ROUND(AVG(e.salary), 2) AS avg_salary,
  SUM(e.salary) AS monthly_payroll
FROM departments d
LEFT JOIN employees e ON e.department_id = d.id
GROUP BY d.id, d.name
ORDER BY monthly_payroll DESC;`,
  },
  {
    id: 'tasks-sqlite',
    label: 'Task Tracker (SQLite)',
    dialect: 'SQLite',
    sql: `-- Clean SQLite Task Board
CREATE TABLE tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  assignee TEXT,
  priority TEXT NOT NULL DEFAULT 'medium',
  done INTEGER NOT NULL DEFAULT 0,
  due_date TEXT
);

INSERT INTO tasks (title, assignee, priority, done, due_date) VALUES
  ('Design SQL Table Viewer UI', 'Huy', 'high', 1, '2026-12-26'),
  ('Add MySQL & Postgres dialect normalizer', 'Huy', 'high', 1, '2026-12-27'),
  ('Write Vitest unit tests', 'An', 'medium', 0, '2026-12-28'),
  ('Review dark mode contrast', NULL, 'low', 0, '2026-12-30');`,
  },
];
