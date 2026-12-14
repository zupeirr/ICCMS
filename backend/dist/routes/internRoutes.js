"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const fs_1 = __importDefault(require("fs"));
const crypto_1 = __importDefault(require("crypto"));
const express_1 = require("express");
const zod_1 = require("zod");
const models_1 = require("../models");
const auth_1 = require("../middleware/auth");
const upload_1 = require("../middleware/upload");
const auditService_1 = require("../services/auditService");
const configService_1 = require("../services/configService");
const eligibilityService_1 = require("../services/eligibilityService");
const notificationService_1 = require("../services/notificationService");
const router = (0, express_1.Router)();
router.use(auth_1.requireAuth, (0, auth_1.requireRole)('INTERN'));
async function getInternForRequest(req) {
    const intern = await models_1.Intern.findOne({ where: { userId: req.user.userId } });
    if (!intern) {
        throw new Error('Intern record not found');
    }
    return intern;
}
async function isProjectApprovedForIntern(internId) {
    const submission = await models_1.ProjectSubmission.findOne({
        where: { internId },
        order: [['createdAt', 'DESC']],
    });
    return Boolean(submission && submission.evaluationStatus === 'APPROVED');
}
router.get('/dashboard', async (req, res) => {
    try {
        const intern = await models_1.Intern.findOne({
            where: { userId: req.user.userId },
            include: [{ model: models_1.Department, as: 'department' }],
        });
        if (!intern) {
            res.status(404).json({ error: 'Intern profile not found' });
            return;
        }
        const assignment = await models_1.InternAssignment.findOne({
            where: { internId: intern.id },
            include: [{ model: models_1.Project, as: 'project' }],
            order: [['assignedAt', 'DESC']],
        });
        const questionnaire = await models_1.Questionnaire.findOne({
            where: { internId: intern.id, isCurrent: true },
            order: [['version', 'DESC']],
        });
        const projectSubmission = await models_1.ProjectSubmission.findOne({
            where: { internId: intern.id },
            include: [
                {
                    model: models_1.ProjectReview,
                    as: 'reviews',
                    include: [{ model: models_1.User, as: 'reviewer', attributes: ['id', 'fullName', 'role'] }],
                },
            ],
            order: [['createdAt', 'DESC']],
        });
        const certificatePreference = await models_1.CertificatePreference.findOne({
            where: { internId: intern.id },
        });
        const payments = await models_1.Payment.findAll({
            where: { internId: intern.id },
            include: [{ model: models_1.PaymentReceipt, as: 'receipts' }],
            order: [['submittedAt', 'DESC']],
        });
        const latestPayment = payments[0] || null;
        const correctionRequests = await models_1.PersonalInfoCorrectionRequest.findAll({
            where: { internId: intern.id },
            order: [['createdAt', 'DESC']],
        });
        const feedback = await models_1.Feedback.findOne({ where: { internId: intern.id } });
        const certificate = await models_1.Certificate.findOne({ where: { internId: intern.id } });
        const eligibility = await (0, eligibilityService_1.evaluateCertificateEligibility)(intern.id);
        const fees = await (0, configService_1.getCertificateFees)();
        const paymentInstructions = await (0, configService_1.getPaymentInstructions)();
        const notifications = await models_1.Notification.findAll({
            where: { userId: req.user.userId },
            order: [['createdAt', 'DESC']],
            limit: 20,
        });
        res.json({
            intern,
            assignment,
            questionnaire,
            projectSubmission,
            certificatePreference,
            payment: latestPayment,
            payments,
            correctionRequests,
            feedback,
            certificate,
            eligibility,
            config: {
                fees,
                paymentInstructions,
            },
            notifications,
        });
    }
    catch (err) {
        console.error('Intern dashboard error:', err);
        res.status(500).json({ error: 'Failed to load intern dashboard' });
    }
});
const personalInfoSchema = zod_1.z.object({
    fullName: zod_1.z.string().trim().min(2, 'Full legal name must be at least 2 characters').max(150),
    email: zod_1.z.string().trim().email('Please enter a valid email address'),
    contactNumber: zod_1.z.string().trim().min(3, 'Phone number is required').max(50),
    country: zod_1.z.string().trim().min(2, 'Country is required').max(100),
    city: zod_1.z.string().trim().min(2, 'City is required').max(100),
    university: zod_1.z.string().trim().min(2, 'University / Institution is required').max(150),
    fieldOfStudy: zod_1.z.string().trim().min(2, 'Field of study is required').max(150),
    linkedinProfile: zod_1.z.string().trim().max(255).optional().or(zod_1.z.literal('')),
    githubProfile: zod_1.z.string().trim().max(255).optional().or(zod_1.z.literal('')),
});
router.put('/personal-info', async (req, res) => {
    try {
        const parsed = personalInfoSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid personal info' });
            return;
        }
        const intern = await getInternForRequest(req);
        const user = await models_1.User.findByPk(req.user.userId);
        if (user && parsed.data.email !== user.email) {
            const existingUser = await models_1.User.findOne({ where: { email: parsed.data.email } });
            if (existingUser && existingUser.id !== user.id) {
                res.status(409).json({ error: 'Email address is already in use by another account' });
                return;
            }
        }
        await intern.update({
            fullName: parsed.data.fullName,
            email: parsed.data.email,
            contactNumber: parsed.data.contactNumber,
            country: parsed.data.country,
            city: parsed.data.city,
            university: parsed.data.university,
            fieldOfStudy: parsed.data.fieldOfStudy,
            linkedinProfile: parsed.data.linkedinProfile || null,
            githubProfile: parsed.data.githubProfile || null,
        });
        if (user) {
            await user.update({
                fullName: parsed.data.fullName,
                email: parsed.data.email,
            });
        }
        await (0, auditService_1.recordAuditLog)({
            actorUserId: req.user.userId,
            action: 'INTERN_PERSONAL_INFO_UPDATED',
            entityType: 'Intern',
            entityId: intern.id,
            ipAddress: req.ip,
        });
        res.json({ intern });
    }
    catch (err) {
        console.error('Personal info update error:', err);
        res.status(500).json({ error: 'Failed to update personal information' });
    }
});
// Module 1: Confirm read-only personal info & submit HR correction request
router.post('/confirm-personal-info', async (req, res) => {
    const intern = await getInternForRequest(req);
    await intern.update({ personalInfoConfirmed: true });
    res.json({ intern });
});
const correctionReqSchema = zod_1.z.object({
    requestedFullName: zod_1.z.string().trim().max(150).optional().or(zod_1.z.literal('')),
    requestedEmail: zod_1.z.string().trim().email().optional().or(zod_1.z.literal('')),
    requestedContactNumber: zod_1.z.string().trim().max(50).optional().or(zod_1.z.literal('')),
    requestedLinkedinProfile: zod_1.z.string().trim().max(255).optional().or(zod_1.z.literal('')),
    reason: zod_1.z.string().trim().min(5, 'Please explain why a correction is needed'),
});
router.post('/personal-info-correction', async (req, res) => {
    try {
        const parsed = correctionReqSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid correction request' });
            return;
        }
        const intern = await getInternForRequest(req);
        const reqRecord = await models_1.PersonalInfoCorrectionRequest.create({
            internId: intern.id,
            requestedFullName: parsed.data.requestedFullName || null,
            requestedEmail: parsed.data.requestedEmail || null,
            requestedContactNumber: parsed.data.requestedContactNumber || null,
            requestedLinkedinProfile: parsed.data.requestedLinkedinProfile || null,
            reason: parsed.data.reason,
            status: 'PENDING',
        });
        await (0, auditService_1.recordAuditLog)({
            actorUserId: req.user.userId,
            action: 'PERSONAL_INFO_CORRECTION_REQUESTED',
            entityType: 'PersonalInfoCorrectionRequest',
            entityId: reqRecord.id,
            ipAddress: req.ip,
        });
        await (0, notificationService_1.notifyRoles)({
            roles: ['HR_ADMIN', 'SYSTEM_ADMIN'],
            title: 'Personal Info Correction Request',
            message: `${intern.fullName} (${intern.applicationId}) requested a personal information correction.`,
            type: 'INFO',
        });
        res.status(201).json({ correctionRequest: reqRecord });
    }
    catch (err) {
        console.error('Correction request error:', err);
        res.status(500).json({ error: 'Failed to submit correction request' });
    }
});
// Module 2: Confirm official assignment info
router.post('/confirm-assignment', async (req, res) => {
    const intern = await getInternForRequest(req);
    await intern.update({ assignmentConfirmed: true });
    res.json({ intern });
});
const questionnaireDraftSchema = zod_1.z.object({
    projectCompletionStatus: zod_1.z.enum(['FULLY_COMPLETED', 'PARTIALLY_COMPLETED', 'NOT_COMPLETED']),
    featuresImplemented: zod_1.z.enum(['YES', 'PARTIALLY', 'NO']).optional(),
    databaseDesignCompleted: zod_1.z.enum(['YES', 'NO', 'NA']).optional(),
    backendDevCompleted: zod_1.z.enum(['YES', 'NO', 'NA']).optional(),
    frontendDevCompleted: zod_1.z.enum(['YES', 'NO', 'NA']).optional(),
    testingConducted: zod_1.z.boolean().optional(),
    documentationPrepared: zod_1.z.boolean().optional(),
    requirementsCompleted: zod_1.z.boolean(),
    githubSubmitted: zod_1.z.boolean(),
    repositoryAccessible: zod_1.z.boolean(),
    documentationSubmitted: zod_1.z.boolean(),
    finalPresentationCompleted: zod_1.z.boolean(),
    supervisorReviewed: zod_1.z.boolean(),
    technicalSkillsGained: zod_1.z.string().trim().max(3000).optional(),
    challengesFaced: zod_1.z.string().trim().max(3000).optional(),
    improvementsSuggested: zod_1.z.string().trim().max(3000).optional(),
    declarationAccepted: zod_1.z.boolean().optional(),
    responses: zod_1.z.record(zod_1.z.unknown()).optional(),
});
router.post('/questionnaire/draft', async (req, res) => {
    try {
        const parsed = questionnaireDraftSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid questionnaire data' });
            return;
        }
        const intern = await getInternForRequest(req);
        let questionnaire = await models_1.Questionnaire.findOne({
            where: { internId: intern.id, isCurrent: true },
            order: [['version', 'DESC']],
        });
        if (questionnaire && !['DRAFT', 'CORRECTION_REQUIRED'].includes(questionnaire.status)) {
            res.status(400).json({
                error: 'Your questionnaire has already been submitted and cannot be edited unless reopened for corrections.',
            });
            return;
        }
        const { responses, ...rest } = parsed.data;
        const payload = {
            ...rest,
            ...(responses !== undefined ? { responsesJson: JSON.stringify(responses) } : {}),
        };
        if (!questionnaire) {
            questionnaire = await models_1.Questionnaire.create({
                internId: intern.id,
                version: 1,
                isCurrent: true,
                status: 'DRAFT',
                ...payload,
            });
        }
        else {
            await questionnaire.update(payload);
        }
        res.json({ questionnaire });
    }
    catch (err) {
        console.error('Save draft error:', err);
        res.status(500).json({ error: 'Failed to save questionnaire draft' });
    }
});
const projectSubmissionSchema = zod_1.z.object({
    projectTitle: zod_1.z.string().trim().max(200).optional(),
    technologiesUsed: zod_1.z.string().trim().max(500).optional(),
    completedModules: zod_1.z.string().trim().max(3000).optional(),
    remainingTasks: zod_1.z.string().trim().max(3000).optional(),
    githubRepoUrl: zod_1.z.string().trim().url('Please enter a valid GitHub Repository URL'),
    documentationUrl: zod_1.z.string().trim().url('Please enter a valid Project Documentation URL').optional().or(zod_1.z.literal('')),
    apiDocsUrl: zod_1.z.string().trim().url('Please enter a valid API Docs URL').optional().or(zod_1.z.literal('')),
    demoVideoUrl: zod_1.z.string().trim().url('Please enter a valid Demonstration Video URL').optional().or(zod_1.z.literal('')),
    finalSubmissionUrl: zod_1.z.string().trim().url('Please enter a valid Final Submission URL').optional().or(zod_1.z.literal('')),
    descriptionOfWork: zod_1.z.string().trim().min(20, 'Please describe your completed work (at least 20 characters)'),
});
router.post('/project-submission', upload_1.uploadProjectDeliverables, async (req, res) => {
    try {
        const parsed = projectSubmissionSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid project submission' });
            return;
        }
        const intern = await getInternForRequest(req);
        const questionnaire = await models_1.Questionnaire.findOne({
            where: { internId: intern.id, isCurrent: true },
            order: [['version', 'DESC']],
        });
        const existing = await models_1.ProjectSubmission.findOne({
            where: { internId: intern.id },
            order: [['createdAt', 'DESC']],
        });
        const files = (req.files || {});
        const pickFile = (key) => files[key]?.[0];
        const docFile = pickFile('documentationFile');
        const erdFile = pickFile('erdFile');
        const reportFile = pickFile('finalReportFile');
        const presFile = pickFile('presentationFile');
        const supFile = pickFile('supportingDoc');
        const payload = {
            questionnaireId: questionnaire?.id ?? existing?.questionnaireId ?? null,
            projectTitle: parsed.data.projectTitle || null,
            technologiesUsed: parsed.data.technologiesUsed || null,
            completedModules: parsed.data.completedModules || null,
            remainingTasks: parsed.data.remainingTasks || null,
            githubRepoUrl: parsed.data.githubRepoUrl,
            documentationUrl: parsed.data.documentationUrl || '',
            apiDocsUrl: parsed.data.apiDocsUrl || null,
            demoVideoUrl: parsed.data.demoVideoUrl || null,
            finalSubmissionUrl: parsed.data.finalSubmissionUrl || null,
            descriptionOfWork: parsed.data.descriptionOfWork,
            documentationFilePath: docFile ? docFile.path : existing?.documentationFilePath ?? null,
            documentationFileName: docFile ? docFile.originalname : existing?.documentationFileName ?? null,
            erdFilePath: erdFile ? erdFile.path : existing?.erdFilePath ?? null,
            erdFileName: erdFile ? erdFile.originalname : existing?.erdFileName ?? null,
            finalReportPath: reportFile ? reportFile.path : existing?.finalReportPath ?? null,
            finalReportName: reportFile ? reportFile.originalname : existing?.finalReportName ?? null,
            presentationPath: presFile ? presFile.path : existing?.presentationPath ?? null,
            presentationName: presFile ? presFile.originalname : existing?.presentationName ?? null,
            supportingDocPath: supFile ? supFile.path : existing?.supportingDocPath ?? null,
            supportingDocName: supFile ? supFile.originalname : existing?.supportingDocName ?? null,
            evaluationStatus: existing && ['CORRECTION_REQUIRED', 'RESUBMITTED'].includes(existing.evaluationStatus)
                ? 'RESUBMITTED'
                : 'SUBMITTED',
            submittedAt: new Date(),
        };
        let submission;
        if (existing && ['NOT_SUBMITTED', 'SUBMITTED', 'CORRECTION_REQUIRED', 'RESUBMITTED', 'REJECTED'].includes(existing.evaluationStatus)) {
            await existing.update(payload);
            submission = existing;
        }
        else if (!existing) {
            submission = await models_1.ProjectSubmission.create({
                internId: intern.id,
                ...payload,
            });
        }
        else {
            res.status(400).json({ error: 'Project submission is currently under evaluation or already approved.' });
            return;
        }
        await (0, auditService_1.recordAuditLog)({
            actorUserId: req.user.userId,
            action: 'PROJECT_SUBMITTED',
            entityType: 'ProjectSubmission',
            entityId: submission.id,
            ipAddress: req.ip,
        });
        await (0, notificationService_1.notifyRoles)({
            roles: ['PROJECT_REVIEWER', 'HR_ADMIN'],
            title: 'New Project Submission',
            message: `${intern.fullName} (${intern.applicationId}) submitted project deliverables for technical review.`,
            type: 'INFO',
        });
        res.json({ projectSubmission: submission });
    }
    catch (err) {
        console.error('Project submission error:', err);
        res.status(500).json({ error: 'Failed to submit project deliverables' });
    }
});
const preferenceSchema = zod_1.z.object({
    format: zod_1.z.enum(['DIGITAL', 'PRINTED', 'DIGITAL_AND_PRINTED']),
    nameOnCertificate: zod_1.z.string().trim().min(2).max(150),
    preferredDeliveryEmail: zod_1.z.string().trim().email(),
    linkedinProfile: zod_1.z.string().trim().max(255).optional().or(zod_1.z.literal('')),
});
router.put('/certificate-preference', async (req, res) => {
    try {
        const parsed = preferenceSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid certificate preference' });
            return;
        }
        const intern = await getInternForRequest(req);
        if (!(await isProjectApprovedForIntern(intern.id))) {
            res.status(403).json({
                error: 'Certificate options are locked until your submitted project is approved by the Project Manager team.',
            });
            return;
        }
        const feeAmount = await (0, configService_1.getFeeForFormat)(parsed.data.format);
        let pref = await models_1.CertificatePreference.findOne({ where: { internId: intern.id } });
        if (pref) {
            await pref.update({
                format: parsed.data.format,
                nameOnCertificate: parsed.data.nameOnCertificate,
                preferredDeliveryEmail: parsed.data.preferredDeliveryEmail,
                linkedinProfile: parsed.data.linkedinProfile || null,
                feeAmount,
            });
        }
        else {
            pref = await models_1.CertificatePreference.create({
                internId: intern.id,
                format: parsed.data.format,
                nameOnCertificate: parsed.data.nameOnCertificate,
                preferredDeliveryEmail: parsed.data.preferredDeliveryEmail,
                linkedinProfile: parsed.data.linkedinProfile || null,
                feeAmount,
            });
        }
        await (0, auditService_1.recordAuditLog)({
            actorUserId: req.user.userId,
            action: 'CERTIFICATE_PREFERENCE_SAVED',
            entityType: 'CertificatePreference',
            entityId: pref.id,
            details: { format: pref.format, feeAmount },
            ipAddress: req.ip,
        });
        res.json({ certificatePreference: pref });
    }
    catch (err) {
        console.error('Certificate preference error:', err);
        res.status(500).json({ error: 'Failed to save certificate preferences' });
    }
});
const paymentSchema = zod_1.z.object({
    certificateFormat: zod_1.z.enum(['DIGITAL', 'PRINTED', 'DIGITAL_AND_PRINTED']),
    paymentMethod: zod_1.z.string().trim().min(2).max(80),
    transactionReference: zod_1.z.string().trim().min(3).max(120),
    paymentDate: zod_1.z.string().trim().min(4).max(30),
    remarks: zod_1.z.string().trim().max(500).optional(),
});
router.post('/payment', upload_1.uploadPaymentReceipt.single('receipt'), async (req, res) => {
    try {
        if (!req.file) {
            res.status(400).json({ error: 'Payment receipt file (JPG, JPEG, PNG, or PDF) is required.' });
            return;
        }
        const parsed = paymentSchema.safeParse(req.body);
        if (!parsed.success) {
            fs_1.default.unlink(req.file.path, () => { });
            res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid payment details' });
            return;
        }
        const intern = await getInternForRequest(req);
        if (!(await isProjectApprovedForIntern(intern.id))) {
            fs_1.default.unlink(req.file.path, () => { });
            res.status(403).json({
                error: 'Certificate payment is locked until your submitted project is approved by the Project Manager team.',
            });
            return;
        }
        const preference = await models_1.CertificatePreference.findOne({ where: { internId: intern.id } });
        const expectedAmount = await (0, configService_1.getFeeForFormat)(parsed.data.certificateFormat);
        // Always start as PAYMENT_SUBMITTED — never auto-verified
        const payment = await models_1.Payment.create({
            internId: intern.id,
            certificatePreferenceId: preference?.id ?? null,
            certificateFormat: parsed.data.certificateFormat,
            expectedAmount,
            paymentMethod: parsed.data.paymentMethod,
            transactionReference: parsed.data.transactionReference,
            paymentDate: parsed.data.paymentDate,
            remarks: parsed.data.remarks || null,
            status: 'PAYMENT_SUBMITTED',
            submittedAt: new Date(),
        });
        const receipt = await models_1.PaymentReceipt.create({
            paymentId: payment.id,
            originalFilename: req.file.originalname,
            storedFilename: req.file.filename,
            mimeType: req.file.mimetype,
            fileSize: req.file.size,
            storagePath: req.file.path,
            uploadedAt: new Date(),
        });
        await (0, auditService_1.recordAuditLog)({
            actorUserId: req.user.userId,
            action: 'PAYMENT_SUBMITTED',
            entityType: 'Payment',
            entityId: payment.id,
            details: {
                transactionReference: payment.transactionReference,
                expectedAmount,
                receiptId: receipt.id,
            },
            ipAddress: req.ip,
        });
        await (0, notificationService_1.notifyUser)({
            userId: req.user.userId,
            title: 'Payment Receipt Received',
            message: `Your payment receipt (Ref: ${payment.transactionReference}) has been uploaded and is pending Finance verification.`,
            type: 'INFO',
        });
        await (0, notificationService_1.notifyRoles)({
            roles: ['FINANCE_ADMIN'],
            title: 'Pending Payment Verification',
            message: `${intern.fullName} (${intern.applicationId}) uploaded a payment receipt (${payment.transactionReference}) for verification.`,
            type: 'INFO',
        });
        res.json({ payment, receipt });
    }
    catch (err) {
        console.error('Payment submission error:', err);
        res.status(500).json({ error: 'Failed to submit payment evidence' });
    }
});
const feedbackSchema = zod_1.z.object({
    overallExperience: zod_1.z.number().int().min(1).max(5).optional(),
    projectRelevance: zod_1.z.number().int().min(1).max(5).optional(),
    technicalGuidance: zod_1.z.number().int().min(1).max(5).optional(),
    communicationSupport: zod_1.z.number().int().min(1).max(5).optional(),
    programmeOrganization: zod_1.z.number().int().min(1).max(5).optional(),
    supervisionQuality: zod_1.z.number().int().min(1).max(5).optional(),
    requirementClarity: zod_1.z.number().int().min(1).max(5).optional(),
    mostValuableExperience: zod_1.z.string().trim().max(2000).optional(),
    technicalChallenges: zod_1.z.string().trim().max(2000).optional(),
    skillsDeveloped: zod_1.z.string().trim().max(2000).optional(),
    recommendations: zod_1.z.string().trim().max(2000).optional(),
    wouldRecommend: zod_1.z.boolean().optional(),
    recommendReason: zod_1.z.string().trim().max(2000).optional(),
});
router.put('/feedback', async (req, res) => {
    try {
        const parsed = feedbackSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid feedback data' });
            return;
        }
        const intern = await getInternForRequest(req);
        let feedback = await models_1.Feedback.findOne({ where: { internId: intern.id } });
        if (feedback) {
            await feedback.update(parsed.data);
        }
        else {
            feedback = await models_1.Feedback.create({
                internId: intern.id,
                ...parsed.data,
            });
        }
        res.json({ feedback });
    }
    catch (err) {
        console.error('Feedback error:', err);
        res.status(500).json({ error: 'Failed to save feedback' });
    }
});
router.post('/submit', async (req, res) => {
    try {
        const { declarationAccepted } = req.body;
        if (!declarationAccepted) {
            res.status(400).json({ error: 'You must accept the final declaration before submitting.' });
            return;
        }
        const intern = await getInternForRequest(req);
        const questionnaire = await models_1.Questionnaire.findOne({
            where: { internId: intern.id, isCurrent: true },
            order: [['version', 'DESC']],
        });
        if (!questionnaire || !questionnaire.projectCompletionStatus) {
            res.status(400).json({ error: 'Please complete the project completion questionnaire before final submission.' });
            return;
        }
        const submission = await models_1.ProjectSubmission.findOne({ where: { internId: intern.id } });
        if (!submission) {
            res.status(400).json({ error: 'Please submit your project repository and documentation before final submission.' });
            return;
        }
        if (submission.evaluationStatus !== 'APPROVED') {
            res.status(403).json({
                error: 'Final certificate submission is locked until your project is approved by the Project Manager team.',
            });
            return;
        }
        const preference = await models_1.CertificatePreference.findOne({ where: { internId: intern.id } });
        if (!preference) {
            res.status(400).json({ error: 'Please select your certificate format preferences before final submission.' });
            return;
        }
        const isResubmission = questionnaire.status === 'CORRECTION_REQUIRED';
        const submissionReference = questionnaire.submissionReference ||
            `NXT-SUB-${new Date().getFullYear()}-${crypto_1.default.randomBytes(3).toString('hex').toUpperCase()}`;
        await questionnaire.update({
            status: isResubmission ? 'RESUBMITTED' : 'SUBMITTED',
            declarationAccepted: true,
            submissionReference,
            submittedAt: new Date(),
        });
        if (intern.correctionApproved) {
            await intern.update({ correctionApproved: false });
        }
        await (0, auditService_1.recordAuditLog)({
            actorUserId: req.user.userId,
            action: isResubmission ? 'FINAL_APPLICATION_RESUBMITTED' : 'FINAL_APPLICATION_SUBMITTED',
            entityType: 'Questionnaire',
            entityId: questionnaire.id,
            details: { submissionReference },
            ipAddress: req.ip,
        });
        await (0, notificationService_1.notifyUser)({
            userId: req.user.userId,
            title: 'Application Submitted Successfully',
            message: `Your internship completion application (${submissionReference}) has been submitted and is now under review.`,
            type: 'SUCCESS',
            sendEmail: true,
            emailAddress: intern.email,
        });
        await (0, notificationService_1.notifyRoles)({
            roles: ['HR_ADMIN', 'PROJECT_REVIEWER'],
            title: isResubmission ? 'Resubmitted Application' : 'New Questionnaire Submission',
            message: `${intern.fullName} (${intern.applicationId}) ${isResubmission ? 'resubmitted' : 'submitted'} their completion application (${submissionReference}).`,
            type: 'INFO',
        });
        res.json({
            message: 'Final submission completed successfully',
            submissionReference,
            questionnaire,
        });
    }
    catch (err) {
        console.error('Final submit error:', err);
        res.status(500).json({ error: 'Failed to complete final submission' });
    }
});
router.get('/certificate/download', async (req, res) => {
    try {
        const intern = await getInternForRequest(req);
        const certificate = await models_1.Certificate.findOne({ where: { internId: intern.id } });
        if (!certificate || !['GENERATED', 'ISSUED'].includes(certificate.status) || !certificate.pdfPath) {
            res.status(404).json({ error: 'Certificate PDF is not yet available for download.' });
            return;
        }
        if (!fs_1.default.existsSync(certificate.pdfPath)) {
            res.status(404).json({ error: 'Certificate file not found on server.' });
            return;
        }
        res.download(certificate.pdfPath, `${certificate.certificateNumber}.pdf`);
    }
    catch (err) {
        console.error('Certificate download error:', err);
        res.status(500).json({ error: 'Failed to download certificate' });
    }
});
router.get('/notifications', async (req, res) => {
    const notifications = await models_1.Notification.findAll({
        where: { userId: req.user.userId },
        order: [['createdAt', 'DESC']],
        limit: 30,
    });
    res.json({ notifications });
});
router.patch('/notifications/:id/read', async (req, res) => {
    const notification = await models_1.Notification.findOne({
        where: { id: req.params.id, userId: req.user.userId },
    });
    if (!notification) {
        res.status(404).json({ error: 'Notification not found' });
        return;
    }
    await notification.update({ isRead: true });
    res.json({ notification });
});
exports.default = router;
