const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

// ✅ Use a connection POOL instead of a single connection (auto-reconnects)
const db = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'event_reminder_db',
    port: process.env.DB_PORT || 3306,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// ✅ Test connection on startup
db.getConnection((err, connection) => {
    if (err) {
        console.error('❌ Database connection failed:', err.message);
    } else {
        console.log('✅ Connected to MySQL database.');
        connection.release();
    }
});

// ✅ Health check endpoint
app.get('/health', (req, res) => {
    res.json({ status: 'ok', message: 'Backend is running' });
});

// ✅ Create an event
app.post('/api/events', (req, res) => {
    const { event, date } = req.body;

    if (!event || !date) {
        return res.status(400).json({ error: 'Event name and date are required' });
    }

    const mysqlFormattedDate = new Date(date).toISOString().slice(0, 19).replace('T', ' ');
    const query = 'INSERT INTO events (event, date) VALUES (?, ?)';

    db.query(query, [event, mysqlFormattedDate], (err, result) => {
        if (err) {
            console.error('Error inserting event:', err);
            return res.status(500).json({ error: 'Database error' });
        }
        res.status(201).json({ id: result.insertId, event, date });
    });
});

// ✅ Get all events
app.get('/api/events', (req, res) => {
    const query = 'SELECT * FROM events ORDER BY date ASC';
    db.query(query, (err, results) => {
        if (err) {
            console.error('Error fetching events:', err);
            return res.status(500).json({ error: 'Database error' });
        }
        res.status(200).json(results);
    });
});

// ✅ Delete an event
app.delete('/api/events/:id', (req, res) => {
    const { id } = req.params;
    const query = 'DELETE FROM events WHERE id = ?';
    db.query(query, [id], (err, result) => {
        if (err) {
            console.error('Error deleting event:', err);
            return res.status(500).json({ error: 'Database error' });
        }
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Event not found' });
        }
        res.status(200).json({ message: 'Event deleted successfully' });
    });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
});
