"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getCertificateFees = getCertificateFees;
exports.getFeeForFormat = getFeeForFormat;
exports.getPaymentInstructions = getPaymentInstructions;
const models_1 = require("../models");
const DEFAULT_FEES = {
    DIGITAL: 25,
    PRINTED: 45,
    DIGITAL_AND_PRINTED: 60,
};
const DEFAULT_PAYMENT_INSTRUCTIONS = 'Please transfer the exact certificate processing fee to Nexora Technologies Bank Account (Bank: Nexora Commercial Bank, Account Name: Nexora Technologies Ltd, Account Number: 1004589201, Branch: Main Corporate Branch) or via Mobile Money (Merchant ID: NEXORA-CERT). Include your Application ID in the payment reference and upload a clear receipt screenshot or PDF (max 5 MB).';
async function getCertificateFees() {
    const row = await models_1.SystemConfig.findOne({ where: { key: 'certificate_fees' } });
    if (!row)
        return DEFAULT_FEES;
    try {
        const parsed = JSON.parse(row.value);
        return {
            DIGITAL: Number(parsed.DIGITAL ?? DEFAULT_FEES.DIGITAL),
            PRINTED: Number(parsed.PRINTED ?? DEFAULT_FEES.PRINTED),
            DIGITAL_AND_PRINTED: Number(parsed.DIGITAL_AND_PRINTED ?? DEFAULT_FEES.DIGITAL_AND_PRINTED),
        };
    }
    catch {
        return DEFAULT_FEES;
    }
}
async function getFeeForFormat(format) {
    const fees = await getCertificateFees();
    return fees[format];
}
async function getPaymentInstructions() {
    const row = await models_1.SystemConfig.findOne({ where: { key: 'payment_instructions' } });
    return row ? row.value : DEFAULT_PAYMENT_INSTRUCTIONS;
}
