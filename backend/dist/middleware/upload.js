"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.uploadProjectDeliverables = exports.uploadSupportingDoc = exports.uploadPaymentReceipt = void 0;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const crypto_1 = __importDefault(require("crypto"));
const multer_1 = __importDefault(require("multer"));
const env_1 = require("../config/env");
// Ensure private storage directories exist
fs_1.default.mkdirSync(env_1.env.uploadDir, { recursive: true });
fs_1.default.mkdirSync(env_1.env.certificateDir, { recursive: true });
const ALLOWED_RECEIPT_MIME_TYPES = new Set([
    'image/jpeg',
    'image/jpg',
    'image/png',
    'application/pdf',
]);
const ALLOWED_RECEIPT_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.pdf']);
const ALLOWED_SUPPORTING_MIME_TYPES = new Set([
    'image/jpeg',
    'image/jpg',
    'image/png',
    'application/pdf',
    'application/zip',
    'application/x-zip-compressed',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-powerpoint',
]);
const ALLOWED_SUPPORTING_EXTENSIONS = new Set([
    '.jpg',
    '.jpeg',
    '.png',
    '.pdf',
    '.zip',
    '.docx',
    '.doc',
    '.pptx',
    '.ppt',
]);
const storage = multer_1.default.diskStorage({
    destination: (_req, _file, cb) => {
        cb(null, env_1.env.uploadDir);
    },
    filename: (_req, file, cb) => {
        const ext = path_1.default.extname(file.originalname).toLowerCase();
        const randomName = `${Date.now()}-${crypto_1.default.randomBytes(8).toString('hex')}${ext}`;
        cb(null, randomName);
    },
});
exports.uploadPaymentReceipt = (0, multer_1.default)({
    storage,
    limits: {
        fileSize: 5 * 1024 * 1024, // 5 MB
    },
    fileFilter: (_req, file, cb) => {
        const ext = path_1.default.extname(file.originalname).toLowerCase();
        if (!ALLOWED_RECEIPT_MIME_TYPES.has(file.mimetype) || !ALLOWED_RECEIPT_EXTENSIONS.has(ext)) {
            cb(new Error('Invalid receipt file type. Only JPG, JPEG, PNG, and PDF files are allowed.'));
            return;
        }
        cb(null, true);
    },
});
exports.uploadSupportingDoc = (0, multer_1.default)({
    storage,
    limits: {
        fileSize: 5 * 1024 * 1024, // 5 MB
    },
    fileFilter: (_req, file, cb) => {
        const ext = path_1.default.extname(file.originalname).toLowerCase();
        if (!ALLOWED_SUPPORTING_MIME_TYPES.has(file.mimetype) || !ALLOWED_SUPPORTING_EXTENSIONS.has(ext)) {
            cb(new Error('Invalid deliverable file type. Allowed: PDF, PPTX, DOCX, ZIP, PNG, JPG.'));
            return;
        }
        cb(null, true);
    },
});
exports.uploadProjectDeliverables = exports.uploadSupportingDoc.fields([
    { name: 'documentationFile', maxCount: 1 },
    { name: 'erdFile', maxCount: 1 },
    { name: 'finalReportFile', maxCount: 1 },
    { name: 'presentationFile', maxCount: 1 },
    { name: 'supportingDoc', maxCount: 1 },
]);
