const { Client } = require('pg');

// Database connection configuration
// Note: Agar aap Docker use kar rahe hain toh host 'localhost' hi rahega
const dbConfig = {
  user: 'user',           // Aapke Docker/Postgres ka username
  host: 'localhost',
  database: 'flowmaster', // Database ka naam
  password: 'password',   // Aapka password
  port: 5432,
};

const client = new Client(dbConfig);

async function initializeDatabase() {
  try {
    await client.connect();
    console.log("Connected to PostgreSQL successfully.");

    // SQL query to create table
    const createTableQuery = `
      CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

      CREATE TABLE IF NOT EXISTS workflow_instances (
          id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
          workflow_type TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'PENDING',
          current_step_index INTEGER DEFAULT 0,
          payload JSONB,
          created_at TIMESTAMP DEFAULT NOW(),
          updated_at TIMESTAMP DEFAULT NOW()
      );
    `;

    await client.query(createTableQuery);
    console.log("✅ Table 'workflow_instances' is ready.");
    
  } catch (error) {
    console.error("❌ Database initialization error:", error.stack);
  } finally {
    await client.end();
  }
}

// File ko run karte hi function call hoga
initializeDatabase();