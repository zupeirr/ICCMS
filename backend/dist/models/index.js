"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SystemConfig = exports.AuditLog = exports.Notification = exports.Certificate = exports.PersonalInfoCorrectionRequest = exports.Feedback = exports.PaymentReceipt = exports.Payment = exports.CertificatePreference = exports.ProjectReview = exports.ProjectSubmission = exports.Questionnaire = exports.InternAssignment = exports.Intern = exports.Project = exports.Department = exports.User = void 0;
exports.initModels = initModels;
const sequelize_1 = require("sequelize");
const database_1 = require("../config/database");
class User extends sequelize_1.Model {
}
exports.User = User;
class Department extends sequelize_1.Model {
}
exports.Department = Department;
class Project extends sequelize_1.Model {
}
exports.Project = Project;
class Intern extends sequelize_1.Model {
}
exports.Intern = Intern;
class InternAssignment extends sequelize_1.Model {
}
exports.InternAssignment = InternAssignment;
class Questionnaire extends sequelize_1.Model {
}
exports.Questionnaire = Questionnaire;
class ProjectSubmission extends sequelize_1.Model {
}
exports.ProjectSubmission = ProjectSubmission;
class ProjectReview extends sequelize_1.Model {
}
exports.ProjectReview = ProjectReview;
class CertificatePreference extends sequelize_1.Model {
}
exports.CertificatePreference = CertificatePreference;
class Payment extends sequelize_1.Model {
}
exports.Payment = Payment;
class PaymentReceipt extends sequelize_1.Model {
}
exports.PaymentReceipt = PaymentReceipt;
class Feedback extends sequelize_1.Model {
}
exports.Feedback = Feedback;
class PersonalInfoCorrectionRequest extends sequelize_1.Model {
}
exports.PersonalInfoCorrectionRequest = PersonalInfoCorrectionRequest;
class Certificate extends sequelize_1.Model {
}
exports.Certificate = Certificate;
class Notification extends sequelize_1.Model {
}
exports.Notification = Notification;
class AuditLog extends sequelize_1.Model {
}
exports.AuditLog = AuditLog;
class SystemConfig extends sequelize_1.Model {
}
exports.SystemConfig = SystemConfig;
function initModels(sequelize = database_1.sequelize) {
    User.init({
        id: { type: sequelize_1.DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
        username: { type: sequelize_1.DataTypes.STRING(100), allowNull: false, unique: true },
        email: { type: sequelize_1.DataTypes.STRING(150), allowNull: false },
        fullName: { type: sequelize_1.DataTypes.STRING(150), allowNull: false },
        passwordHash: { type: sequelize_1.DataTypes.STRING(255), allowNull: false },
        role: {
            type: sequelize_1.DataTypes.ENUM('INTERN', 'HR_ADMIN', 'PROJECT_REVIEWER', 'FINANCE_ADMIN', 'SYSTEM_ADMIN'),
            allowNull: false,
        },
        mustChangePassword: { type: sequelize_1.DataTypes.BOOLEAN, defaultValue: false },
        isActive: { type: sequelize_1.DataTypes.BOOLEAN, defaultValue: true },
        lastLoginAt: { type: sequelize_1.DataTypes.DATE, allowNull: true },
        failedLoginAttempts: { type: sequelize_1.DataTypes.INTEGER, defaultValue: 0 },
        lockedUntil: { type: sequelize_1.DataTypes.DATE, allowNull: true },
        tokenVersion: { type: sequelize_1.DataTypes.INTEGER, defaultValue: 1 },
        twoFactorEnabled: { type: sequelize_1.DataTypes.BOOLEAN, defaultValue: false },
        twoFactorSecret: { type: sequelize_1.DataTypes.STRING(128), allowNull: true },
    }, { sequelize, tableName: 'users', timestamps: true });
    Department.init({
        id: { type: sequelize_1.DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
        name: { type: sequelize_1.DataTypes.STRING(120), allowNull: false },
        code: { type: sequelize_1.DataTypes.STRING(30), allowNull: false, unique: true },
        description: { type: sequelize_1.DataTypes.TEXT, allowNull: true },
    }, { sequelize, tableName: 'departments', timestamps: true });
    Project.init({
        id: { type: sequelize_1.DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
        title: { type: sequelize_1.DataTypes.STRING(180), allowNull: false },
        category: {
            type: sequelize_1.DataTypes.ENUM('ERP', 'Commerce', 'Health System', 'Logistics'),
            allowNull: false,
        },
        description: { type: sequelize_1.DataTypes.TEXT, allowNull: true },
        departmentId: { type: sequelize_1.DataTypes.INTEGER, allowNull: false },
    }, { sequelize, tableName: 'projects', timestamps: true });
    Intern.init({
        id: { type: sequelize_1.DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
        userId: { type: sequelize_1.DataTypes.INTEGER, allowNull: false, unique: true },
        applicationId: { type: sequelize_1.DataTypes.STRING(50), allowNull: false, unique: true },
        fullName: { type: sequelize_1.DataTypes.STRING(150), allowNull: false },
        email: { type: sequelize_1.DataTypes.STRING(150), allowNull: false },
        contactNumber: { type: sequelize_1.DataTypes.STRING(50), allowNull: true },
        country: { type: sequelize_1.DataTypes.STRING(100), allowNull: true },
        city: { type: sequelize_1.DataTypes.STRING(100), allowNull: true },
        university: { type: sequelize_1.DataTypes.STRING(150), allowNull: true },
        fieldOfStudy: { type: sequelize_1.DataTypes.STRING(150), allowNull: true },
        linkedinProfile: { type: sequelize_1.DataTypes.STRING(255), allowNull: true },
        githubProfile: { type: sequelize_1.DataTypes.STRING(255), allowNull: true },
        departmentId: { type: sequelize_1.DataTypes.INTEGER, allowNull: false },
        position: { type: sequelize_1.DataTypes.STRING(120), allowNull: false },
        startDate: { type: sequelize_1.DataTypes.STRING(30), allowNull: false },
        endDate: { type: sequelize_1.DataTypes.STRING(30), allowNull: false },
        duration: { type: sequelize_1.DataTypes.STRING(60), allowNull: false },
        supervisorName: { type: sequelize_1.DataTypes.STRING(120), allowNull: false },
        personalInfoVerified: { type: sequelize_1.DataTypes.BOOLEAN, defaultValue: true },
        correctionApproved: { type: sequelize_1.DataTypes.BOOLEAN, defaultValue: false },
        personalInfoConfirmed: { type: sequelize_1.DataTypes.BOOLEAN, defaultValue: false },
        assignmentConfirmed: { type: sequelize_1.DataTypes.BOOLEAN, defaultValue: false },
    }, { sequelize, tableName: 'interns', timestamps: true });
    InternAssignment.init({
        id: { type: sequelize_1.DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
        internId: { type: sequelize_1.DataTypes.INTEGER, allowNull: false },
        projectId: { type: sequelize_1.DataTypes.INTEGER, allowNull: false },
        supervisorId: { type: sequelize_1.DataTypes.INTEGER, allowNull: true },
        assignedAt: { type: sequelize_1.DataTypes.DATE, defaultValue: sequelize_1.DataTypes.NOW },
        status: { type: sequelize_1.DataTypes.STRING(40), defaultValue: 'ACTIVE' },
    }, { sequelize, tableName: 'intern_assignments', timestamps: true });
    Questionnaire.init({
        id: { type: sequelize_1.DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
        internId: { type: sequelize_1.DataTypes.INTEGER, allowNull: false },
        version: { type: sequelize_1.DataTypes.INTEGER, defaultValue: 1 },
        isCurrent: { type: sequelize_1.DataTypes.BOOLEAN, defaultValue: true },
        status: {
            type: sequelize_1.DataTypes.ENUM('DRAFT', 'SUBMITTED', 'CORRECTION_REQUIRED', 'RESUBMITTED', 'APPROVED'),
            defaultValue: 'DRAFT',
        },
        projectCompletionStatus: {
            type: sequelize_1.DataTypes.ENUM('FULLY_COMPLETED', 'PARTIALLY_COMPLETED', 'NOT_COMPLETED'),
            allowNull: true,
        },
        featuresImplemented: { type: sequelize_1.DataTypes.ENUM('YES', 'PARTIALLY', 'NO'), allowNull: true },
        databaseDesignCompleted: { type: sequelize_1.DataTypes.ENUM('YES', 'NO', 'NA'), allowNull: true },
        backendDevCompleted: { type: sequelize_1.DataTypes.ENUM('YES', 'NO', 'NA'), allowNull: true },
        frontendDevCompleted: { type: sequelize_1.DataTypes.ENUM('YES', 'NO', 'NA'), allowNull: true },
        testingConducted: { type: sequelize_1.DataTypes.BOOLEAN, defaultValue: false },
        documentationPrepared: { type: sequelize_1.DataTypes.BOOLEAN, defaultValue: false },
        requirementsCompleted: { type: sequelize_1.DataTypes.BOOLEAN, defaultValue: false },
        githubSubmitted: { type: sequelize_1.DataTypes.BOOLEAN, defaultValue: false },
        repositoryAccessible: { type: sequelize_1.DataTypes.BOOLEAN, defaultValue: false },
        documentationSubmitted: { type: sequelize_1.DataTypes.BOOLEAN, defaultValue: false },
        finalPresentationCompleted: { type: sequelize_1.DataTypes.BOOLEAN, defaultValue: false },
        supervisorReviewed: { type: sequelize_1.DataTypes.BOOLEAN, defaultValue: false },
        technicalSkillsGained: { type: sequelize_1.DataTypes.TEXT, allowNull: true },
        challengesFaced: { type: sequelize_1.DataTypes.TEXT, allowNull: true },
        improvementsSuggested: { type: sequelize_1.DataTypes.TEXT, allowNull: true },
        declarationAccepted: { type: sequelize_1.DataTypes.BOOLEAN, defaultValue: false },
        submissionReference: { type: sequelize_1.DataTypes.STRING(60), allowNull: true },
        submittedAt: { type: sequelize_1.DataTypes.DATE, allowNull: true },
        reopenedAt: { type: sequelize_1.DataTypes.DATE, allowNull: true },
        correctionReason: { type: sequelize_1.DataTypes.TEXT, allowNull: true },
        responsesJson: { type: sequelize_1.DataTypes.TEXT, allowNull: true },
    }, { sequelize, tableName: 'questionnaires', timestamps: true });
    ProjectSubmission.init({
        id: { type: sequelize_1.DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
        internId: { type: sequelize_1.DataTypes.INTEGER, allowNull: false },
        questionnaireId: { type: sequelize_1.DataTypes.INTEGER, allowNull: true },
        projectTitle: { type: sequelize_1.DataTypes.STRING(200), allowNull: true },
        technologiesUsed: { type: sequelize_1.DataTypes.STRING(500), allowNull: true },
        completedModules: { type: sequelize_1.DataTypes.TEXT, allowNull: true },
        remainingTasks: { type: sequelize_1.DataTypes.TEXT, allowNull: true },
        githubRepoUrl: { type: sequelize_1.DataTypes.STRING(500), allowNull: false },
        documentationUrl: { type: sequelize_1.DataTypes.STRING(500), allowNull: false },
        apiDocsUrl: { type: sequelize_1.DataTypes.STRING(500), allowNull: true },
        demoVideoUrl: { type: sequelize_1.DataTypes.STRING(500), allowNull: true },
        finalSubmissionUrl: { type: sequelize_1.DataTypes.STRING(500), allowNull: true },
        descriptionOfWork: { type: sequelize_1.DataTypes.TEXT, allowNull: false },
        documentationFilePath: { type: sequelize_1.DataTypes.STRING(500), allowNull: true },
        documentationFileName: { type: sequelize_1.DataTypes.STRING(255), allowNull: true },
        erdFilePath: { type: sequelize_1.DataTypes.STRING(500), allowNull: true },
        erdFileName: { type: sequelize_1.DataTypes.STRING(255), allowNull: true },
        finalReportPath: { type: sequelize_1.DataTypes.STRING(500), allowNull: true },
        finalReportName: { type: sequelize_1.DataTypes.STRING(255), allowNull: true },
        presentationPath: { type: sequelize_1.DataTypes.STRING(500), allowNull: true },
        presentationName: { type: sequelize_1.DataTypes.STRING(255), allowNull: true },
        supportingDocPath: { type: sequelize_1.DataTypes.STRING(500), allowNull: true },
        supportingDocName: { type: sequelize_1.DataTypes.STRING(255), allowNull: true },
        evaluationStatus: {
            type: sequelize_1.DataTypes.ENUM('NOT_SUBMITTED', 'SUBMITTED', 'UNDER_EVALUATION', 'CORRECTION_REQUIRED', 'RESUBMITTED', 'APPROVED', 'REJECTED'),
            defaultValue: 'SUBMITTED',
        },
        submittedAt: { type: sequelize_1.DataTypes.DATE, defaultValue: sequelize_1.DataTypes.NOW },
    }, { sequelize, tableName: 'project_submissions', timestamps: true });
    ProjectReview.init({
        id: { type: sequelize_1.DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
        projectSubmissionId: { type: sequelize_1.DataTypes.INTEGER, allowNull: false },
        reviewerId: { type: sequelize_1.DataTypes.INTEGER, allowNull: false },
        decision: {
            type: sequelize_1.DataTypes.ENUM('NOT_SUBMITTED', 'SUBMITTED', 'UNDER_EVALUATION', 'CORRECTION_REQUIRED', 'RESUBMITTED', 'APPROVED', 'REJECTED'),
            allowNull: false,
        },
        technicalScore: { type: sequelize_1.DataTypes.INTEGER, allowNull: true },
        functionalityScore: { type: sequelize_1.DataTypes.INTEGER, allowNull: true },
        codeQualityScore: { type: sequelize_1.DataTypes.INTEGER, allowNull: true },
        problemSolvingScore: { type: sequelize_1.DataTypes.INTEGER, allowNull: true },
        documentationScore: { type: sequelize_1.DataTypes.INTEGER, allowNull: true },
        presentationScore: { type: sequelize_1.DataTypes.INTEGER, allowNull: true },
        totalScore: { type: sequelize_1.DataTypes.INTEGER, allowNull: true },
        comments: { type: sequelize_1.DataTypes.TEXT, allowNull: false },
        reviewedAt: { type: sequelize_1.DataTypes.DATE, defaultValue: sequelize_1.DataTypes.NOW },
    }, { sequelize, tableName: 'project_reviews', timestamps: true });
    CertificatePreference.init({
        id: { type: sequelize_1.DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
        internId: { type: sequelize_1.DataTypes.INTEGER, allowNull: false, unique: true },
        format: {
            type: sequelize_1.DataTypes.ENUM('DIGITAL', 'PRINTED', 'DIGITAL_AND_PRINTED'),
            allowNull: false,
        },
        nameOnCertificate: { type: sequelize_1.DataTypes.STRING(150), allowNull: false },
        preferredDeliveryEmail: { type: sequelize_1.DataTypes.STRING(150), allowNull: false },
        linkedinProfile: { type: sequelize_1.DataTypes.STRING(255), allowNull: true },
        feeAmount: { type: sequelize_1.DataTypes.FLOAT, allowNull: false },
    }, { sequelize, tableName: 'certificate_preferences', timestamps: true });
    Payment.init({
        id: { type: sequelize_1.DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
        internId: { type: sequelize_1.DataTypes.INTEGER, allowNull: false },
        certificatePreferenceId: { type: sequelize_1.DataTypes.INTEGER, allowNull: true },
        certificateFormat: {
            type: sequelize_1.DataTypes.ENUM('DIGITAL', 'PRINTED', 'DIGITAL_AND_PRINTED'),
            allowNull: false,
        },
        expectedAmount: { type: sequelize_1.DataTypes.FLOAT, allowNull: false },
        paymentMethod: { type: sequelize_1.DataTypes.STRING(80), allowNull: false },
        transactionReference: { type: sequelize_1.DataTypes.STRING(120), allowNull: false },
        paymentDate: { type: sequelize_1.DataTypes.STRING(30), allowNull: false },
        remarks: { type: sequelize_1.DataTypes.TEXT, allowNull: true },
        status: {
            type: sequelize_1.DataTypes.ENUM('NOT_PAID', 'PAYMENT_SUBMITTED', 'UNDER_VERIFICATION', 'VERIFIED', 'REJECTED'),
            defaultValue: 'PAYMENT_SUBMITTED',
        },
        verifiedBy: { type: sequelize_1.DataTypes.INTEGER, allowNull: true },
        verifiedAt: { type: sequelize_1.DataTypes.DATE, allowNull: true },
        rejectionReason: { type: sequelize_1.DataTypes.TEXT, allowNull: true },
        submittedAt: { type: sequelize_1.DataTypes.DATE, defaultValue: sequelize_1.DataTypes.NOW },
    }, { sequelize, tableName: 'payments', timestamps: true });
    PaymentReceipt.init({
        id: { type: sequelize_1.DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
        paymentId: { type: sequelize_1.DataTypes.INTEGER, allowNull: false },
        originalFilename: { type: sequelize_1.DataTypes.STRING(255), allowNull: false },
        storedFilename: { type: sequelize_1.DataTypes.STRING(255), allowNull: false },
        mimeType: { type: sequelize_1.DataTypes.STRING(100), allowNull: false },
        fileSize: { type: sequelize_1.DataTypes.INTEGER, allowNull: false },
        storagePath: { type: sequelize_1.DataTypes.STRING(500), allowNull: false },
        uploadedAt: { type: sequelize_1.DataTypes.DATE, defaultValue: sequelize_1.DataTypes.NOW },
    }, { sequelize, tableName: 'payment_receipts', timestamps: true });
    Feedback.init({
        id: { type: sequelize_1.DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
        internId: { type: sequelize_1.DataTypes.INTEGER, allowNull: false, unique: true },
        overallExperience: { type: sequelize_1.DataTypes.INTEGER, allowNull: true },
        projectRelevance: { type: sequelize_1.DataTypes.INTEGER, allowNull: true },
        technicalGuidance: { type: sequelize_1.DataTypes.INTEGER, allowNull: true },
        communicationSupport: { type: sequelize_1.DataTypes.INTEGER, allowNull: true },
        programmeOrganization: { type: sequelize_1.DataTypes.INTEGER, allowNull: true },
        supervisionQuality: { type: sequelize_1.DataTypes.INTEGER, allowNull: true },
        requirementClarity: { type: sequelize_1.DataTypes.INTEGER, allowNull: true },
        mostValuableExperience: { type: sequelize_1.DataTypes.TEXT, allowNull: true },
        technicalChallenges: { type: sequelize_1.DataTypes.TEXT, allowNull: true },
        skillsDeveloped: { type: sequelize_1.DataTypes.TEXT, allowNull: true },
        recommendations: { type: sequelize_1.DataTypes.TEXT, allowNull: true },
        wouldRecommend: { type: sequelize_1.DataTypes.BOOLEAN, allowNull: true },
        recommendReason: { type: sequelize_1.DataTypes.TEXT, allowNull: true },
    }, { sequelize, tableName: 'feedback', timestamps: true });
    PersonalInfoCorrectionRequest.init({
        id: { type: sequelize_1.DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
        internId: { type: sequelize_1.DataTypes.INTEGER, allowNull: false },
        requestedFullName: { type: sequelize_1.DataTypes.STRING(150), allowNull: true },
        requestedEmail: { type: sequelize_1.DataTypes.STRING(150), allowNull: true },
        requestedContactNumber: { type: sequelize_1.DataTypes.STRING(50), allowNull: true },
        requestedLinkedinProfile: { type: sequelize_1.DataTypes.STRING(255), allowNull: true },
        reason: { type: sequelize_1.DataTypes.TEXT, allowNull: false },
        status: { type: sequelize_1.DataTypes.ENUM('PENDING', 'APPROVED', 'REJECTED'), defaultValue: 'PENDING' },
        reviewedBy: { type: sequelize_1.DataTypes.INTEGER, allowNull: true },
        reviewedAt: { type: sequelize_1.DataTypes.DATE, allowNull: true },
        reviewNotes: { type: sequelize_1.DataTypes.TEXT, allowNull: true },
    }, { sequelize, tableName: 'personal_info_corrections', timestamps: true });
    Certificate.init({
        id: { type: sequelize_1.DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
        internId: { type: sequelize_1.DataTypes.INTEGER, allowNull: false, unique: true },
        certificateNumber: { type: sequelize_1.DataTypes.STRING(60), allowNull: false, unique: true },
        certificateType: {
            type: sequelize_1.DataTypes.ENUM('DIGITAL', 'PRINTED', 'DIGITAL_AND_PRINTED'),
            allowNull: false,
        },
        recipientName: { type: sequelize_1.DataTypes.STRING(150), allowNull: false },
        status: {
            type: sequelize_1.DataTypes.ENUM('NOT_ELIGIBLE', 'PENDING_APPROVAL', 'APPROVED', 'GENERATED', 'ISSUED'),
            defaultValue: 'NOT_ELIGIBLE',
        },
        approvedBy: { type: sequelize_1.DataTypes.INTEGER, allowNull: true },
        approvedAt: { type: sequelize_1.DataTypes.DATE, allowNull: true },
        generatedAt: { type: sequelize_1.DataTypes.DATE, allowNull: true },
        issuedAt: { type: sequelize_1.DataTypes.DATE, allowNull: true },
        pdfPath: { type: sequelize_1.DataTypes.STRING(500), allowNull: true },
        emailSentAt: { type: sequelize_1.DataTypes.DATE, allowNull: true },
    }, { sequelize, tableName: 'certificates', timestamps: true });
    Notification.init({
        id: { type: sequelize_1.DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
        userId: { type: sequelize_1.DataTypes.INTEGER, allowNull: false },
        title: { type: sequelize_1.DataTypes.STRING(150), allowNull: false },
        message: { type: sequelize_1.DataTypes.TEXT, allowNull: false },
        type: { type: sequelize_1.DataTypes.ENUM('INFO', 'SUCCESS', 'WARNING', 'ERROR'), defaultValue: 'INFO' },
        isRead: { type: sequelize_1.DataTypes.BOOLEAN, defaultValue: false },
        emailSent: { type: sequelize_1.DataTypes.BOOLEAN, defaultValue: false },
    }, { sequelize, tableName: 'notifications', timestamps: true });
    AuditLog.init({
        id: { type: sequelize_1.DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
        actorUserId: { type: sequelize_1.DataTypes.INTEGER, allowNull: true },
        action: { type: sequelize_1.DataTypes.STRING(120), allowNull: false },
        entityType: { type: sequelize_1.DataTypes.STRING(80), allowNull: false },
        entityId: { type: sequelize_1.DataTypes.STRING(80), allowNull: true },
        details: { type: sequelize_1.DataTypes.TEXT, allowNull: true },
        ipAddress: { type: sequelize_1.DataTypes.STRING(64), allowNull: true },
    }, { sequelize, tableName: 'audit_logs', timestamps: true });
    SystemConfig.init({
        id: { type: sequelize_1.DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
        key: { type: sequelize_1.DataTypes.STRING(100), allowNull: false, unique: true },
        value: { type: sequelize_1.DataTypes.TEXT, allowNull: false },
        description: { type: sequelize_1.DataTypes.STRING(255), allowNull: true },
    }, { sequelize, tableName: 'system_configs', timestamps: true });
    // Associations
    User.hasOne(Intern, { foreignKey: 'userId', as: 'internProfile' });
    Intern.belongsTo(User, { foreignKey: 'userId', as: 'user' });
    Department.hasMany(Project, { foreignKey: 'departmentId', as: 'projects' });
    Project.belongsTo(Department, { foreignKey: 'departmentId', as: 'department' });
    Department.hasMany(Intern, { foreignKey: 'departmentId', as: 'interns' });
    Intern.belongsTo(Department, { foreignKey: 'departmentId', as: 'department' });
    Intern.hasMany(InternAssignment, { foreignKey: 'internId', as: 'assignments' });
    InternAssignment.belongsTo(Intern, { foreignKey: 'internId', as: 'intern' });
    Project.hasMany(InternAssignment, { foreignKey: 'projectId', as: 'assignments' });
    InternAssignment.belongsTo(Project, { foreignKey: 'projectId', as: 'project' });
    User.hasMany(InternAssignment, { foreignKey: 'supervisorId', as: 'supervisedAssignments' });
    InternAssignment.belongsTo(User, { foreignKey: 'supervisorId', as: 'supervisor' });
    Intern.hasMany(Questionnaire, { foreignKey: 'internId', as: 'questionnaires' });
    Questionnaire.belongsTo(Intern, { foreignKey: 'internId', as: 'intern' });
    Intern.hasMany(ProjectSubmission, { foreignKey: 'internId', as: 'projectSubmissions' });
    ProjectSubmission.belongsTo(Intern, { foreignKey: 'internId', as: 'intern' });
    Questionnaire.hasOne(ProjectSubmission, { foreignKey: 'questionnaireId', as: 'projectSubmission' });
    ProjectSubmission.belongsTo(Questionnaire, { foreignKey: 'questionnaireId', as: 'questionnaire' });
    ProjectSubmission.hasMany(ProjectReview, { foreignKey: 'projectSubmissionId', as: 'reviews' });
    ProjectReview.belongsTo(ProjectSubmission, { foreignKey: 'projectSubmissionId', as: 'submission' });
    User.hasMany(ProjectReview, { foreignKey: 'reviewerId', as: 'reviewsGiven' });
    ProjectReview.belongsTo(User, { foreignKey: 'reviewerId', as: 'reviewer' });
    Intern.hasOne(CertificatePreference, { foreignKey: 'internId', as: 'certificatePreference' });
    CertificatePreference.belongsTo(Intern, { foreignKey: 'internId', as: 'intern' });
    Intern.hasMany(Payment, { foreignKey: 'internId', as: 'payments' });
    Payment.belongsTo(Intern, { foreignKey: 'internId', as: 'intern' });
    CertificatePreference.hasMany(Payment, { foreignKey: 'certificatePreferenceId', as: 'payments' });
    Payment.belongsTo(CertificatePreference, { foreignKey: 'certificatePreferenceId', as: 'certificatePreference' });
    User.hasMany(Payment, { foreignKey: 'verifiedBy', as: 'verifiedPayments' });
    Payment.belongsTo(User, { foreignKey: 'verifiedBy', as: 'verifier' });
    Payment.hasMany(PaymentReceipt, { foreignKey: 'paymentId', as: 'receipts' });
    PaymentReceipt.belongsTo(Payment, { foreignKey: 'paymentId', as: 'payment' });
    Intern.hasOne(Feedback, { foreignKey: 'internId', as: 'feedback' });
    Feedback.belongsTo(Intern, { foreignKey: 'internId', as: 'intern' });
    Intern.hasMany(PersonalInfoCorrectionRequest, { foreignKey: 'internId', as: 'correctionRequests' });
    PersonalInfoCorrectionRequest.belongsTo(Intern, { foreignKey: 'internId', as: 'intern' });
    Intern.hasOne(Certificate, { foreignKey: 'internId', as: 'certificate' });
    Certificate.belongsTo(Intern, { foreignKey: 'internId', as: 'intern' });
    User.hasMany(Certificate, { foreignKey: 'approvedBy', as: 'approvedCertificates' });
    Certificate.belongsTo(User, { foreignKey: 'approvedBy', as: 'approver' });
    User.hasMany(Notification, { foreignKey: 'userId', as: 'notifications' });
    Notification.belongsTo(User, { foreignKey: 'userId', as: 'user' });
    User.hasMany(AuditLog, { foreignKey: 'actorUserId', as: 'auditLogs' });
    AuditLog.belongsTo(User, { foreignKey: 'actorUserId', as: 'actor' });
}
