"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const fs_1 = __importDefault(require("fs"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const exceljs_1 = __importDefault(require("exceljs"));
const express_1 = require("express");
const zod_1 = require("zod");
const models_1 = require("../models");
const auth_1 = require("../middleware/auth");
const auditService_1 = require("../services/auditService");
const configService_1 = require("../services/configService");
const eligibilityService_1 = require("../services/eligibilityService");
const notificationService_1 = require("../services/notificationService");
const pdfService_1 = require("../services/pdfService");
const router = (0, express_1.Router)();
const ADMIN_ROLES = [
    'HR_ADMIN',
    'PROJECT_REVIEWER',
    'FINANCE_ADMIN',
    'SYSTEM_ADMIN',
];
router.use(auth_1.requireAuth, (0, auth_1.requireRole)(...ADMIN_ROLES));
// Reference data
router.get('/departments', async (_req, res) => {
    const departments = await models_1.Department.findAll({ order: [['name', 'ASC']] });
    res.json({ departments });
});
router.get('/projects', async (_req, res) => {
    const projects = await models_1.Project.findAll({
        include: [{ model: models_1.Department, as: 'department' }],
        order: [['title', 'ASC']],
    });
    res.json({ projects });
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
// Helper to assemble intern summary rows
async function buildInternSummaries() {
    const interns = await models_1.Intern.findAll({
        include: [
            { model: models_1.Department, as: 'department' },
            {
                model: models_1.InternAssignment,
                as: 'assignments',
                include: [{ model: models_1.Project, as: 'project' }],
            },
            {
                model: models_1.Questionnaire,
                as: 'questionnaires',
                where: { isCurrent: true },
                required: false,
            },
            {
                model: models_1.ProjectSubmission,
                as: 'projectSubmissions',
                required: false,
            },
            {
                model: models_1.CertificatePreference,
                as: 'certificatePreference',
                required: false,
            },
            {
                model: models_1.Payment,
                as: 'payments',
                required: false,
            },
            {
                model: models_1.Certificate,
                as: 'certificate',
                required: false,
            },
        ],
        order: [['applicationId', 'ASC']],
    });
    return interns.map((intern) => {
        const plain = intern.toJSON();
        const assignments = plain.assignments || [];
        const questionnaires = plain.questionnaires || [];
        const submissions = plain.projectSubmissions || [];
        const payments = plain.payments || [];
        const certificate = plain.certificate;
        const department = plain.department;
        const latestQ = questionnaires[0] || null;
        const latestSub = submissions.sort((a, b) => (b.id || 0) - (a.id || 0))[0] || null;
        const latestPay = payments.sort((a, b) => (b.id || 0) - (a.id || 0))[0] || null;
        const currentProject = assignments[0]?.project || null;
        return {
            id: intern.id,
            userId: intern.userId,
            applicationId: intern.applicationId,
            fullName: intern.fullName,
            email: intern.email,
            contactNumber: intern.contactNumber,
            departmentId: intern.departmentId,
            departmentName: department?.name || 'Unassigned',
            position: intern.position,
            startDate: intern.startDate,
            endDate: intern.endDate,
            duration: intern.duration,
            supervisorName: intern.supervisorName,
            projectId: currentProject?.id || null,
            projectTitle: currentProject?.title || 'Unassigned',
            projectCategory: currentProject?.category || 'N/A',
            submissionStatus: latestQ?.status || 'NOT_STARTED',
            submissionReference: latestQ?.submissionReference || null,
            projectStatus: latestSub?.evaluationStatus || 'NOT_SUBMITTED',
            paymentStatus: latestPay?.status || 'NOT_PAID',
            certificateStatus: certificate?.status || 'NOT_ELIGIBLE',
            certificateNumber: certificate?.certificateNumber || null,
        };
    });
}
// 1. Dashboard Statistics & Analytics
router.get('/dashboard', async (_req, res) => {
    try {
        const summaries = await buildInternSummaries();
        const stats = {
            totalRegisteredInterns: summaries.length,
            totalQuestionnaireSubmissions: summaries.filter((s) => ['SUBMITTED', 'RESUBMITTED', 'APPROVED'].includes(s.submissionStatus)).length,
            incompleteQuestionnaires: summaries.filter((s) => ['NOT_STARTED', 'DRAFT', 'CORRECTION_REQUIRED'].includes(s.submissionStatus)).length,
            projectsSubmitted: summaries.filter((s) => s.projectStatus !== 'NOT_SUBMITTED').length,
            projectsUnderEvaluation: summaries.filter((s) => s.projectStatus === 'UNDER_EVALUATION').length,
            projectsApproved: summaries.filter((s) => s.projectStatus === 'APPROVED').length,
            projectsRequiringCorrections: summaries.filter((s) => s.projectStatus === 'CORRECTION_REQUIRED').length,
            paymentsSubmitted: summaries.filter((s) => s.paymentStatus !== 'NOT_PAID').length,
            paymentsUnderVerification: summaries.filter((s) => ['PAYMENT_SUBMITTED', 'UNDER_VERIFICATION'].includes(s.paymentStatus)).length,
            paymentsVerified: summaries.filter((s) => s.paymentStatus === 'VERIFIED').length,
            paymentsRejected: summaries.filter((s) => s.paymentStatus === 'REJECTED').length,
            certificatesEligible: summaries.filter((s) => ['PENDING_APPROVAL', 'APPROVED', 'GENERATED', 'ISSUED'].includes(s.certificateStatus)).length,
            certificatesApproved: summaries.filter((s) => ['APPROVED', 'GENERATED', 'ISSUED'].includes(s.certificateStatus)).length,
            certificatesIssued: summaries.filter((s) => s.certificateStatus === 'ISSUED').length,
        };
        const byDepartmentMap = new Map();
        const byCategoryMap = new Map();
        for (const s of summaries) {
            byDepartmentMap.set(s.departmentName, (byDepartmentMap.get(s.departmentName) || 0) + 1);
            byCategoryMap.set(s.projectCategory, (byCategoryMap.get(s.projectCategory) || 0) + 1);
        }
        const departmentBreakdown = Array.from(byDepartmentMap.entries()).map(([name, count]) => ({
            name,
            count,
        }));
        const categoryBreakdown = Array.from(byCategoryMap.entries()).map(([name, count]) => ({
            name,
            count,
        }));
        const pipelineBreakdown = [
            { stage: 'Submitted', count: stats.projectsSubmitted },
            { stage: 'Project Approved', count: stats.projectsApproved },
            { stage: 'Payment Verified', count: stats.paymentsVerified },
            { stage: 'Cert Eligible', count: stats.certificatesEligible },
            { stage: 'Cert Issued', count: stats.certificatesIssued },
        ];
        res.json({
            stats,
            charts: {
                departmentBreakdown,
                categoryBreakdown,
                pipelineBreakdown,
            },
        });
    }
    catch (err) {
        console.error('Admin dashboard error:', err);
        res.status(500).json({ error: 'Failed to load dashboard statistics' });
    }
});
// 2. Intern Management Table + Filtering
router.get('/interns', async (req, res) => {
    try {
        const { search = '', department = '', project = '', submissionStatus = '', projectStatus = '', paymentStatus = '', certificateStatus = '', } = req.query;
        let rows = await buildInternSummaries();
        if (search) {
            const q = search.toLowerCase();
            rows = rows.filter((r) => r.applicationId.toLowerCase().includes(q) ||
                r.fullName.toLowerCase().includes(q) ||
                r.email.toLowerCase().includes(q) ||
                r.projectTitle.toLowerCase().includes(q));
        }
        if (department)
            rows = rows.filter((r) => r.departmentName === department);
        if (project)
            rows = rows.filter((r) => r.projectCategory === project || r.projectTitle === project);
        if (submissionStatus)
            rows = rows.filter((r) => r.submissionStatus === submissionStatus);
        if (projectStatus)
            rows = rows.filter((r) => r.projectStatus === projectStatus);
        if (paymentStatus)
            rows = rows.filter((r) => r.paymentStatus === paymentStatus);
        if (certificateStatus)
            rows = rows.filter((r) => r.certificateStatus === certificateStatus);
        res.json({ interns: rows });
    }
    catch (err) {
        console.error('List interns error:', err);
        res.status(500).json({ error: 'Failed to load intern records' });
    }
});
// Excel / CSV Export
router.get('/interns/export', async (req, res) => {
    try {
        const format = req.query.format === 'csv' ? 'csv' : 'xlsx';
        const rows = await buildInternSummaries();
        const workbook = new exceljs_1.default.Workbook();
        const sheet = workbook.addWorksheet('Nexora Interns');
        sheet.columns = [
            { header: 'Application ID', key: 'applicationId', width: 20 },
            { header: 'Intern Name', key: 'fullName', width: 25 },
            { header: 'Email', key: 'email', width: 28 },
            { header: 'Department', key: 'departmentName', width: 22 },
            { header: 'Project', key: 'projectTitle', width: 28 },
            { header: 'Category', key: 'projectCategory', width: 16 },
            { header: 'Submission Status', key: 'submissionStatus', width: 20 },
            { header: 'Project Status', key: 'projectStatus', width: 20 },
            { header: 'Payment Status', key: 'paymentStatus', width: 20 },
            { header: 'Certificate Status', key: 'certificateStatus', width: 20 },
            { header: 'Certificate Number', key: 'certificateNumber', width: 22 },
        ];
        rows.forEach((r) => sheet.addRow(r));
        await (0, auditService_1.recordAuditLog)({
            actorUserId: req.user.userId,
            action: 'EXPORT_INTERN_RECORDS',
            entityType: 'Intern',
            details: { format, count: rows.length },
            ipAddress: req.ip,
        });
        if (format === 'csv') {
            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', 'attachment; filename="nexora-interns-report.csv"');
            await workbook.csv.write(res);
            res.end();
            return;
        }
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', 'attachment; filename="nexora-interns-report.xlsx"');
        await workbook.xlsx.write(res);
        res.end();
    }
    catch (err) {
        console.error('Export error:', err);
        res.status(500).json({ error: 'Failed to export intern records' });
    }
});
// Intern 360 Detail
router.get('/interns/:id', async (req, res) => {
    try {
        const intern = await models_1.Intern.findByPk(Number(req.params.id), {
            include: [
                { model: models_1.Department, as: 'department' },
                { model: models_1.User, as: 'user', attributes: ['id', 'username', 'mustChangePassword', 'isActive', 'lastLoginAt'] },
                {
                    model: models_1.InternAssignment,
                    as: 'assignments',
                    include: [{ model: models_1.Project, as: 'project' }],
                },
                { model: models_1.Questionnaire, as: 'questionnaires' },
                {
                    model: models_1.ProjectSubmission,
                    as: 'projectSubmissions',
                    include: [
                        {
                            model: models_1.ProjectReview,
                            as: 'reviews',
                            include: [{ model: models_1.User, as: 'reviewer', attributes: ['id', 'fullName', 'role'] }],
                        },
                    ],
                },
                { model: models_1.CertificatePreference, as: 'certificatePreference' },
                {
                    model: models_1.Payment,
                    as: 'payments',
                    include: [
                        { model: models_1.PaymentReceipt, as: 'receipts' },
                        { model: models_1.User, as: 'verifier', attributes: ['id', 'fullName'] },
                    ],
                },
                { model: models_1.Feedback, as: 'feedback' },
                { model: models_1.Certificate, as: 'certificate' },
            ],
        });
        if (!intern) {
            res.status(404).json({ error: 'Intern not found' });
            return;
        }
        const eligibility = await (0, eligibilityService_1.evaluateCertificateEligibility)(intern.id);
        res.json({ intern, eligibility });
    }
    catch (err) {
        console.error('Intern detail error:', err);
        res.status(500).json({ error: 'Failed to load intern details' });
    }
});
// Register / Import Intern (HR_ADMIN or SYSTEM_ADMIN)
const registerInternSchema = zod_1.z.object({
    applicationId: zod_1.z.string().trim().min(5).max(50),
    fullName: zod_1.z.string().trim().min(2).max(150),
    email: zod_1.z.string().trim().email(),
    contactNumber: zod_1.z.string().trim().optional(),
    departmentId: zod_1.z.number().int().positive(),
    projectId: zod_1.z.number().int().positive(),
    position: zod_1.z.string().trim().min(2).max(120),
    startDate: zod_1.z.string().trim().min(4),
    endDate: zod_1.z.string().trim().min(4),
    duration: zod_1.z.string().trim().min(2),
    supervisorName: zod_1.z.string().trim().min(2),
});
router.post('/interns', (0, auth_1.requireRole)('HR_ADMIN', 'SYSTEM_ADMIN'), async (req, res) => {
    try {
        const parsed = registerInternSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid intern record' });
            return;
        }
        const data = parsed.data;
        const existing = await models_1.Intern.findOne({ where: { applicationId: data.applicationId } });
        if (existing) {
            res.status(409).json({ error: `Application ID ${data.applicationId} is already registered.` });
            return;
        }
        // Initial username and temporary password = Application ID
        const passwordHash = await bcryptjs_1.default.hash(data.applicationId, 10);
        const user = await models_1.User.create({
            username: data.applicationId,
            email: data.email,
            fullName: data.fullName,
            passwordHash,
            role: 'INTERN',
            mustChangePassword: true,
            isActive: true,
        });
        const intern = await models_1.Intern.create({
            userId: user.id,
            applicationId: data.applicationId,
            fullName: data.fullName,
            email: data.email,
            contactNumber: data.contactNumber || null,
            departmentId: data.departmentId,
            position: data.position,
            startDate: data.startDate,
            endDate: data.endDate,
            duration: data.duration,
            supervisorName: data.supervisorName,
            personalInfoVerified: true,
        });
        await models_1.InternAssignment.create({
            internId: intern.id,
            projectId: data.projectId,
            status: 'ACTIVE',
        });
        await (0, auditService_1.recordAuditLog)({
            actorUserId: req.user.userId,
            action: 'INTERN_REGISTERED',
            entityType: 'Intern',
            entityId: intern.id,
            details: { applicationId: intern.applicationId },
            ipAddress: req.ip,
        });
        res.status(201).json({ intern });
    }
    catch (err) {
        console.error('Register intern error:', err);
        res.status(500).json({ error: 'Failed to register intern' });
    }
});
// Update Intern Record (HR_ADMIN or SYSTEM_ADMIN)
const updateInternSchema = zod_1.z.object({
    fullName: zod_1.z.string().trim().min(2).max(150).optional(),
    email: zod_1.z.string().trim().email().optional(),
    contactNumber: zod_1.z.string().trim().max(50).optional().nullable(),
    departmentId: zod_1.z.number().int().positive().optional(),
    projectId: zod_1.z.number().int().positive().optional(),
    position: zod_1.z.string().trim().min(2).max(120).optional(),
    startDate: zod_1.z.string().trim().optional(),
    endDate: zod_1.z.string().trim().optional(),
    duration: zod_1.z.string().trim().optional(),
    supervisorName: zod_1.z.string().trim().optional(),
});
router.put('/interns/:id', (0, auth_1.requireRole)('HR_ADMIN', 'SYSTEM_ADMIN'), async (req, res) => {
    try {
        const parsed = updateInternSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid update payload' });
            return;
        }
        const intern = await models_1.Intern.findByPk(Number(req.params.id));
        if (!intern) {
            res.status(404).json({ error: 'Intern not found' });
            return;
        }
        const { projectId, ...internFields } = parsed.data;
        await intern.update(internFields);
        if (internFields.fullName || internFields.email) {
            await models_1.User.update({
                ...(internFields.fullName ? { fullName: internFields.fullName } : {}),
                ...(internFields.email ? { email: internFields.email } : {}),
            }, { where: { id: intern.userId } });
        }
        if (projectId) {
            const assignment = await models_1.InternAssignment.findOne({ where: { internId: intern.id } });
            if (assignment) {
                await assignment.update({ projectId });
            }
            else {
                await models_1.InternAssignment.create({ internId: intern.id, projectId, status: 'In Progress' });
            }
        }
        await (0, auditService_1.recordAuditLog)({
            actorUserId: req.user.userId,
            action: 'INTERN_UPDATED',
            entityType: 'Intern',
            entityId: intern.id,
            details: parsed.data,
            ipAddress: req.ip,
        });
        res.json({ intern });
    }
    catch (err) {
        console.error('Update intern error:', err);
        res.status(500).json({ error: 'Failed to update intern record' });
    }
});
// Delete Intern Record (HR_ADMIN or SYSTEM_ADMIN)
router.delete('/interns/:id', (0, auth_1.requireRole)('HR_ADMIN', 'SYSTEM_ADMIN'), async (req, res) => {
    try {
        const intern = await models_1.Intern.findByPk(Number(req.params.id));
        if (!intern) {
            res.status(404).json({ error: 'Intern not found' });
            return;
        }
        const userId = intern.userId;
        const appId = intern.applicationId;
        await models_1.InternAssignment.destroy({ where: { internId: intern.id } });
        await models_1.Questionnaire.destroy({ where: { internId: intern.id } });
        await models_1.ProjectSubmission.destroy({ where: { internId: intern.id } });
        await models_1.CertificatePreference.destroy({ where: { internId: intern.id } });
        await models_1.Payment.destroy({ where: { internId: intern.id } });
        await models_1.Feedback.destroy({ where: { internId: intern.id } });
        await models_1.Certificate.destroy({ where: { internId: intern.id } });
        await models_1.PersonalInfoCorrectionRequest.destroy({ where: { internId: intern.id } });
        await intern.destroy();
        await models_1.User.destroy({ where: { id: userId } });
        await (0, auditService_1.recordAuditLog)({
            actorUserId: req.user.userId,
            action: 'INTERN_DELETED',
            entityType: 'Intern',
            entityId: String(req.params.id),
            details: { applicationId: appId },
            ipAddress: req.ip,
        });
        res.json({ message: `Intern ${appId} deleted.` });
    }
    catch (err) {
        console.error('Delete intern error:', err);
        res.status(500).json({ error: 'Failed to delete intern record' });
    }
});
// Admin password reset for intern
router.post('/interns/:id/reset-password', (0, auth_1.requireRole)('HR_ADMIN', 'SYSTEM_ADMIN'), async (req, res) => {
    try {
        const intern = await models_1.Intern.findByPk(Number(req.params.id));
        if (!intern) {
            res.status(404).json({ error: 'Intern not found' });
            return;
        }
        const user = await models_1.User.findByPk(intern.userId);
        if (!user) {
            res.status(404).json({ error: 'User account not found' });
            return;
        }
        const passwordHash = await bcryptjs_1.default.hash(intern.applicationId, 10);
        await user.update({
            passwordHash,
            mustChangePassword: true,
            tokenVersion: (user.tokenVersion || 1) + 1,
            failedLoginAttempts: 0,
            lockedUntil: null,
        });
        await (0, auditService_1.recordAuditLog)({
            actorUserId: req.user.userId,
            action: 'INTERN_PASSWORD_RESET',
            entityType: 'User',
            entityId: user.id,
            details: { applicationId: intern.applicationId },
            ipAddress: req.ip,
        });
        res.json({ message: `Password reset to Application ID (${intern.applicationId}). Intern will be required to change it on next login.` });
    }
    catch (err) {
        console.error('Reset password error:', err);
        res.status(500).json({ error: 'Failed to reset intern password' });
    }
});
// Request correction / reopen questionnaire
router.post('/interns/:id/request-correction', (0, auth_1.requireRole)('HR_ADMIN', 'PROJECT_REVIEWER', 'SYSTEM_ADMIN'), async (req, res) => {
    try {
        const { reason, allowPersonalInfoEdit } = req.body;
        if (!reason || reason.trim().length < 5) {
            res.status(400).json({ error: 'Please provide a clear correction reason.' });
            return;
        }
        const intern = await models_1.Intern.findByPk(Number(req.params.id));
        if (!intern) {
            res.status(404).json({ error: 'Intern not found' });
            return;
        }
        if (allowPersonalInfoEdit) {
            await intern.update({ correctionApproved: true });
        }
        const currentQ = await models_1.Questionnaire.findOne({
            where: { internId: intern.id, isCurrent: true },
            order: [['version', 'DESC']],
        });
        if (currentQ) {
            // Retain previous record and create a new editable version or reopen
            await currentQ.update({ isCurrent: false });
            await models_1.Questionnaire.create({
                internId: intern.id,
                version: currentQ.version + 1,
                isCurrent: true,
                status: 'CORRECTION_REQUIRED',
                projectCompletionStatus: currentQ.projectCompletionStatus,
                requirementsCompleted: currentQ.requirementsCompleted,
                githubSubmitted: currentQ.githubSubmitted,
                repositoryAccessible: currentQ.repositoryAccessible,
                documentationSubmitted: currentQ.documentationSubmitted,
                finalPresentationCompleted: currentQ.finalPresentationCompleted,
                supervisorReviewed: currentQ.supervisorReviewed,
                declarationAccepted: false,
                submissionReference: currentQ.submissionReference,
                reopenedAt: new Date(),
                correctionReason: reason.trim(),
            });
        }
        await (0, auditService_1.recordAuditLog)({
            actorUserId: req.user.userId,
            action: 'CORRECTION_REQUESTED',
            entityType: 'Intern',
            entityId: intern.id,
            details: { reason: reason.trim(), allowPersonalInfoEdit: Boolean(allowPersonalInfoEdit) },
            ipAddress: req.ip,
        });
        await (0, notificationService_1.notifyUser)({
            userId: intern.userId,
            title: 'Correction Requested',
            message: `An administrator requested corrections on your submission: "${reason.trim()}". Please update and resubmit.`,
            type: 'WARNING',
            sendEmail: true,
            emailAddress: intern.email,
        });
        res.json({ message: 'Correction request sent and submission reopened.' });
    }
    catch (err) {
        console.error('Request correction error:', err);
        res.status(500).json({ error: 'Failed to request correction' });
    }
});
// HR Personal Info Correction Requests (Intern-initiated)
router.get('/correction-requests', (0, auth_1.requireRole)('HR_ADMIN', 'SYSTEM_ADMIN'), async (_req, res) => {
    const requests = await models_1.PersonalInfoCorrectionRequest.findAll({
        include: [{ model: models_1.Intern, as: 'intern', attributes: ['id', 'applicationId', 'fullName', 'email', 'contactNumber', 'linkedinProfile'] }],
        order: [['createdAt', 'DESC']],
    });
    res.json({ requests });
});
router.post('/correction-requests/:id/decide', (0, auth_1.requireRole)('HR_ADMIN', 'SYSTEM_ADMIN'), async (req, res) => {
    try {
        const { decision, reviewNotes } = req.body;
        if (!decision || !['APPROVED', 'REJECTED'].includes(decision)) {
            res.status(400).json({ error: 'Decision must be APPROVED or REJECTED.' });
            return;
        }
        const reqRecord = await models_1.PersonalInfoCorrectionRequest.findByPk(Number(req.params.id));
        if (!reqRecord) {
            res.status(404).json({ error: 'Correction request not found' });
            return;
        }
        const intern = await models_1.Intern.findByPk(reqRecord.internId);
        if (!intern) {
            res.status(404).json({ error: 'Intern not found' });
            return;
        }
        await reqRecord.update({
            status: decision,
            reviewedBy: req.user.userId,
            reviewedAt: new Date(),
            reviewNotes: reviewNotes || null,
        });
        if (decision === 'APPROVED') {
            const updates = {};
            if (reqRecord.requestedFullName)
                updates.fullName = reqRecord.requestedFullName;
            if (reqRecord.requestedEmail)
                updates.email = reqRecord.requestedEmail;
            if (reqRecord.requestedContactNumber)
                updates.contactNumber = reqRecord.requestedContactNumber;
            if (reqRecord.requestedLinkedinProfile !== null && reqRecord.requestedLinkedinProfile !== undefined) {
                updates.linkedinProfile = reqRecord.requestedLinkedinProfile || null;
            }
            await intern.update(updates);
        }
        await (0, auditService_1.recordAuditLog)({
            actorUserId: req.user.userId,
            action: `PERSONAL_INFO_CORRECTION_${decision}`,
            entityType: 'PersonalInfoCorrectionRequest',
            entityId: reqRecord.id,
            details: { internId: intern.id, reviewNotes },
            ipAddress: req.ip,
        });
        await (0, notificationService_1.notifyUser)({
            userId: intern.userId,
            title: `Personal Info Correction ${decision === 'APPROVED' ? 'Approved' : 'Rejected'}`,
            message: decision === 'APPROVED'
                ? 'Your personal information correction request was approved and your official record has been updated.'
                : `Your personal information correction request was rejected. ${reviewNotes || ''}`,
            type: decision === 'APPROVED' ? 'SUCCESS' : 'WARNING',
        });
        res.json({ request: reqRecord, intern });
    }
    catch (err) {
        console.error('Decide correction request error:', err);
        res.status(500).json({ error: 'Failed to process correction request' });
    }
});
// 3. Project Verification & Evaluation Module
router.get('/projects/submissions', (0, auth_1.requireRole)('PROJECT_REVIEWER', 'HR_ADMIN', 'SYSTEM_ADMIN'), async (req, res) => {
    const { search = '', project = '', status = '' } = req.query;
    const allSubmissions = await models_1.ProjectSubmission.findAll({
        include: [
            {
                model: models_1.Intern,
                as: 'intern',
                include: [
                    { model: models_1.Department, as: 'department' },
                    { model: models_1.InternAssignment, as: 'assignments', include: [{ model: models_1.Project, as: 'project' }] },
                    { model: models_1.Questionnaire, as: 'questionnaires', where: { isCurrent: true }, required: false },
                ],
            },
            {
                model: models_1.ProjectReview,
                as: 'reviews',
                include: [{ model: models_1.User, as: 'reviewer', attributes: ['id', 'fullName', 'role'] }],
            },
        ],
        order: [['submittedAt', 'DESC']],
    });
    const summary = {
        total: allSubmissions.length,
        submitted: allSubmissions.filter((s) => s.evaluationStatus === 'SUBMITTED').length,
        underEvaluation: allSubmissions.filter((s) => s.evaluationStatus === 'UNDER_EVALUATION').length,
        correctionRequired: allSubmissions.filter((s) => s.evaluationStatus === 'CORRECTION_REQUIRED').length,
        resubmitted: allSubmissions.filter((s) => s.evaluationStatus === 'RESUBMITTED').length,
        approved: allSubmissions.filter((s) => s.evaluationStatus === 'APPROVED').length,
        rejected: allSubmissions.filter((s) => s.evaluationStatus === 'REJECTED').length,
    };
    let filtered = allSubmissions;
    if (search.trim()) {
        const q = search.trim().toLowerCase();
        filtered = filtered.filter((s) => {
            const intern = s.intern;
            return (intern?.fullName?.toLowerCase().includes(q) ||
                intern?.applicationId?.toLowerCase().includes(q) ||
                s.projectTitle?.toLowerCase().includes(q));
        });
    }
    if (project.trim()) {
        filtered = filtered.filter((s) => {
            const intern = s.intern;
            return intern?.assignments?.[0]?.project?.title === project;
        });
    }
    if (status.trim()) {
        filtered = filtered.filter((s) => s.evaluationStatus === status);
    }
    res.json({ submissions: filtered, summary });
});
router.get('/projects/submissions/:id', (0, auth_1.requireRole)('PROJECT_REVIEWER', 'HR_ADMIN', 'SYSTEM_ADMIN'), async (req, res) => {
    const submission = await models_1.ProjectSubmission.findByPk(Number(req.params.id), {
        include: [
            {
                model: models_1.Intern,
                as: 'intern',
                include: [
                    { model: models_1.Department, as: 'department' },
                    { model: models_1.InternAssignment, as: 'assignments', include: [{ model: models_1.Project, as: 'project' }] },
                    { model: models_1.Questionnaire, as: 'questionnaires', where: { isCurrent: true }, required: false },
                ],
            },
            {
                model: models_1.ProjectReview,
                as: 'reviews',
                include: [{ model: models_1.User, as: 'reviewer', attributes: ['id', 'fullName', 'role'] }],
            },
        ],
    });
    if (!submission) {
        res.status(404).json({ error: 'Project submission not found' });
        return;
    }
    res.json({ submission });
});
router.get('/projects/submissions/:submissionId/file/:field', (0, auth_1.requireRole)('PROJECT_REVIEWER', 'HR_ADMIN', 'SYSTEM_ADMIN'), async (req, res) => {
    const submission = await models_1.ProjectSubmission.findByPk(Number(req.params.submissionId));
    if (!submission) {
        res.status(404).json({ error: 'Submission not found' });
        return;
    }
    const fieldMap = {
        documentationFile: { path: submission.documentationFilePath, name: submission.documentationFileName },
        erdFile: { path: submission.erdFilePath, name: submission.erdFileName },
        finalReport: { path: submission.finalReportPath, name: submission.finalReportName },
        presentation: { path: submission.presentationPath, name: submission.presentationName },
        supportingDoc: { path: submission.supportingDocPath, name: submission.supportingDocName },
    };
    const target = fieldMap[String(req.params.field)];
    if (!target || !target.path || !fs_1.default.existsSync(target.path)) {
        res.status(404).json({ error: 'Deliverable file not found' });
        return;
    }
    res.download(target.path, target.name || 'deliverable');
});
router.get('/projects/submissions/:submissionId/supporting-doc', (0, auth_1.requireRole)('PROJECT_REVIEWER', 'HR_ADMIN', 'SYSTEM_ADMIN'), async (req, res) => {
    const submission = await models_1.ProjectSubmission.findByPk(Number(req.params.submissionId));
    if (!submission || !submission.supportingDocPath || !fs_1.default.existsSync(submission.supportingDocPath)) {
        res.status(404).json({ error: 'Supporting document not found' });
        return;
    }
    res.download(submission.supportingDocPath, submission.supportingDocName || 'supporting-document');
});
const projectReviewSchema = zod_1.z.object({
    decision: zod_1.z.enum(['UNDER_EVALUATION', 'CORRECTION_REQUIRED', 'APPROVED', 'REJECTED']),
    comments: zod_1.z.string().trim().optional().default(''),
    technicalScore: zod_1.z.number().int().min(0).max(25).optional(),
    functionalityScore: zod_1.z.number().int().min(0).max(20).optional(),
    codeQualityScore: zod_1.z.number().int().min(0).max(20).optional(),
    problemSolvingScore: zod_1.z.number().int().min(0).max(15).optional(),
    documentationScore: zod_1.z.number().int().min(0).max(10).optional(),
    presentationScore: zod_1.z.number().int().min(0).max(10).optional(),
});
router.post('/projects/submissions/:id/review', (0, auth_1.requireRole)('PROJECT_REVIEWER', 'SYSTEM_ADMIN'), async (req, res) => {
    try {
        const parsed = projectReviewSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid review payload' });
            return;
        }
        if (['CORRECTION_REQUIRED', 'REJECTED'].includes(parsed.data.decision) &&
            parsed.data.comments.trim().length < 3) {
            res.status(400).json({ error: 'Detailed technical comments are required when requesting corrections or rejecting.' });
            return;
        }
        const submission = await models_1.ProjectSubmission.findByPk(Number(req.params.id));
        if (!submission) {
            res.status(404).json({ error: 'Project submission not found' });
            return;
        }
        const intern = await models_1.Intern.findByPk(submission.internId);
        if (!intern) {
            res.status(404).json({ error: 'Intern not found' });
            return;
        }
        const tech = parsed.data.technicalScore ?? 0;
        const func = parsed.data.functionalityScore ?? 0;
        const code = parsed.data.codeQualityScore ?? 0;
        const prob = parsed.data.problemSolvingScore ?? 0;
        const docs = parsed.data.documentationScore ?? 0;
        const pres = parsed.data.presentationScore ?? 0;
        const hasScores = parsed.data.technicalScore !== undefined ||
            parsed.data.functionalityScore !== undefined ||
            parsed.data.codeQualityScore !== undefined;
        const totalScore = hasScores ? tech + func + code + prob + docs + pres : null;
        await submission.update({ evaluationStatus: parsed.data.decision });
        const review = await models_1.ProjectReview.create({
            projectSubmissionId: submission.id,
            reviewerId: req.user.userId,
            decision: parsed.data.decision,
            technicalScore: hasScores ? tech : null,
            functionalityScore: hasScores ? func : null,
            codeQualityScore: hasScores ? code : null,
            problemSolvingScore: hasScores ? prob : null,
            documentationScore: hasScores ? docs : null,
            presentationScore: hasScores ? pres : null,
            totalScore,
            comments: parsed.data.comments || `Status updated to ${parsed.data.decision.replace(/_/g, ' ')}.`,
            reviewedAt: new Date(),
        });
        if (parsed.data.decision === 'APPROVED') {
            const q = await models_1.Questionnaire.findOne({ where: { internId: intern.id, isCurrent: true } });
            if (q && ['SUBMITTED', 'RESUBMITTED'].includes(q.status)) {
                await q.update({ status: 'APPROVED' });
            }
        }
        // Updates eligibility status only — never auto-issues certificates
        await (0, eligibilityService_1.evaluateCertificateEligibility)(intern.id);
        await (0, auditService_1.recordAuditLog)({
            actorUserId: req.user.userId,
            action: `PROJECT_REVIEW_${parsed.data.decision}`,
            entityType: 'ProjectSubmission',
            entityId: submission.id,
            details: {
                comments: parsed.data.comments,
                totalScore,
            },
            ipAddress: req.ip,
        });
        const titleMap = {
            UNDER_EVALUATION: 'Project Review Started',
            CORRECTION_REQUIRED: 'Project Correction Requested',
            APPROVED: 'Project Approved',
            REJECTED: 'Project Submission Rejected',
        };
        await (0, notificationService_1.notifyUser)({
            userId: intern.userId,
            title: titleMap[parsed.data.decision],
            message: `Technical reviewer update (${parsed.data.decision.replace(/_/g, ' ')}): ${parsed.data.comments}`,
            type: parsed.data.decision === 'APPROVED' ? 'SUCCESS' : parsed.data.decision === 'UNDER_EVALUATION' ? 'INFO' : 'WARNING',
            sendEmail: true,
            emailAddress: intern.email,
        });
        res.json({ submission, review });
    }
    catch (err) {
        console.error('Project review error:', err);
        res.status(500).json({ error: 'Failed to record project review' });
    }
});
// 4. Payment Verification Module
router.get('/payments', (0, auth_1.requireRole)('FINANCE_ADMIN', 'HR_ADMIN', 'SYSTEM_ADMIN'), async (_req, res) => {
    const payments = await models_1.Payment.findAll({
        include: [
            { model: models_1.Intern, as: 'intern', include: [{ model: models_1.Department, as: 'department' }] },
            { model: models_1.PaymentReceipt, as: 'receipts' },
            { model: models_1.User, as: 'verifier', attributes: ['id', 'fullName', 'role'] },
        ],
        order: [['submittedAt', 'DESC']],
    });
    res.json({ payments });
});
router.get('/payments/receipts/:receiptId/file', (0, auth_1.requireRole)('FINANCE_ADMIN', 'SYSTEM_ADMIN'), async (req, res) => {
    const receipt = await models_1.PaymentReceipt.findByPk(Number(req.params.receiptId));
    if (!receipt || !fs_1.default.existsSync(receipt.storagePath)) {
        res.status(404).json({ error: 'Payment receipt file not found' });
        return;
    }
    res.setHeader('Content-Type', receipt.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${receipt.originalFilename}"`);
    fs_1.default.createReadStream(receipt.storagePath).pipe(res);
});
const verifyPaymentSchema = zod_1.z.object({
    decision: zod_1.z.enum(['UNDER_VERIFICATION', 'VERIFIED', 'REJECTED']),
    rejectionReason: zod_1.z.string().trim().optional(),
});
router.post('/payments/:id/verify', (0, auth_1.requireRole)('FINANCE_ADMIN', 'SYSTEM_ADMIN'), async (req, res) => {
    try {
        const parsed = verifyPaymentSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid verification payload' });
            return;
        }
        if (parsed.data.decision === 'REJECTED' && !parsed.data.rejectionReason) {
            res.status(400).json({ error: 'Rejection reason is required when rejecting payment evidence.' });
            return;
        }
        const payment = await models_1.Payment.findByPk(Number(req.params.id));
        if (!payment) {
            res.status(404).json({ error: 'Payment record not found' });
            return;
        }
        const intern = await models_1.Intern.findByPk(payment.internId);
        if (!intern) {
            res.status(404).json({ error: 'Intern not found' });
            return;
        }
        await payment.update({
            status: parsed.data.decision,
            verifiedBy: req.user.userId,
            verifiedAt: new Date(),
            rejectionReason: parsed.data.decision === 'REJECTED' ? parsed.data.rejectionReason : null,
        });
        const eligibility = await (0, eligibilityService_1.evaluateCertificateEligibility)(intern.id);
        await (0, auditService_1.recordAuditLog)({
            actorUserId: req.user.userId,
            action: `PAYMENT_${parsed.data.decision}`,
            entityType: 'Payment',
            entityId: payment.id,
            details: {
                transactionReference: payment.transactionReference,
                rejectionReason: parsed.data.rejectionReason || null,
            },
            ipAddress: req.ip,
        });
        if (parsed.data.decision === 'VERIFIED') {
            await (0, notificationService_1.notifyUser)({
                userId: intern.userId,
                title: 'Payment Verified',
                message: `Your certificate payment (Ref: ${payment.transactionReference}) has been verified by Finance.`,
                type: 'SUCCESS',
                sendEmail: true,
                emailAddress: intern.email,
            });
            if (eligibility.eligible) {
                await (0, notificationService_1.notifyRoles)({
                    roles: ['SYSTEM_ADMIN', 'HR_ADMIN'],
                    title: 'Certificate Awaiting Approval',
                    message: `${intern.fullName} (${intern.applicationId}) has satisfied all requirements and is awaiting certificate approval.`,
                    type: 'INFO',
                });
            }
        }
        else if (parsed.data.decision === 'REJECTED') {
            await (0, notificationService_1.notifyUser)({
                userId: intern.userId,
                title: 'Payment Rejected',
                message: `Your payment evidence (Ref: ${payment.transactionReference}) was rejected: ${parsed.data.rejectionReason}. Please upload valid evidence.`,
                type: 'ERROR',
                sendEmail: true,
                emailAddress: intern.email,
            });
        }
        res.json({ payment, eligibility });
    }
    catch (err) {
        console.error('Verify payment error:', err);
        res.status(500).json({ error: 'Failed to update payment verification' });
    }
});
// 5. Certificate Management Module
router.get('/certificates', (0, auth_1.requireRole)('HR_ADMIN', 'SYSTEM_ADMIN'), async (_req, res) => {
    const interns = await models_1.Intern.findAll({
        include: [
            { model: models_1.Department, as: 'department' },
            { model: models_1.CertificatePreference, as: 'certificatePreference' },
            { model: models_1.Certificate, as: 'certificate' },
        ],
        order: [['applicationId', 'ASC']],
    });
    const records = await Promise.all(interns.map(async (intern) => {
        const eligibility = await (0, eligibilityService_1.evaluateCertificateEligibility)(intern.id);
        const refreshedCert = await models_1.Certificate.findOne({ where: { internId: intern.id } });
        return {
            intern: {
                id: intern.id,
                applicationId: intern.applicationId,
                fullName: intern.fullName,
                email: intern.email,
                department: intern.department?.name || '',
            },
            preference: intern.certificatePreference || null,
            certificate: refreshedCert,
            eligibility,
        };
    }));
    res.json({ records });
});
router.post('/certificates/:internId/approve', (0, auth_1.requireRole)('HR_ADMIN', 'SYSTEM_ADMIN'), async (req, res) => {
    try {
        const internId = Number(req.params.internId);
        const intern = await models_1.Intern.findByPk(internId);
        if (!intern) {
            res.status(404).json({ error: 'Intern not found' });
            return;
        }
        const eligibility = await (0, eligibilityService_1.evaluateCertificateEligibility)(internId);
        if (!eligibility.eligible) {
            res.status(400).json({
                error: `Intern is not yet eligible. Missing: ${eligibility.missingRequirements.join(', ')}`,
            });
            return;
        }
        const preference = await models_1.CertificatePreference.findOne({ where: { internId } });
        if (!preference) {
            res.status(400).json({ error: 'Certificate preference not found' });
            return;
        }
        let cert = await models_1.Certificate.findOne({ where: { internId } });
        if (!cert) {
            cert = await models_1.Certificate.create({
                internId,
                certificateNumber: await (0, eligibilityService_1.generateUniqueCertificateNumber)(),
                certificateType: preference.format,
                recipientName: preference.nameOnCertificate,
                status: 'APPROVED',
                approvedBy: req.user.userId,
                approvedAt: new Date(),
            });
        }
        else {
            await cert.update({
                certificateType: preference.format,
                recipientName: preference.nameOnCertificate,
                status: 'APPROVED',
                approvedBy: req.user.userId,
                approvedAt: new Date(),
            });
        }
        await (0, auditService_1.recordAuditLog)({
            actorUserId: req.user.userId,
            action: 'CERTIFICATE_APPROVED',
            entityType: 'Certificate',
            entityId: cert.id,
            details: { certificateNumber: cert.certificateNumber },
            ipAddress: req.ip,
        });
        await (0, notificationService_1.notifyUser)({
            userId: intern.userId,
            title: 'Certificate Approved',
            message: `Congratulations! Your internship completion certificate (${cert.certificateNumber}) has been approved for generation.`,
            type: 'SUCCESS',
            sendEmail: true,
            emailAddress: preference.preferredDeliveryEmail || intern.email,
        });
        res.json({ certificate: cert });
    }
    catch (err) {
        console.error('Approve certificate error:', err);
        res.status(500).json({ error: 'Failed to approve certificate' });
    }
});
router.post('/certificates/:internId/generate', (0, auth_1.requireRole)('HR_ADMIN', 'SYSTEM_ADMIN'), async (req, res) => {
    try {
        const internId = Number(req.params.internId);
        const intern = await models_1.Intern.findByPk(internId, {
            include: [
                { model: models_1.Department, as: 'department' },
                { model: models_1.InternAssignment, as: 'assignments', include: [{ model: models_1.Project, as: 'project' }] },
            ],
        });
        if (!intern) {
            res.status(404).json({ error: 'Intern not found' });
            return;
        }
        const cert = await models_1.Certificate.findOne({ where: { internId } });
        if (!cert || !['APPROVED', 'GENERATED', 'ISSUED'].includes(cert.status)) {
            res.status(400).json({ error: 'Certificate must be approved before generation.' });
            return;
        }
        const plain = intern.toJSON();
        const issuedDate = new Date().toISOString().split('T')[0];
        const pdfPath = await (0, pdfService_1.generateCertificatePdf)({
            certificateNumber: cert.certificateNumber,
            recipientName: cert.recipientName,
            applicationId: intern.applicationId,
            departmentName: plain.department?.name || 'Software Engineering',
            position: intern.position,
            projectTitle: plain.assignments?.[0]?.project?.title || 'Assigned Internship Project',
            startDate: intern.startDate,
            endDate: intern.endDate,
            certificateType: cert.certificateType,
            issuedDate,
        });
        await cert.update({
            pdfPath,
            generatedAt: new Date(),
            status: cert.status === 'ISSUED' ? 'ISSUED' : 'GENERATED',
        });
        await (0, auditService_1.recordAuditLog)({
            actorUserId: req.user.userId,
            action: 'CERTIFICATE_GENERATED',
            entityType: 'Certificate',
            entityId: cert.id,
            details: { certificateNumber: cert.certificateNumber },
            ipAddress: req.ip,
        });
        res.json({ certificate: cert });
    }
    catch (err) {
        console.error('Generate certificate error:', err);
        res.status(500).json({ error: 'Failed to generate certificate PDF' });
    }
});
router.post('/certificates/:internId/issue', (0, auth_1.requireRole)('HR_ADMIN', 'SYSTEM_ADMIN'), async (req, res) => {
    try {
        const internId = Number(req.params.internId);
        const intern = await models_1.Intern.findByPk(internId);
        if (!intern) {
            res.status(404).json({ error: 'Intern not found' });
            return;
        }
        const cert = await models_1.Certificate.findOne({ where: { internId } });
        if (!cert || !['GENERATED', 'ISSUED'].includes(cert.status)) {
            res.status(400).json({ error: 'Certificate PDF must be generated before issuance.' });
            return;
        }
        const preference = await models_1.CertificatePreference.findOne({ where: { internId } });
        await cert.update({
            status: 'ISSUED',
            issuedAt: cert.issuedAt || new Date(),
            emailSentAt: new Date(),
        });
        await (0, auditService_1.recordAuditLog)({
            actorUserId: req.user.userId,
            action: 'CERTIFICATE_ISSUED',
            entityType: 'Certificate',
            entityId: cert.id,
            details: { certificateNumber: cert.certificateNumber },
            ipAddress: req.ip,
        });
        await (0, notificationService_1.notifyUser)({
            userId: intern.userId,
            title: 'Certificate Issued',
            message: `Your Nexora Internship Completion Certificate (${cert.certificateNumber}) has been officially issued! You can download it from your dashboard or verify it publicly.`,
            type: 'SUCCESS',
            sendEmail: true,
            emailAddress: preference?.preferredDeliveryEmail || intern.email,
        });
        res.json({ certificate: cert });
    }
    catch (err) {
        console.error('Issue certificate error:', err);
        res.status(500).json({ error: 'Failed to issue certificate' });
    }
});
router.get('/certificates/:internId/download', (0, auth_1.requireRole)('HR_ADMIN', 'SYSTEM_ADMIN'), async (req, res) => {
    const cert = await models_1.Certificate.findOne({ where: { internId: Number(req.params.internId) } });
    if (!cert || !cert.pdfPath || !fs_1.default.existsSync(cert.pdfPath)) {
        res.status(404).json({ error: 'Certificate PDF not found' });
        return;
    }
    res.download(cert.pdfPath, `${cert.certificateNumber}.pdf`);
});
// 6. User Management, Config & Audit Logs (SYSTEM_ADMIN / HR_ADMIN)
router.get('/users', (0, auth_1.requireRole)('SYSTEM_ADMIN'), async (_req, res) => {
    const users = await models_1.User.findAll({
        attributes: ['id', 'username', 'email', 'fullName', 'role', 'isActive', 'mustChangePassword', 'lastLoginAt', 'createdAt'],
        order: [['createdAt', 'DESC']],
    });
    res.json({ users });
});
const createAdminUserSchema = zod_1.z.object({
    username: zod_1.z.string().trim().min(3).max(100),
    email: zod_1.z.string().trim().email(),
    fullName: zod_1.z.string().trim().min(2).max(150),
    password: zod_1.z.string().min(8),
    role: zod_1.z.enum(['HR_ADMIN', 'PROJECT_REVIEWER', 'FINANCE_ADMIN', 'SYSTEM_ADMIN']),
});
router.post('/users', (0, auth_1.requireRole)('SYSTEM_ADMIN'), async (req, res) => {
    const parsed = createAdminUserSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid user payload' });
        return;
    }
    const exists = await models_1.User.findOne({ where: { username: parsed.data.username } });
    if (exists) {
        res.status(409).json({ error: 'Username already exists' });
        return;
    }
    const passwordHash = await bcryptjs_1.default.hash(parsed.data.password, 10);
    const user = await models_1.User.create({
        username: parsed.data.username,
        email: parsed.data.email,
        fullName: parsed.data.fullName,
        passwordHash,
        role: parsed.data.role,
        mustChangePassword: false,
        isActive: true,
    });
    await (0, auditService_1.recordAuditLog)({
        actorUserId: req.user.userId,
        action: 'ADMIN_USER_CREATED',
        entityType: 'User',
        entityId: user.id,
        details: { role: user.role },
        ipAddress: req.ip,
    });
    res.status(201).json({
        user: {
            id: user.id,
            username: user.username,
            email: user.email,
            fullName: user.fullName,
            role: user.role,
            isActive: user.isActive,
        },
    });
});
router.patch('/users/:id', (0, auth_1.requireRole)('SYSTEM_ADMIN'), async (req, res) => {
    const user = await models_1.User.findByPk(Number(req.params.id));
    if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
    }
    const { isActive, role } = req.body;
    await user.update({
        isActive: typeof isActive === 'boolean' ? isActive : user.isActive,
        role: role || user.role,
    });
    await (0, auditService_1.recordAuditLog)({
        actorUserId: req.user.userId,
        action: 'USER_UPDATED',
        entityType: 'User',
        entityId: user.id,
        details: { isActive, role },
        ipAddress: req.ip,
    });
    res.json({ user });
});
router.get('/config', async (_req, res) => {
    const fees = await (0, configService_1.getCertificateFees)();
    const paymentInstructions = await (0, configService_1.getPaymentInstructions)();
    res.json({ fees, paymentInstructions });
});
router.put('/config', (0, auth_1.requireRole)('SYSTEM_ADMIN'), async (req, res) => {
    const { fees, paymentInstructions } = req.body;
    if (fees) {
        await models_1.SystemConfig.upsert({
            key: 'certificate_fees',
            value: JSON.stringify(fees),
            description: 'Certificate format fees in USD',
        });
    }
    if (typeof paymentInstructions === 'string' && paymentInstructions.trim()) {
        await models_1.SystemConfig.upsert({
            key: 'payment_instructions',
            value: paymentInstructions.trim(),
            description: 'Payment instructions displayed to interns',
        });
    }
    await (0, auditService_1.recordAuditLog)({
        actorUserId: req.user.userId,
        action: 'SYSTEM_CONFIG_UPDATED',
        entityType: 'SystemConfig',
        ipAddress: req.ip,
    });
    res.json({
        fees: await (0, configService_1.getCertificateFees)(),
        paymentInstructions: await (0, configService_1.getPaymentInstructions)(),
    });
});
router.get('/audit-logs', (0, auth_1.requireRole)('SYSTEM_ADMIN', 'HR_ADMIN'), async (_req, res) => {
    const logs = await models_1.AuditLog.findAll({
        include: [{ model: models_1.User, as: 'actor', attributes: ['id', 'username', 'fullName', 'role'] }],
        order: [['createdAt', 'DESC']],
        limit: 100,
    });
    res.json({ logs });
});
router.get('/questionnaires', async (_req, res) => {
    const questionnaires = await models_1.Questionnaire.findAll({
        where: { isCurrent: true },
        include: [
            {
                model: models_1.Intern,
                as: 'intern',
                attributes: ['id', 'applicationId', 'fullName', 'email', 'position'],
                include: [{ model: models_1.Department, as: 'department', attributes: ['name'] }],
            },
        ],
        order: [['updatedAt', 'DESC']],
    });
    res.json({ questionnaires });
});
router.get('/assignments', async (_req, res) => {
    const assignments = await models_1.InternAssignment.findAll({
        include: [
            {
                model: models_1.Intern,
                as: 'intern',
                attributes: ['id', 'applicationId', 'fullName', 'email', 'position', 'supervisorName', 'startDate', 'endDate', 'duration'],
                include: [{ model: models_1.Department, as: 'department', attributes: ['name'] }],
            },
            { model: models_1.Project, as: 'project', attributes: ['id', 'title', 'category'] },
        ],
        order: [['assignedAt', 'DESC']],
    });
    res.json({ assignments });
});
router.put('/assignments/:id', (0, auth_1.requireRole)('HR_ADMIN', 'SYSTEM_ADMIN'), async (req, res) => {
    const assignment = await models_1.InternAssignment.findByPk(Number(req.params.id));
    if (!assignment) {
        res.status(404).json({ error: 'Assignment not found' });
        return;
    }
    const { projectId, status } = req.body;
    await assignment.update({
        ...(projectId ? { projectId: Number(projectId) } : {}),
        ...(status ? { status } : {}),
    });
    await (0, auditService_1.recordAuditLog)({
        actorUserId: req.user.userId,
        action: 'ASSIGNMENT_UPDATED',
        entityType: 'InternAssignment',
        entityId: String(assignment.id),
        details: { projectId, status },
        ipAddress: req.ip,
    });
    res.json({ assignment });
});
exports.default = router;
