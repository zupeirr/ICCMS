"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.REFRESH_COOKIE_NAME = exports.AUTH_COOKIE_NAME = void 0;
exports.signAccessToken = signAccessToken;
exports.signRefreshToken = signRefreshToken;
exports.signMfaChallengeToken = signMfaChallengeToken;
exports.setAuthCookies = setAuthCookies;
exports.clearAuthCookies = clearAuthCookies;
exports.requireAuth = requireAuth;
exports.requireRole = requireRole;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const env_1 = require("../config/env");
const models_1 = require("../models");
exports.AUTH_COOKIE_NAME = 'nexora_token';
exports.REFRESH_COOKIE_NAME = 'nexora_refresh';
function signAccessToken(payload) {
    return jsonwebtoken_1.default.sign(payload, env_1.env.jwtSecret, { expiresIn: '15m' });
}
function signRefreshToken(payload) {
    return jsonwebtoken_1.default.sign({ ...payload, type: 'refresh' }, env_1.env.jwtSecret, { expiresIn: '7d' });
}
function signMfaChallengeToken(userId) {
    return jsonwebtoken_1.default.sign({ userId, type: 'mfa_challenge' }, env_1.env.jwtSecret, { expiresIn: '5m' });
}
function setAuthCookies(res, accessToken, refreshToken) {
    res.cookie(exports.AUTH_COOKIE_NAME, accessToken, {
        httpOnly: true,
        secure: env_1.env.cookieSecure,
        sameSite: 'strict',
        maxAge: 15 * 60 * 1000, // 15 minutes
        path: '/',
    });
    res.cookie(exports.REFRESH_COOKIE_NAME, refreshToken, {
        httpOnly: true,
        secure: env_1.env.cookieSecure,
        sameSite: 'strict',
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
        path: '/api/auth',
    });
}
function clearAuthCookies(res) {
    res.clearCookie(exports.AUTH_COOKIE_NAME, {
        httpOnly: true,
        secure: env_1.env.cookieSecure,
        sameSite: 'strict',
        path: '/',
    });
    res.clearCookie(exports.REFRESH_COOKIE_NAME, {
        httpOnly: true,
        secure: env_1.env.cookieSecure,
        sameSite: 'strict',
        path: '/api/auth',
    });
}
async function requireAuth(req, res, next) {
    try {
        let token = req.cookies?.[exports.AUTH_COOKIE_NAME];
        let decoded = null;
        if (token) {
            try {
                decoded = jsonwebtoken_1.default.verify(token, env_1.env.jwtSecret);
            }
            catch {
                decoded = null;
            }
        }
        // Transparently rotate using HTTP-only refresh token if access token expired
        if (!decoded && req.cookies?.[exports.REFRESH_COOKIE_NAME]) {
            try {
                const refreshDecoded = jsonwebtoken_1.default.verify(req.cookies[exports.REFRESH_COOKIE_NAME], env_1.env.jwtSecret);
                if (refreshDecoded.type === 'refresh') {
                    const user = await models_1.User.findByPk(refreshDecoded.userId);
                    if (user && user.isActive && user.tokenVersion === (refreshDecoded.tokenVersion ?? 1)) {
                        const freshPayload = {
                            userId: user.id,
                            username: user.username,
                            role: user.role,
                            internId: refreshDecoded.internId,
                            tokenVersion: user.tokenVersion,
                        };
                        const newAccess = signAccessToken(freshPayload);
                        const newRefresh = signRefreshToken(freshPayload);
                        setAuthCookies(res, newAccess, newRefresh);
                        decoded = freshPayload;
                    }
                }
            }
            catch {
                decoded = null;
            }
        }
        if (!decoded) {
            clearAuthCookies(res);
            res.status(401).json({ error: 'Authentication required' });
            return;
        }
        const user = await models_1.User.findByPk(decoded.userId);
        if (!user || !user.isActive || user.tokenVersion !== (decoded.tokenVersion ?? 1)) {
            clearAuthCookies(res);
            res.status(401).json({ error: 'Session expired or revoked. Please sign in again.' });
            return;
        }
        req.user = {
            userId: user.id,
            username: user.username,
            role: user.role,
            internId: decoded.internId,
            tokenVersion: user.tokenVersion,
        };
        next();
    }
    catch {
        clearAuthCookies(res);
        res.status(401).json({ error: 'Invalid or expired session' });
    }
}
function requireRole(...roles) {
    return (req, res, next) => {
        if (!req.user) {
            res.status(401).json({ error: 'Authentication required' });
            return;
        }
        if (!roles.includes(req.user.role)) {
            res.status(403).json({ error: 'You do not have permission to perform this action' });
            return;
        }
        next();
    };
}
