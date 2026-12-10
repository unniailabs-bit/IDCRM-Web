// QA-030: also here, for scripts that load the database without server.js (see server.js).
process.env.TZ = 'UTC';

const { Sequelize } = require('sequelize');
const pg = require('pg');
require('dotenv').config();

// pg returns BIGINT (int8, OID 20) as strings by default. The mobile apps expect JSON numbers
// for ids/counts, so a BIGINT column made the app fail to parse responses. Ids here are far below 2^53.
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
    max: 5,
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
    console.error('❌ Database connection failed:', error.original?.message || error.message || error);
  }
})();

module.exports = sequelize;
