// QA-030: also here, for scripts that load the database without server.js (see server.js).
process.env.TZ = 'UTC';

const { Sequelize } = require('sequelize');
const pg = require('pg');
require('dotenv').config();

// QA-007: pg returns BIGINT (int8, OID 20; teachers.id, every teacher_id, COUNT(*)) as strings by default,
// so the API mixed "id":"4" with numeric ids. Same rule as the mobile API: a number when it is exact,
// otherwise the string (nothing here comes near 2^53).
pg.types.setTypeParser(20, (value) => {
  const n = Number(value);
  return Number.isSafeInteger(n) ? n : value;
});

// Cloud SQL connection configuration
const isCloudSQL = process.env.DB_HOST && process.env.DB_HOST.startsWith('/cloudsql/');
const isProduction = process.env.NODE_ENV === 'production';

const sequelizeConfig = {
  dialect: 'postgres',
  logging: isProduction ? false : console.log,
  pool: {
    // QA-067: 10 per instance (was 50). Up to 3 instances x 10 + mobile API 3 x 5 = 45 connections at most;
    // the audit's load test used at most 3 at a time at 600 requests per second.
    max: 10,
    min: 0,
    acquire: 30000,
    idle: 10000
  },
  // QA-014 safety net: PostgreSQL ends any session left "idle in transaction" for 60 s,
  // so a code path that forgets to commit/rollback cannot hold pool connections forever.
  dialectOptions: {
    idle_in_transaction_session_timeout: 60000,
  },
};

// For Cloud SQL Unix socket connection
let sequelize;

if (isCloudSQL) {
  // For Cloud SQL Unix sockets: pg library treats paths starting with / as Unix sockets
  // Set host to the socket path - pg library will automatically use it as a Unix socket
  sequelize = new Sequelize(
    process.env.DB_NAME,
    process.env.DB_USER,
    process.env.DB_PASS,
    {
      ...sequelizeConfig,
      host: process.env.DB_HOST, // Socket path (starts with /cloudsql/) - pg recognizes this as Unix socket
      // Do NOT set port when using Unix sockets
    }
  );
} else {
  // For TCP connections, use standard configuration
  sequelize = new Sequelize(
    process.env.DB_NAME,
    process.env.DB_USER,
    process.env.DB_PASS,
    {
      ...sequelizeConfig,
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT) || 5432
    }
  );
}

(async () => {
  try {
    await sequelize.authenticate();
    console.log('✅ PostgreSQL connected successfully');
    if (isCloudSQL) {
      console.log('📡 Connected via Cloud SQL Unix socket');
    }
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
  }
})();

module.exports = sequelize;
