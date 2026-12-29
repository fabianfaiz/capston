import mysql from 'mysql2/promise';

// Database connection configuration
const dbPort = parseInt(process.env.DB_PORT || '3306', 10);
const useSsl = process.env.DB_SSL === 'true' || dbPort === 4000;

const dbConfig = {
    host: process.env.DB_HOST,
    port: dbPort,
    database: process.env.DB_DATABASE || process.env.DB_NAME,
    user: process.env.DB_USERNAME || process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    ...(useSsl ? { ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: true } } : {}),
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
};

// Create connection pool
let pool;

export function getPool() {
    if (!pool) {
        pool = mysql.createPool(dbConfig);
    }
    return pool;
}

// Helper function to execute queries
export async function query(sql, params = []) {
    try {
        const connection = await getPool().getConnection();
        try {
            const [results] = await connection.query(sql, params);
            return results;
        } finally {
            connection.release();
        }
    } catch (error) {
        console.error('Database query error:', error);
        throw error;
    }
}

// Helper function to get a single row
export async function queryOne(sql, params = []) {
    const results = await query(sql, params);
    return results[0] || null;
}

// Helper to handle CORS
export function setCorsHeaders(res) {
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
    res.setHeader(
        'Access-Control-Allow-Headers',
        'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
    );
}

export default { query, queryOne, getPool, setCorsHeaders };
