/**
 * Create a platform Super Admin from the command line.
 *
 * Replaces the old unauthenticated POST /api/superadmin/create endpoint (QA-001).
 * Only someone who already has database credentials can run this.
 *
 * Usage (from the backend folder, with DB_* settings in .env or the environment):
 *   node scripts/create-superadmin.js "<Full Name>" <email>
 *
 * The password is read from the SUPERADMIN_PASSWORD environment variable, or
 * prompted for if that is not set. It is never taken as a command-line argument
 * so it does not end up in shell history.
 */

try {
  require('dotenv').config();
} catch (e) {
  // dotenv optional: env vars may be set externally
}

const readline = require('readline');
const sequelize = require('../config/db');
const SuperAdmin = require('../backend-superadmin/models/superAdminModel');

function askPassword() {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question('Password (min 8 characters): ', (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

async function main() {
  const [name, email] = process.argv.slice(2);
  if (!name || !email) {
    console.error('Usage: node scripts/create-superadmin.js "<Full Name>" <email>');
    process.exit(1);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error('Invalid email address.');
    process.exit(1);
  }

  const password = process.env.SUPERADMIN_PASSWORD || (await askPassword());
  if (!password || password.trim().length < 8) {
    console.error('Password must be at least 8 characters.');
    process.exit(1);
  }

  try {
    await sequelize.authenticate();
    const existing = await SuperAdmin.findOne({ where: { email } });
    if (existing) {
      console.error(`A Super Admin with email ${email} already exists (id ${existing.id}).`);
      process.exitCode = 1;
      return;
    }
    // Password is hashed by the model's beforeCreate hook.
    const admin = await SuperAdmin.create({ name, email, password });
    console.log(`Super Admin created: id ${admin.id}, ${admin.name} <${admin.email}>`);
  } catch (err) {
    console.error('Failed to create Super Admin:', err.message);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

main();
