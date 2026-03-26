const { Client } = require('pg');
const { DATABASE_URL } = require('../config/env');

if (!DATABASE_URL) {
  throw new Error('DATABASE_URL is not set in .env');
}

const client = new Client({
  connectionString: DATABASE_URL
});

async function connectDb() {
  await client.connect();
  console.log('Postgres connected');
}

module.exports = {
  client,
  connectDb
};
