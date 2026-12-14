"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.evaluateCertificateEligibility = evaluateCertificateEligibility;
exports.generateUniqueCertificateNumber = generateUniqueCertificateNumber;
const models_1 = require("../models");
async function evaluateCertificateEligibility(internId) {
    const intern = await models_1.Intern.findByPk(internId);
    if (!intern) {
        throw new Error('Intern not found');
    }
    const assignment = await models_1.InternAssignment.findOne({ where: { internId } });
    const questionnaire = await models_1.Questionnaire.findOne({
        where: { internId, isCurrent: true },
        order: [['version', 'DESC']],
    });
    const projectSubmission = await models_1.ProjectSubmission.findOne({
        where: { internId },
        order: [['createdAt', 'DESC']],
    });
    const preference = await models_1.CertificatePreference.findOne({ where: { internId } });
    const verifiedPayment = await models_1.Payment.findOne({
        where: { internId, status: 'VERIFIED' },
        order: [['submittedAt', 'DESC']],
    });
    const personalInfoValidated = Boolean(intern.fullName && intern.email && intern.applicationId && intern.personalInfoVerified);
    const internshipInfoConfirmed = Boolean(intern.departmentId && intern.position && intern.startDate && intern.endDate && assignment);
    const questionnaireSubmitted = Boolean(questionnaire &&
        ['SUBMITTED', 'RESUBMITTED', 'APPROVED'].includes(questionnaire.status) &&
        questionnaire.declarationAccepted);
    const projectApproved = Boolean(projectSubmission && projectSubmission.evaluationStatus === 'APPROVED');
    const certificatePreferenceSelected = Boolean(preference);
    const paymentVerified = Boolean(preference && (preference.feeAmount === 0 || verifiedPayment !== null));
    const missingRequirements = [];
    if (!personalInfoValidated)
        missingRequirements.push('Personal information validation');
    if (!internshipInfoConfirmed)
        missingRequirements.push('Internship assignment confirmation');
    if (!questionnaireSubmitted)
        missingRequirements.push('Final completion questionnaire submission');
    if (!projectApproved)
        missingRequirements.push('Technical project approval');
    if (!certificatePreferenceSelected)
        missingRequirements.push('Certificate format preference');
    if (!paymentVerified)
        missingRequirements.push('Finance payment verification');
    const eligible = missingRequirements.length === 0;
    // Sync certificate record if not already approved/generated/issued
    const existingCert = await models_1.Certificate.findOne({ where: { internId } });
    if (existingCert) {
        if (existingCert.status === 'NOT_ELIGIBLE' && eligible) {
            await existingCert.update({ status: 'PENDING_APPROVAL' });
        }
        else if (existingCert.status === 'PENDING_APPROVAL' && !eligible) {
            await existingCert.update({ status: 'NOT_ELIGIBLE' });
        }
    }
    else if (eligible && preference) {
        const certNumber = await generateUniqueCertificateNumber();
        await models_1.Certificate.create({
            internId,
            certificateNumber: certNumber,
            certificateType: preference.format,
            recipientName: preference.nameOnCertificate,
            status: 'PENDING_APPROVAL',
        });
    }
    return {
        eligible,
        conditions: {
            personalInfoValidated,
            internshipInfoConfirmed,
            questionnaireSubmitted,
            projectApproved,
            paymentVerified,
            certificatePreferenceSelected,
        },
        missingRequirements,
    };
}
async function generateUniqueCertificateNumber() {
    const year = new Date().getFullYear();
    const count = await models_1.Certificate.count();
    let seq = count + 1;
    while (true) {
        const candidate = `NXT-CERT-${year}-${String(seq).padStart(4, '0')}`;
        const exists = await models_1.Certificate.findOne({ where: { certificateNumber: candidate } });
        if (!exists)
            return candidate;
        seq += 1;
    }
}
