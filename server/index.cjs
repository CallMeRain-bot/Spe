const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
require('dotenv').config();

const cookiesRoute = require('./routes/cookies.route.cjs');
const ordersRoute = require('./routes/orders.route.cjs');
const statsRoute = require('./routes/stats.route.cjs');

const { addListener } = require('./logic/checker.cjs');
const { startScheduler } = require('./logic/scheduler.cjs');
const { verifyToken } = require('./middleware/auth.middleware.cjs');
const { apiRateLimiter } = require('./middleware/rateLimit.middleware.cjs');

const app = express();
const PORT = process.env.PORT || 3001;

// Allowed origins for CORS - restrict to your domains
const ALLOWED_ORIGINS = [
    'http://localhost:5173',
    'http://localhost:3001',
    'http://20.189.121.4',
    'https://20.189.121.4',
    'https://huu.io.vn',
    'http://huu.io.vn',
];

// Security Middleware
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'", "https:", "http:", "data:"],
            styleSrc: ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net"],
            fontSrc: ["'self'", "data:", "https://cdn.jsdelivr.net"],
            imgSrc: ["'self'", "data:", "https:", "blob:"],
            connectSrc: ["'self'", "https:", "wss:", "ws:"],
            frameSrc: ["'none'"],
            objectSrc: ["'none'"],
            upgradeInsecureRequests: [],
        },
    },
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: "cross-origin" },
}));


app.use(cors({
    origin: (origin, callback) => {
        // Allow requests with no origin (same-origin, server-side, static files)
        if (!origin) {
            return callback(null, true);
        }
        // Check cross-origin requests against whitelist
        if (ALLOWED_ORIGINS.includes(origin)) {
            return callback(null, true);
        }
        return callback(new Error('Not allowed by CORS'));
    },
    credentials: true
}));
app.use(express.json());

// Apply rate limiting to all API routes
app.use('/api', apiRateLimiter);

// Protected API Routes - require authentication
app.use('/api/cookies', verifyToken, cookiesRoute);
app.use('/api/orders', verifyToken, ordersRoute);
app.use('/api/stats', verifyToken, statsRoute);



// SSE endpoint for real-time updates - NOW WITH AUTH
app.get('/api/events', verifyToken, (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    // Send active signal
    res.write('data: ' + JSON.stringify({ type: 'connected' }) + '\n\n');

    const removeListener = addListener((event) => {
        res.write(`data: ${JSON.stringify(event)}\n\n`);
    });

    // Heartbeat interval to prevent Nginx timeout (504)
    const heartbeat = setInterval(() => {
        res.write(': keep-alive\n\n');
    }, 20000); // 20 seconds

    req.on('close', () => {
        clearInterval(heartbeat);
        removeListener();
    });
});

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
});

// Serve static frontend files (production)
const distPath = path.join(__dirname, '..', 'dist');
// Serve at both /tracker and root to handle various proxy setups
app.use('/tracker', express.static(distPath));
app.use(express.static(distPath));

// SPA fallback - serve index.html for all non-API routes
app.use((req, res, next) => {
    // Ignore API routes - they should have been handled or should 404
    if (req.path.startsWith('/api') || req.path.startsWith('/tracker/api')) {
        return next();
    }

    // If it's a direct resource request that reached here, it's a 404
    if (req.path.includes('/assets/') || req.path.endsWith('.js') || req.path.endsWith('.css') || req.path.endsWith('.png')) {
        return res.status(404).send('Not found');
    }

    // Serve index.html for all other routes (SPA)
    res.sendFile(path.join(distPath, 'index.html'));
});

// Final catch-all for API 404s (prevents falling back to HTML if previous routes didn't match)
app.use(['/api', '/tracker/api'], (req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
});


app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    console.log(`📊 API available at http://localhost:${PORT}/api`);
    console.log(`🌐 Web UI at http://localhost:${PORT}`);

    // Start scheduler for periodic order checks
    startScheduler();
});
