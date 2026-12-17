const mysql = require('mysql2/promise');

const client = (process.env.DB_CLIENT || 'mysql').toLowerCase();

if (client === 'postgres') {
  const { Pool } = require('pg');
  const pgPool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: true } : undefined,
    max: 10,
  });

  function postgresSql(sql) {
    let index = 0;
    return sql.replace(/\?/g, () => `$${++index}`);
  }

  async function execute(sql, values = []) {
    const isInsert = /^\s*INSERT\b/i.test(sql);
    const statement = postgresSql(sql) + (isInsert ? ' RETURNING id' : '');
    const result = await pgPool.query(statement, values);
    if (isInsert) return [{ insertId: result.rows[0]?.id }, []];
    if (/^\s*SELECT\b/i.test(sql)) return [result.rows, []];
    return [{ affectedRows: result.rowCount }, []];
  }

  module.exports = {
    execute,
    query: (...args) => pgPool.query(...args),
    async getConnection() {
      const clientConnection = await pgPool.connect();
      return {
        execute: (sql, values) => executeOnConnection(clientConnection, sql, values),
        beginTransaction: () => clientConnection.query('BEGIN'),
        commit: () => clientConnection.query('COMMIT'),
        rollback: () => clientConnection.query('ROLLBACK'),
        release: () => clientConnection.release(),
      };
    },
  };

  async function executeOnConnection(connection, sql, values = []) {
    const isInsert = /^\s*INSERT\b/i.test(sql);
    const result = await connection.query(
      postgresSql(sql) + (isInsert ? ' RETURNING id' : ''),
      values,
    );
    if (isInsert) return [{ insertId: result.rows[0]?.id }, []];
    if (/^\s*SELECT\b/i.test(sql)) return [result.rows, []];
    return [{ affectedRows: result.rowCount }, []];
  }
} else if (client === 'mysql') {
  module.exports = mysql.createPool({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    database: process.env.DB_NAME || 'fixedforreal',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    charset: 'utf8mb4',
  });
} else {
  throw new Error('DB_CLIENT must be either mysql or postgres');
}
