"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createApp = createApp;
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const cookie_parser_1 = __importDefault(require("cookie-parser"));
const multer_1 = __importDefault(require("multer"));
const env_1 = require("./config/env");
const authRoutes_1 = __importDefault(require("./routes/authRoutes"));
const internRoutes_1 = __importDefault(require("./routes/internRoutes"));
const adminRoutes_1 = __importDefault(require("./routes/adminRoutes"));
const publicRoutes_1 = __importDefault(require("./routes/publicRoutes"));
function createApp() {
    const app = (0, express_1.default)();
    app.use((0, helmet_1.default)());
    app.use((0, cors_1.default)({
        origin: env_1.env.frontendUrl,
        credentials: true,
    }));
    app.use(express_1.default.json({ limit: '2mb' }));
    app.use(express_1.default.urlencoded({ extended: true }));
    app.use((0, cookie_parser_1.default)());
    app.get('/api/health', (_req, res) => {
        res.json({ status: 'ok', service: 'Nexora Intern Completion & Certificate Management API' });
    });
    app.use('/api/auth', authRoutes_1.default);
    app.use('/api/intern', internRoutes_1.default);
    app.use('/api/admin', adminRoutes_1.default);
    app.use('/api/public', publicRoutes_1.default);
    // Error handler (including Multer file upload validation errors)
    app.use((err, _req, res, _next) => {
        if (err instanceof multer_1.default.MulterError) {
            if (err.code === 'LIMIT_FILE_SIZE') {
                res.status(400).json({ error: 'File size exceeds the 5 MB maximum limit.' });
                return;
            }
            res.status(400).json({ error: err.message });
            return;
        }
        if (err.message && err.message.startsWith('Invalid')) {
            res.status(400).json({ error: err.message });
            return;
        }
        console.error('Unhandled error:', err);
        res.status(500).json({ error: 'Internal server error' });
    });
    return app;
}
