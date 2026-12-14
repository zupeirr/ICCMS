"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const models_1 = require("../models");
const router = (0, express_1.Router)();
// Public certificate verification endpoint: strictly exposes only limited public fields
router.get('/verify/:certificateNumber', async (req, res) => {
    try {
        const certNumber = String(req.params.certificateNumber || '').trim().toUpperCase();
        if (!certNumber) {
            res.status(400).json({ error: 'Certificate identification number is required' });
            return;
        }
        const certificate = await models_1.Certificate.findOne({
            where: { certificateNumber: certNumber },
            attributes: [
                'certificateNumber',
                'recipientName',
                'certificateType',
                'issuedAt',
                'status',
            ],
        });
        if (!certificate || !['GENERATED', 'ISSUED', 'APPROVED'].includes(certificate.status)) {
            res.status(404).json({
                verified: false,
                error: 'No valid issued certificate found for this identification number.',
            });
            return;
        }
        res.json({
            verified: certificate.status === 'ISSUED' || certificate.status === 'GENERATED',
            certificate: {
                certificateNumber: certificate.certificateNumber,
                recipientName: certificate.recipientName,
                certificateType: certificate.certificateType,
                issuanceDate: certificate.issuedAt || null,
                verificationStatus: certificate.status === 'ISSUED' ? 'VALID & ISSUED' : certificate.status,
            },
        });
    }
    catch (err) {
        console.error('Public verify error:', err);
        res.status(500).json({ error: 'Unable to verify certificate at this time' });
    }
});
exports.default = router;
