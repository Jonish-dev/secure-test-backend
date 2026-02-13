
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const attemptRoutes = require('./routes/attemptRoutes');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(bodyParser.json());

// Request logging for API verification
app.use((req, res, next) => {
    console.log(`[API] ${req.method} ${req.url} - ${new Date().toISOString()}`);
    try {
        if (req.method === 'POST') {
            console.log(`  Body Keys: ${Object.keys(req.body || {})}`);
            if (req.body && Array.isArray(req.body.events)) {
                console.log(`  Events Count: ${req.body.events.length}`);
            }
        }
    } catch (e) {
        console.error("Logging diagnostic error:", e.message);
    }
    next();
});


// Routes
app.use('/api', attemptRoutes);

// Health check
app.get('/health', (req, res) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
