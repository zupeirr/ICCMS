"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.env = void 0;
const dotenv_1 = __importDefault(require("dotenv"));
const path_1 = __importDefault(require("path"));
dotenv_1.default.config({ path: path_1.default.resolve(process.cwd(), '.env') });
exports.env = {
    port: Number(process.env.PORT || 5000),
    nodeEnv: process.env.NODE_ENV || 'development',
    frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
    dbDialect: (process.env.DB_DIALECT || 'sqlite'),
    sqliteStorage: process.env.SQLITE_STORAGE || './database.sqlite',
    mysql: {
        host: process.env.MYSQL_HOST || 'localhost',
        port: Number(process.env.MYSQL_PORT || 3306),
        database: process.env.MYSQL_DATABASE || 'nexora_intern_portal',
        user: process.env.MYSQL_USER || 'root',
        password: process.env.MYSQL_PASSWORD || '',
    },
    jwtSecret: process.env.JWT_SECRET || 'nexora-dev-secret-2026',
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
    cookieSecure: process.env.COOKIE_SECURE === 'true',
    uploadDir: path_1.default.resolve(process.cwd(), process.env.UPLOAD_DIR || './storage/uploads'),
    certificateDir: path_1.default.resolve(process.cwd(), process.env.CERTIFICATE_DIR || './storage/certificates'),
    resendApiKey: process.env.RESEND_API_KEY || '',
    emailFrom: process.env.EMAIL_FROM || 'Nexora Technologies <noreply@nexoratech.software>',
};
