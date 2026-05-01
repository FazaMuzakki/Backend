import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { pool } from './index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function setupDatabase() {
    console.log('Connecting to database to run schema setup...');
    try {
        const schemaPath = path.join(__dirname, 'schema.sql');
        const schemaSql = fs.readFileSync(schemaPath, 'utf8');

        await pool.query(schemaSql);
        console.log('✅ Database schema applied successfully!');
    } catch (error) {
        console.error('❌ Error setting up database schema:', error);
    } finally {
        await pool.end();
    }
}

setupDatabase();
