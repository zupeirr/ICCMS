"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const assert_1 = __importDefault(require("assert"));
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const http_1 = __importDefault(require("http"));
const database_1 = require("../config/database");
const models_1 = require("../models");
const app_1 = require("../app");
const seedData_1 = require("../seed/seedData");
const totpService_1 = require("../services/totpService");
const TEST_DB_PATH = path_1.default.resolve(process.cwd(), 'test-database.sqlite');
async function request(baseUrl, method, urlPath, options = {}) {
    const headers = {};
    if (options.cookie)
        headers['Cookie'] = options.cookie;
    let body;
    if (options.formData) {
        body = options.formData;
    }
    else if (options.body !== undefined) {
        headers['Content-Type'] = 'application/json';
        body = JSON.stringify(options.body);
    }
    const res = await fetch(`${baseUrl}${urlPath}`, { method, headers, body });
    const setCookie = res.headers.get('set-cookie') || undefined;
    let data = {};
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
        data = (await res.json());
    }
    return { status: res.status, data, setCookie };
}
function extractCookie(setCookieHeader) {
    if (!setCookieHeader)
        return '';
    return setCookieHeader.split(';')[0];
}
async function runTests() {
    if (fs_1.default.existsSync(TEST_DB_PATH))
        fs_1.default.unlinkSync(TEST_DB_PATH);
    const testSeq = (0, database_1.createSequelizeInstance)(TEST_DB_PATH);
    (0, models_1.initModels)(testSeq);
    await testSeq.sync({ force: true });
    await (0, seedData_1.ensureSeeded)();
    const app = (0, app_1.createApp)();
    const server = http_1.default.createServer(app);
    await new Promise((resolve) => server.listen(0, resolve));
    const port = server.address().port;
    const baseUrl = `http://localhost:${port}`;
    try {
        // 1. Unregistered Application ID cannot authenticate
        const badLogin = await request(baseUrl, 'POST', '/api/auth/login', {
            body: { username: 'NXT-2026-99999', password: 'NXT-2026-99999' },
        });
        assert_1.default.strictEqual(badLogin.status, 401, 'Unregistered ID must be rejected');
        // 2. First-time user login sets mustChangePassword = true
        const internLogin = await request(baseUrl, 'POST', '/api/auth/login', {
            body: { username: 'NXT-2026-01140', password: 'NXT-2026-01140' },
        });
        assert_1.default.strictEqual(internLogin.status, 200);
        assert_1.default.strictEqual(internLogin.data.user.mustChangePassword, true);
        const internCookie = extractCookie(internLogin.setCookie);
        // Cannot set password equal to Application ID
        const samePass = await request(baseUrl, 'POST', '/api/auth/change-password', {
            cookie: internCookie,
            body: { currentPassword: 'NXT-2026-01140', newPassword: 'NXT-2026-01140' },
        });
        assert_1.default.strictEqual(samePass.status, 400);
        // Weak password must be rejected
        const weakPass = await request(baseUrl, 'POST', '/api/auth/change-password', {
            cookie: internCookie,
            body: { currentPassword: 'NXT-2026-01140', newPassword: 'weak' },
        });
        assert_1.default.strictEqual(weakPass.status, 400);
        // Valid password change clears mustChangePassword & rotates tokenVersion
        const goodPass = await request(baseUrl, 'POST', '/api/auth/change-password', {
            cookie: internCookie,
            body: { currentPassword: 'NXT-2026-01140', newPassword: 'NewSecurePassword!2026' },
        });
        assert_1.default.strictEqual(goodPass.status, 200);
        assert_1.default.strictEqual(goodPass.data.mustChangePassword, false);
        // Old cookie before password change must be invalidated by tokenVersion
        const oldSessionRes = await request(baseUrl, 'GET', '/api/auth/me', {
            cookie: internCookie,
        });
        assert_1.default.strictEqual(oldSessionRes.status, 401, 'Old session must be revoked on password change');
        const freshInternCookie = extractCookie(goodPass.setCookie);
        // 2b. TOTP 2FA setup, enable, and 2-step login verification
        const setup2fa = await request(baseUrl, 'POST', '/api/auth/2fa/setup', {
            cookie: freshInternCookie,
        });
        assert_1.default.strictEqual(setup2fa.status, 200);
        const secret = setup2fa.data.secret;
        const validCode = (0, totpService_1.generateTotpCode)(secret);
        const enable2fa = await request(baseUrl, 'POST', '/api/auth/2fa/enable', {
            cookie: freshInternCookie,
            body: { code: validCode },
        });
        assert_1.default.strictEqual(enable2fa.status, 200);
        const mfaLogin = await request(baseUrl, 'POST', '/api/auth/login', {
            body: { username: 'NXT-2026-01140', password: 'NewSecurePassword!2026' },
        });
        assert_1.default.strictEqual(mfaLogin.status, 200);
        assert_1.default.strictEqual(mfaLogin.data.requires2FA, true);
        const verifyMfa = await request(baseUrl, 'POST', '/api/auth/verify-2fa', {
            body: { mfaToken: mfaLogin.data.mfaToken, code: (0, totpService_1.generateTotpCode)(secret) },
        });
        assert_1.default.strictEqual(verifyMfa.status, 200);
        const mfaVerifiedCookie = extractCookie(verifyMfa.setCookie);
        // 2c. Account lockout after 4 consecutive failed attempts
        for (let i = 0; i < 4; i += 1) {
            await request(baseUrl, 'POST', '/api/auth/login', {
                body: { username: 'NXT-2026-01143', password: 'WrongPassword!123' },
            });
        }
        const lockedRes = await request(baseUrl, 'POST', '/api/auth/login', {
            body: { username: 'NXT-2026-01143', password: 'NXT-2026-01143' },
        });
        assert_1.default.strictEqual(lockedRes.status, 423, 'Account must be locked after 4 failed attempts');
        // 3. Intern cannot access admin endpoints
        const internAdminAttempt = await request(baseUrl, 'GET', '/api/admin/interns', {
            cookie: mfaVerifiedCookie,
        });
        assert_1.default.strictEqual(internAdminAttempt.status, 403, 'Intern must not access admin endpoints');
        // 3b. Certificate options are locked until Project Manager team approves Steps 1-4
        const lockedPrefAttempt = await request(baseUrl, 'PUT', '/api/intern/certificate-preference', {
            cookie: mfaVerifiedCookie,
            body: {
                format: 'DIGITAL',
                nameOnCertificate: 'Eden Sahlie',
                preferredDeliveryEmail: 'edensahlie19@gmail.com',
            },
        });
        assert_1.default.strictEqual(lockedPrefAttempt.status, 403, 'Certificate preference must be locked before project approval');
        // Submit Steps 3-4 for NXT-2026-01140
        const projSubmit = await request(baseUrl, 'POST', '/api/intern/project-submission', {
            cookie: mfaVerifiedCookie,
            body: {
                githubRepoUrl: 'https://github.com/Eden1916/nexora-commerce-eden-sahlie',
                documentationUrl: 'https://docs.nexoratech.software/commerce',
                descriptionOfWork: 'Completed Nexora E-Commerce storefront and API integration.',
            },
        });
        assert_1.default.strictEqual(projSubmit.status, 200);
        const submittedProjId = projSubmit.data.projectSubmission.id;
        // Still locked while under review (not yet approved)
        const stillLockedAttempt = await request(baseUrl, 'PUT', '/api/intern/certificate-preference', {
            cookie: mfaVerifiedCookie,
            body: {
                format: 'DIGITAL',
                nameOnCertificate: 'Eden Sahlie',
                preferredDeliveryEmail: 'edensahlie19@gmail.com',
            },
        });
        assert_1.default.strictEqual(stillLockedAttempt.status, 403, 'Certificate preference must stay locked while under review');
        // Single Admin (sysadmin) approves project -> unlocks certificate options
        const adminLogin = await request(baseUrl, 'POST', '/api/auth/login', {
            body: { username: 'sysadmin', password: 'Admin@2026!' },
        });
        assert_1.default.strictEqual(adminLogin.status, 200);
        const adminCookie = extractCookie(adminLogin.setCookie);
        const approveProj = await request(baseUrl, 'POST', `/api/admin/projects/submissions/${submittedProjId}/review`, {
            cookie: adminCookie,
            body: { decision: 'APPROVED', comments: 'Approved by Project Manager team.' },
        });
        assert_1.default.strictEqual(approveProj.status, 200);
        const unlockedPref = await request(baseUrl, 'PUT', '/api/intern/certificate-preference', {
            cookie: mfaVerifiedCookie,
            body: {
                format: 'DIGITAL',
                nameOnCertificate: 'Eden Sahlie',
                preferredDeliveryEmail: 'edensahlie19@gmail.com',
            },
        });
        assert_1.default.strictEqual(unlockedPref.status, 200, 'Certificate preference should unlock after project approval');
        // 4. Invalid file cannot be uploaded as payment receipt
        const badForm = new FormData();
        badForm.append('certificateFormat', 'DIGITAL');
        badForm.append('paymentMethod', 'Bank Transfer');
        badForm.append('transactionReference', 'TXN-BAD-001');
        badForm.append('paymentDate', '2026-12-10');
        badForm.append('receipt', new Blob(['#!/bin/sh\necho bad'], { type: 'text/plain' }), 'malicious.sh');
        const badUpload = await request(baseUrl, 'POST', '/api/intern/payment', {
            cookie: mfaVerifiedCookie,
            formData: badForm,
        });
        assert_1.default.strictEqual(badUpload.status, 400, 'Invalid receipt file type must be rejected');
        // 5. Valid receipt upload does NOT auto-verify payment
        const goodForm = new FormData();
        goodForm.append('certificateFormat', 'DIGITAL');
        goodForm.append('paymentMethod', 'Bank Transfer');
        goodForm.append('transactionReference', 'TXN-VALID-001');
        goodForm.append('paymentDate', '2026-12-10');
        goodForm.append('receipt', new Blob([Buffer.from([0x89, 0x50, 0x4e, 0x47])], { type: 'image/png' }), 'receipt.png');
        const goodUpload = await request(baseUrl, 'POST', '/api/intern/payment', {
            cookie: mfaVerifiedCookie,
            formData: goodForm,
        });
        assert_1.default.strictEqual(goodUpload.status, 200);
        assert_1.default.strictEqual(goodUpload.data.payment.status, 'PAYMENT_SUBMITTED');
        // 6. Intern cannot approve projects or verify payments (RBAC enforcement)
        const internProjectReview = await request(baseUrl, 'POST', '/api/admin/projects/submissions/1/review', {
            cookie: mfaVerifiedCookie,
            body: { decision: 'APPROVED', comments: 'Attempted unauthorized review' },
        });
        assert_1.default.strictEqual(internProjectReview.status, 403);
        // 7. Intern cannot verify payments; single admin can verify payment
        const internPaymentVerify = await request(baseUrl, 'POST', '/api/admin/payments/1/verify', {
            cookie: mfaVerifiedCookie,
            body: { decision: 'VERIFIED' },
        });
        assert_1.default.strictEqual(internPaymentVerify.status, 403);
        const adminPaymentVerify = await request(baseUrl, 'POST', '/api/admin/payments/1/verify', {
            cookie: adminCookie,
            body: { decision: 'VERIFIED' },
        });
        assert_1.default.strictEqual(adminPaymentVerify.status, 200);
        // 8. Public certificate verification works & never exposes private fields
        const verifyRes = await request(baseUrl, 'GET', '/api/public/verify/NXT-CERT-2026-0001');
        assert_1.default.strictEqual(verifyRes.status, 200);
        assert_1.default.strictEqual(verifyRes.data.verified, true);
        const cert = verifyRes.data.certificate;
        assert_1.default.strictEqual(cert.certificateNumber, 'NXT-CERT-2026-0001');
        assert_1.default.strictEqual(cert.recipientName, 'Cherenet Degefe');
        assert_1.default.strictEqual(cert.email, undefined, 'Public verify must never expose email');
        assert_1.default.strictEqual(cert.contactNumber, undefined, 'Public verify must never expose contactNumber');
        console.log('ALL 8 BACKEND SECURITY & WORKFLOW TESTS PASSED!');
    }
    finally {
        server.close();
        await testSeq.close();
        if (fs_1.default.existsSync(TEST_DB_PATH))
            fs_1.default.unlinkSync(TEST_DB_PATH);
    }
}
runTests().catch((err) => {
    console.error('Test suite failed:', err);
    process.exit(1);
});
