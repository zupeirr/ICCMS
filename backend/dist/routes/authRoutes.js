"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const zod_1 = require("zod");
const env_1 = require("../config/env");
const models_1 = require("../models");
const auth_1 = require("../middleware/auth");
const auditService_1 = require("../services/auditService");
const totpService_1 = require("../services/totpService");
const router = (0, express_1.Router)();
const MAX_FAILED_ATTEMPTS = 4;
const LOCKOUT_MINUTES = 15;
// Pre-computed dummy bcrypt hash for constant-time user-not-found checks
const DUMMY_PASSWORD_HASH = '$2a$10$CwTycUXWue0Thq9StjUM0uJ8lR4E2x6v8F8sG7N8fV7n6m1x8L9uK';
const loginLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    max: 25,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many login attempts from this IP. Please try again in 15 minutes.' },
});
const loginSchema = zod_1.z.object({
    username: zod_1.z.string().trim().min(1, 'Application ID or username is required'),
    password: zod_1.z.string().min(1, 'Password is required'),
});
const strongPasswordSchema = zod_1.z
    .string()
    .min(10, 'Password must be at least 10 characters long')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number')
    .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character');
const changePasswordSchema = zod_1.z.object({
    currentPassword: zod_1.z.string().min(1, 'Current password is required'),
    newPassword: strongPasswordSchema,
});
async function issueSessionResponse(user, res, req) {
    let internProfile = null;
    if (user.role === 'INTERN') {
        internProfile = await models_1.Intern.findOne({
            where: { userId: user.id },
            include: [{ model: models_1.Department, as: 'department' }],
        });
    }
    await user.update({
        lastLoginAt: new Date(),
        failedLoginAttempts: 0,
        lockedUntil: null,
    });
    const payload = {
        userId: user.id,
        username: user.username,
        role: user.role,
        internId: internProfile?.id,
        tokenVersion: user.tokenVersion,
    };
    const accessToken = (0, auth_1.signAccessToken)(payload);
    const refreshToken = (0, auth_1.signRefreshToken)(payload);
    (0, auth_1.setAuthCookies)(res, accessToken, refreshToken);
    await (0, auditService_1.recordAuditLog)({
        actorUserId: user.id,
        action: 'LOGIN_SUCCESS',
        entityType: 'User',
        entityId: user.id,
        details: { role: user.role, mfaUsed: user.twoFactorEnabled },
        ipAddress: req.ip,
    });
    res.json({
        user: {
            id: user.id,
            username: user.username,
            email: user.email,
            fullName: user.fullName,
            role: user.role,
            mustChangePassword: user.mustChangePassword,
            twoFactorEnabled: user.twoFactorEnabled,
        },
        intern: internProfile,
    });
}
router.post('/login', loginLimiter, async (req, res) => {
    try {
        const parsed = loginSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid credentials' });
            return;
        }
        const { username, password } = parsed.data;
        const user = await models_1.User.findOne({ where: { username } });
        if (!user || !user.isActive) {
            // Constant-time mitigation against timing enumeration
            await bcryptjs_1.default.compare(password, DUMMY_PASSWORD_HASH);
            await (0, auditService_1.recordAuditLog)({
                action: 'LOGIN_FAILED',
                entityType: 'User',
                entityId: username,
                details: { reason: 'User not found or inactive' },
                ipAddress: req.ip,
            });
            res.status(401).json({ error: 'Invalid credentials' });
            return;
        }
        // Check account lockout
        if (user.lockedUntil && new Date(user.lockedUntil) > new Date()) {
            const remainingMins = Math.ceil((new Date(user.lockedUntil).getTime() - Date.now()) / 60000);
            await (0, auditService_1.recordAuditLog)({
                actorUserId: user.id,
                action: 'LOGIN_BLOCKED_LOCKOUT',
                entityType: 'User',
                entityId: user.id,
                ipAddress: req.ip,
            });
            res.status(423).json({
                locked: true,
                remainingMinutes: remainingMins,
                error: 'Too many unsuccessful login attempts. Your access has been temporarily restricted for security reasons. Please try again after 15 minutes or contact Nexora Administration.',
            });
            return;
        }
        const valid = await bcryptjs_1.default.compare(password, user.passwordHash);
        if (!valid) {
            const nextAttempts = (user.failedLoginAttempts || 0) + 1;
            const shouldLock = nextAttempts >= MAX_FAILED_ATTEMPTS;
            const lockedUntil = shouldLock ? new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000) : null;
            await user.update({
                failedLoginAttempts: nextAttempts,
                lockedUntil,
            });
            await (0, auditService_1.recordAuditLog)({
                actorUserId: user.id,
                action: shouldLock ? 'ACCOUNT_LOCKED' : 'LOGIN_FAILED',
                entityType: 'User',
                entityId: user.id,
                details: { attempts: nextAttempts },
                ipAddress: req.ip,
            });
            if (shouldLock) {
                res.status(423).json({
                    locked: true,
                    remainingMinutes: LOCKOUT_MINUTES,
                    error: 'Too many unsuccessful login attempts. Your access has been temporarily restricted for security reasons. Please try again after 15 minutes or contact Nexora Administration.',
                });
                return;
            }
            res.status(401).json({
                error: `Invalid credentials (${MAX_FAILED_ATTEMPTS - nextAttempts} attempt(s) remaining before temporary lockout)`,
            });
            return;
        }
        // Require 2FA step if enabled
        if (user.twoFactorEnabled && user.twoFactorSecret) {
            const mfaToken = (0, auth_1.signMfaChallengeToken)(user.id);
            res.json({
                requires2FA: true,
                mfaToken,
                message: 'Two-factor authentication code required.',
            });
            return;
        }
        await issueSessionResponse(user, res, req);
    }
    catch (err) {
        console.error('Login error:', err);
        res.status(500).json({ error: 'Authentication failed' });
    }
});
router.post('/verify-2fa', loginLimiter, async (req, res) => {
    try {
        const { mfaToken, code } = req.body;
        if (!mfaToken || !code) {
            res.status(400).json({ error: 'MFA token and 6-digit verification code are required.' });
            return;
        }
        let decoded;
        try {
            decoded = jsonwebtoken_1.default.verify(mfaToken, env_1.env.jwtSecret);
        }
        catch {
            res.status(401).json({ error: 'MFA challenge expired. Please sign in again.' });
            return;
        }
        if (decoded.type !== 'mfa_challenge') {
            res.status(401).json({ error: 'Invalid MFA challenge token.' });
            return;
        }
        const user = await models_1.User.findByPk(decoded.userId);
        if (!user || !user.isActive || !user.twoFactorEnabled || !user.twoFactorSecret) {
            res.status(401).json({ error: '2FA is not configured for this account.' });
            return;
        }
        const ok = (0, totpService_1.verifyTotpCode)(user.twoFactorSecret, code);
        if (!ok) {
            await (0, auditService_1.recordAuditLog)({
                actorUserId: user.id,
                action: 'MFA_FAILED',
                entityType: 'User',
                entityId: user.id,
                ipAddress: req.ip,
            });
            res.status(401).json({ error: 'Invalid 6-digit authentication code.' });
            return;
        }
        await issueSessionResponse(user, res, req);
    }
    catch (err) {
        console.error('2FA verify error:', err);
        res.status(500).json({ error: 'Two-factor verification failed' });
    }
});
router.post('/2fa/setup', auth_1.requireAuth, async (req, res) => {
    const user = await models_1.User.findByPk(req.user.userId);
    if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
    }
    const secret = (0, totpService_1.generateTotpSecret)();
    await user.update({ twoFactorSecret: secret, twoFactorEnabled: false });
    res.json({
        secret,
        otpauthUri: (0, totpService_1.buildOtpAuthUri)(user.username, secret),
    });
});
router.post('/2fa/enable', auth_1.requireAuth, async (req, res) => {
    const { code } = req.body;
    if (!code) {
        res.status(400).json({ error: '6-digit verification code is required' });
        return;
    }
    const user = await models_1.User.findByPk(req.user.userId);
    if (!user || !user.twoFactorSecret) {
        res.status(400).json({ error: 'Please initiate 2FA setup first.' });
        return;
    }
    if (!(0, totpService_1.verifyTotpCode)(user.twoFactorSecret, code)) {
        res.status(400).json({ error: 'Invalid verification code. Please check your authenticator app.' });
        return;
    }
    await user.update({ twoFactorEnabled: true });
    await (0, auditService_1.recordAuditLog)({
        actorUserId: user.id,
        action: 'MFA_ENABLED',
        entityType: 'User',
        entityId: user.id,
        ipAddress: req.ip,
    });
    res.json({ message: 'Two-factor authentication enabled successfully.', twoFactorEnabled: true });
});
router.post('/2fa/disable', auth_1.requireAuth, async (req, res) => {
    const { password } = req.body;
    if (!password) {
        res.status(400).json({ error: 'Current password is required to disable 2FA.' });
        return;
    }
    const user = await models_1.User.findByPk(req.user.userId);
    if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
    }
    const valid = await bcryptjs_1.default.compare(password, user.passwordHash);
    if (!valid) {
        res.status(400).json({ error: 'Incorrect password.' });
        return;
    }
    await user.update({ twoFactorEnabled: false, twoFactorSecret: null });
    await (0, auditService_1.recordAuditLog)({
        actorUserId: user.id,
        action: 'MFA_DISABLED',
        entityType: 'User',
        entityId: user.id,
        ipAddress: req.ip,
    });
    res.json({ message: 'Two-factor authentication disabled.', twoFactorEnabled: false });
});
router.post('/logout', auth_1.requireAuth, async (req, res) => {
    await (0, auditService_1.recordAuditLog)({
        actorUserId: req.user?.userId,
        action: 'LOGOUT',
        entityType: 'User',
        entityId: req.user?.userId,
        ipAddress: req.ip,
    });
    (0, auth_1.clearAuthCookies)(res);
    res.json({ message: 'Logged out successfully' });
});
router.post('/logout-all', auth_1.requireAuth, async (req, res) => {
    const user = await models_1.User.findByPk(req.user.userId);
    if (user) {
        await user.update({ tokenVersion: (user.tokenVersion || 1) + 1 });
        await (0, auditService_1.recordAuditLog)({
            actorUserId: user.id,
            action: 'LOGOUT_ALL_SESSIONS',
            entityType: 'User',
            entityId: user.id,
            ipAddress: req.ip,
        });
    }
    (0, auth_1.clearAuthCookies)(res);
    res.json({ message: 'All active sessions have been revoked.' });
});
router.post('/change-password', auth_1.requireAuth, async (req, res) => {
    try {
        const parsed = changePasswordSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password payload' });
            return;
        }
        const { currentPassword, newPassword } = parsed.data;
        const user = await models_1.User.findByPk(req.user.userId);
        if (!user) {
            res.status(404).json({ error: 'User not found' });
            return;
        }
        const valid = await bcryptjs_1.default.compare(currentPassword, user.passwordHash);
        if (!valid) {
            res.status(400).json({ error: 'Current password is incorrect' });
            return;
        }
        if (newPassword.toLowerCase() === user.username.toLowerCase() ||
            newPassword.toLowerCase() === user.email.toLowerCase()) {
            res.status(400).json({ error: 'New password cannot match your Application ID, username, or email' });
            return;
        }
        const newHash = await bcryptjs_1.default.hash(newPassword, 12);
        const nextTokenVersion = (user.tokenVersion || 1) + 1;
        await user.update({
            passwordHash: newHash,
            mustChangePassword: false,
            tokenVersion: nextTokenVersion,
        });
        // Re-issue fresh cookies with incremented tokenVersion
        const intern = user.role === 'INTERN' ? await models_1.Intern.findOne({ where: { userId: user.id } }) : null;
        const payload = {
            userId: user.id,
            username: user.username,
            role: user.role,
            internId: intern?.id,
            tokenVersion: nextTokenVersion,
        };
        (0, auth_1.setAuthCookies)(res, (0, auth_1.signAccessToken)(payload), (0, auth_1.signRefreshToken)(payload));
        await (0, auditService_1.recordAuditLog)({
            actorUserId: user.id,
            action: 'PASSWORD_CHANGED',
            entityType: 'User',
            entityId: user.id,
            ipAddress: req.ip,
        });
        res.json({ message: 'Password updated successfully', mustChangePassword: false });
    }
    catch (err) {
        console.error('Change password error:', err);
        res.status(500).json({ error: 'Failed to update password' });
    }
});
router.get('/me', auth_1.requireAuth, async (req, res) => {
    try {
        const user = await models_1.User.findByPk(req.user.userId, {
            attributes: [
                'id',
                'username',
                'email',
                'fullName',
                'role',
                'mustChangePassword',
                'twoFactorEnabled',
                'lastLoginAt',
            ],
        });
        if (!user) {
            res.status(404).json({ error: 'User not found' });
            return;
        }
        let internProfile = null;
        if (user.role === 'INTERN') {
            internProfile = await models_1.Intern.findOne({
                where: { userId: user.id },
                include: [{ model: models_1.Department, as: 'department' }],
            });
        }
        const unreadNotifications = await models_1.Notification.count({
            where: { userId: user.id, isRead: false },
        });
        res.json({
            user,
            intern: internProfile,
            unreadNotifications,
        });
    }
    catch (err) {
        console.error('Auth me error:', err);
        res.status(500).json({ error: 'Failed to load profile' });
    }
});
exports.default = router;
