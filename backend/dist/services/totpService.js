"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateTotpSecret = generateTotpSecret;
exports.generateTotpCode = generateTotpCode;
exports.verifyTotpCode = verifyTotpCode;
exports.buildOtpAuthUri = buildOtpAuthUri;
const crypto_1 = __importDefault(require("crypto"));
const BASE32_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function generateTotpSecret(length = 20) {
    const bytes = crypto_1.default.randomBytes(length);
    let secret = '';
    for (let i = 0; i < bytes.length; i += 1) {
        secret += BASE32_CHARS[bytes[i] % 32];
    }
    return secret;
}
function base32Decode(base32) {
    const clean = base32.toUpperCase().replace(/=+$/, '').replace(/\s+/g, '');
    let bits = 0;
    let value = 0;
    const output = [];
    for (let i = 0; i < clean.length; i += 1) {
        const idx = BASE32_CHARS.indexOf(clean[i]);
        if (idx === -1)
            continue;
        value = (value << 5) | idx;
        bits += 5;
        if (bits >= 8) {
            output.push((value >>> (bits - 8)) & 255);
            bits -= 8;
        }
    }
    return Buffer.from(output);
}
function generateTotpCode(secret, counterOffset = 0, stepSeconds = 30) {
    const counter = Math.floor(Date.now() / 1000 / stepSeconds) + counterOffset;
    const buf = Buffer.alloc(8);
    buf.writeBigUInt64BE(BigInt(counter));
    const key = base32Decode(secret);
    const hmac = crypto_1.default.createHmac('sha1', key).update(buf).digest();
    const offset = hmac[hmac.length - 1] & 0x0f;
    const code = (((hmac[offset] & 0x7f) << 24) |
        ((hmac[offset + 1] & 0xff) << 16) |
        ((hmac[offset + 2] & 0xff) << 8) |
        (hmac[offset + 3] & 0xff)) %
        1_000_000;
    return String(code).padStart(6, '0');
}
function verifyTotpCode(secret, token) {
    const cleanToken = token.trim();
    if (!/^\d{6}$/.test(cleanToken))
        return false;
    // Allow +/- 1 time step (30s) for clock drift
    for (const offset of [-1, 0, 1]) {
        const expected = generateTotpCode(secret, offset);
        if (crypto_1.default.timingSafeEqual(Buffer.from(cleanToken), Buffer.from(expected))) {
            return true;
        }
    }
    return false;
}
function buildOtpAuthUri(username, secret) {
    const issuer = encodeURIComponent('Nexora Technologies');
    const account = encodeURIComponent(username);
    return `otpauth://totp/${issuer}:${account}?secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`;
}
