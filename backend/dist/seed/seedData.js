"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ensureSeeded = ensureSeeded;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const models_1 = require("../models");
const pdfService_1 = require("../services/pdfService");
const INTERN_ROSTER = [
    { appId: 'NXT-2026-01132', fullName: 'Barkot Solomon', email: 'barkotsolomon5@gmail.com', contact: '093-888-7604', projectKey: null },
    { appId: 'NXT-2026-01148', fullName: 'Abenezer Yirgalem', email: 'abenezeryirgalem0@gmail.com', contact: '', projectKey: null },
    { appId: 'NXT-2026-01130', fullName: 'Avinash Manawadkar', email: 'avinashmanawadkar@gmail.com', contact: '8262821193', projectKey: null },
    { appId: 'NXT-2026-01129', fullName: 'Samson Agbenyo', email: 'samson.agbenyoo@gmail.com', contact: '', projectKey: null },
    { appId: 'NXT-2026-01136', fullName: 'Saviour Ben', email: 'saviourben177@gmail.com', contact: '234 708 056 9565', projectKey: null },
    { appId: 'NXT-2026-01165', fullName: 'Abdul Rafay', email: 'is.rafay786@gmail.com', contact: '92 323 8522500', projectKey: null },
    { appId: 'NXT-2026-01115', fullName: 'Abebech Debebe', email: 'abebechehite@gmail.com', contact: '251967796670', projectKey: null },
    { appId: 'NXT-2026-01178', fullName: 'Aditya Tallhari', email: 'adityatallhari79@gmail.com', contact: '91-7972163624', projectKey: null },
    { appId: 'NXT-2026-01137', fullName: 'Afolabi Adedeji', email: 'afolabiadedeji351@gmail.com', contact: '(+234) 8106918387', projectKey: null },
    { appId: 'NXT-2026-01157', fullName: 'Akanksha Kumari', email: 'thakurakanksha0221@gmail.com', contact: '91-8092443181', projectKey: null },
    { appId: 'NXT-2026-01159', fullName: 'Amritanshu Pandey', email: 'amritanshupandey689@gmail.com', contact: '9113495930', projectKey: null },
    { appId: 'NXT-2026-01158', fullName: 'Ansh Kumar', email: 'anshsinghapa@gmail.com', contact: '91-8887592949', projectKey: null },
    { appId: 'NXT-2026-01138', fullName: 'Arindam Roy', email: 'ar867027@gmail.com', contact: '', projectKey: null },
    { appId: 'NXT-2026-01166', fullName: 'Ayush Kumar', email: 'ayushkumar68824@gmail.com', contact: '', projectKey: null },
    { appId: 'NXT-2026-01168', fullName: 'BOBBY', email: 'itsmeasius@gmail.com', contact: '91 9315405304', projectKey: null },
    { appId: 'NXT-2026-01135', fullName: 'Cherenet Degefe', email: 'chernetdegefe6@gmail.com', contact: '983099784', projectKey: 'Commerce', githubUrl: 'https://github.com/cherab19/Nexora-commerce-cherenet', devApproved: true },
    { appId: 'NXT-2026-01152', fullName: 'Davi Monteles', email: 'davimonteles62@gmail.com', contact: '', projectKey: null },
    { appId: 'NXT-2026-01125', fullName: 'Dawit Dargie', email: 'dawitdargie2@gmail.com', contact: '251902385757', projectKey: null },
    { appId: 'NXT-2026-01145', fullName: 'Derick Rono', email: 'primederickrono@gmail.com', contact: '254 117 172 7212', projectKey: null },
    { appId: 'NXT-2026-01140', fullName: 'Eden Sahlie', email: 'edensahlie19@gmail.com', contact: '251963184017', projectKey: 'Commerce', githubUrl: 'https://github.com/Eden1916/nexora-commerce-eden-sahlie', stage: 'Development', devApproved: true },
    { appId: 'NXT-2026-01153', fullName: 'EMMANUEL EJEREJE', email: 'uchivwoghene@gmail.com', contact: '234 915 554 5277', projectKey: null },
    { appId: 'NXT-2026-01170', fullName: 'FatmaAhmed', email: 'fatmaahmedalimacalin@gmail.com', contact: '252 61 7289900', projectKey: null },
    { appId: 'NXT-2026-01156', fullName: 'Firomsa Girma', email: 'firomsa.girma97@gmail.com', contact: '967955159', projectKey: 'ERP', githubUrl: 'https://github.com/fromsagirma/nexora-erp', stage: 'Development', devApproved: true },
    { appId: 'NXT-2026-01142', fullName: 'Gilbish Kosma', email: 'gilbeeshkosma15@gmail.com', contact: '', projectKey: null },
    { appId: 'NXT-2026-01123', fullName: 'Gyanendra Aryal', email: 'aryalgyanendra8@gmail.com', contact: '', projectKey: null },
    { appId: 'NXT-2026-01116', fullName: 'Hajera Abdur Raof', email: 'hajeraabdurraof123@gmail.com', contact: '917207589937', projectKey: null },
    { appId: 'NXT-2026-01121', fullName: 'Hara Dejene Leta', email: 'haradejeneleta@gmail.com', contact: '251961951206', projectKey: null },
    { appId: 'NXT-2026-01155', fullName: 'Harshit Verma', email: 'harshitverma84476@gmail.com', contact: '91-9311631709', projectKey: null },
    { appId: 'NXT-2026-01179', fullName: 'Ibrahim Ahmed', email: 'ibrahimshaykh05@gmail.com', contact: '92 316 4050504', projectKey: null },
    { appId: 'NXT-2026-01151', fullName: 'Johnston Purathoor', email: '2007.johnston@gmail.com', contact: '', projectKey: null },
    { appId: 'NXT-2026-01149', fullName: 'Kafewo Ajiguabom', email: 'kafewo.ajiguabom@nexoratech.software', contact: '0902 711 0285', projectKey: null },
    { appId: 'NXT-2026-01126', fullName: 'Kirubel Solomon', email: 'kirubelsolomon2005@gmail.com', contact: '251925056866', projectKey: null },
    { appId: 'NXT-2026-01134', fullName: 'Kiya zewdu', email: 'kiyazewdut@gmail.com', contact: '251-9822-10344', projectKey: null },
    { appId: 'NXT-2026-01118', fullName: 'KURUVA PREMA', email: 'premmkuruva@gmail.com', contact: '', projectKey: null },
    { appId: 'NXT-2026-01144', fullName: 'Lakshya Sharma', email: 'lakshya8112003@gmail.com', contact: '91-8875413908', projectKey: null },
    { appId: 'NXT-2026-01127', fullName: 'Leoul Zerihun', email: 'leoulzerihun06@gmail.com', contact: '', projectKey: null },
    { appId: 'NXT-2026-01169', fullName: 'Malak Moustafa', email: 'malak.m.abdelwahab05@gmail.com', contact: '20 1011560149', projectKey: null },
    { appId: 'NXT-2026-01171', fullName: 'Mandeep Singh', email: 's20fe5gcafe@gmail.com', contact: '918708513764', projectKey: null },
    { appId: 'NXT-2026-01133', fullName: 'Mayur K', email: 'work.mayurbm@gmail.com', contact: '', projectKey: null },
    { appId: 'NXT-2026-01162', fullName: 'MINAHIL SHARIF', email: 'minahilsharif28@gmail.com', contact: '092-309-4900205', projectKey: null },
    { appId: 'NXT-2026-01173', fullName: 'Mohammad Mahtab', email: 'mahtabmohd2005@gmail.com', contact: '', projectKey: null },
    { appId: 'NXT-2026-01154', fullName: 'MTS Varma', email: 'mtsv1994@gmail.com', contact: '91-9948996737', projectKey: null },
    { appId: 'NXT-2026-01176', fullName: 'Mudit Choudhary', email: 'mudit292005@gmail.com', contact: '', projectKey: null },
    { appId: 'NXT-2026-01147', fullName: 'Munashe Mash', email: 'munashemash71@gmail.com', contact: '27 68 049 3526', projectKey: null },
    { appId: 'NXT-2026-01160', fullName: 'Musab Abduljebar', email: 'musabajebar@gmail.com', contact: '251947647208', projectKey: 'ERP', githubUrl: 'https://github.com/MUSABAJ/Nexora-erp', devApproved: true },
    { appId: 'NXT-2026-01164', fullName: 'Mussie Ferede', email: 'mussieferede75@gmail.com', contact: '251-995739279', projectKey: 'Health System' },
    { appId: 'NXT-2026-01184', fullName: 'Naitik Raj', email: 'rajnaitikone@gmail.com', contact: '091-9798241580', projectKey: 'ERP', githubUrl: 'https://github.com/naitik-raj17/nexora-erp', stage: 'Development', devApproved: true },
    { appId: 'NXT-2026-01163', fullName: 'Om Singh', email: 'singhom931@gmail.com', contact: '918655417452', projectKey: null },
    { appId: 'NXT-2026-01181', fullName: 'Pradnesh R', email: 'pradnesh.r1@gmail.com', contact: '', projectKey: null },
    { appId: 'NXT-2026-01185', fullName: 'Ramakrishnan A', email: 'krishna451818@gmail.com', contact: '91 6383499763', projectKey: null },
    { appId: 'NXT-2026-01167', fullName: 'RAUSHAN KUMAR', email: 'raushankrsinha2004@gmail.com', contact: '91 6203004345', projectKey: null },
    { appId: 'NXT-2026-01131', fullName: 'Rihobot ELias', email: 'rihobotelias123@gmail.com', contact: '', projectKey: 'Health System', githubUrl: 'https://github.com/Robinadev/Nexora-Health-Rihobot', stage: 'Proposal Under Review', devApproved: false },
    { appId: 'NXT-2026-01139', fullName: 'Rohith V S', email: 'rohith.s54321@gmail.com', contact: '91-9361107637', projectKey: null },
    { appId: 'NXT-2026-01183', fullName: 'Saim Saeed', email: 'saeedsaim299@gmail.com', contact: '', projectKey: null },
    { appId: 'NXT-2026-01122', fullName: 'Salma Subeer', email: 'salmasubeer851@gmail.com', contact: '252636436506', projectKey: null },
    { appId: 'NXT-2026-01117', fullName: 'Samuel Tenagne', email: 'samueltenagne1995@gmail.com', contact: '251980055560', projectKey: null },
    { appId: 'NXT-2026-01150', fullName: 'Sekharendu Dey', email: 'sekharendudey12@gmail.com', contact: '91 9051787037', projectKey: null },
    { appId: 'NXT-2026-01175', fullName: 'Shaik Mohammed', email: 'ysyaseen03@gmail.com', contact: '918919905457', projectKey: null },
    { appId: 'NXT-2026-01182', fullName: 'Shaked Segev', email: 'shakedsegev@gmail.com', contact: '543423048', projectKey: null },
    { appId: 'NXT-2026-01143', fullName: 'Shakshi Soni', email: 'shakshi.soni.1809@gmail.com', contact: '91 93607 88675', projectKey: null },
    { appId: 'NXT-2026-01174', fullName: 'Shaurya Sharma', email: 'shauryasha090@gmail.com', contact: '91 9339492683', projectKey: null },
    { appId: 'NXT-2026-01146', fullName: 'Shile Faleti', email: 'phalayteesulaimon@gmail.com', contact: '', projectKey: 'Health System' },
    { appId: 'NXT-2026-01128', fullName: 'shubham singh', email: 'shubhamsingh10september@gmail.com', contact: '8299462984', projectKey: null },
    { appId: 'NXT-2026-01161', fullName: 'Sumit Debroy', email: 'sroydeb2022@gmail.com', contact: '9862522772', projectKey: null },
    { appId: 'NXT-2026-01141', fullName: 'Tsion Kinde', email: 'tsionkinde275@gmail.com', contact: '251965598828', projectKey: 'Logistics', githubUrl: 'https://github.com/tsionkinde/nexora-logistics', stage: 'Proposal Under Review', devApproved: true },
    { appId: 'NXT-2026-01172', fullName: 'vinith D C', email: 'vinithdc@gmail.com', contact: '', projectKey: null },
    { appId: 'NXT-2026-01180', fullName: 'Vishal Kumar', email: 'vishal7889062265@gmail.com', contact: '', projectKey: null },
    { appId: 'NXT-2026-01177', fullName: 'Vishwa M', email: 'mvishwa270@gmail.com', contact: '9345676311', projectKey: null },
    { appId: 'NXT-2026-01124', fullName: 'Yogeshwaran', email: 'yogeshwaran2755@gmail.com', contact: '91-8754020931', projectKey: 'ERP', githubUrl: 'https://github.com/yogeshjames/nexora-erp', stage: 'Development', devApproved: true },
    { appId: 'NXT-2026-01119', fullName: 'Yoseph Birhanu', email: 'byoload@gmail.com', contact: '251905263719', projectKey: null },
    { appId: 'NXT-2026-01186', fullName: 'Semira Bereka', email: 'www.semirabereka135@gmail.com', contact: '', projectKey: 'Logistics', githubUrl: 'https://github.com/semura135/nexora-logistics-semira-bereka', stage: 'Proposal Under Review', devApproved: true },
    { appId: 'NXT-2026-01188', fullName: 'Melkamu Tsegaye', email: 'melktsega77@gmail.com', contact: '251 994 752 123', projectKey: null },
];
async function ensureSeeded() {
    const userCount = await models_1.User.count();
    if (userCount > 0)
        return;
    // System Config
    await models_1.SystemConfig.bulkCreate([
        {
            key: 'certificate_fees',
            value: JSON.stringify({ DIGITAL: 25, PRINTED: 45, DIGITAL_AND_PRINTED: 60 }),
            description: 'Certificate format fees in USD',
        },
        {
            key: 'payment_instructions',
            value: 'Transfer the exact certificate fee to Nexora Commercial Bank (Acct: 1004589201, Name: Nexora Technologies Ltd) or Mobile Money (NEXORA-CERT). Include your Application ID in the reference and upload your receipt (JPG, PNG, or PDF, max 5 MB).',
            description: 'Payment instructions displayed to interns',
        },
    ]);
    // Departments
    const engDept = await models_1.Department.create({ name: 'Software Engineering', code: 'ENG', description: 'Full-stack and platform engineering' });
    const prodDept = await models_1.Department.create({ name: 'Product & Systems', code: 'PRD', description: 'Enterprise product architecture' });
    const dataDept = await models_1.Department.create({ name: 'Data & Analytics', code: 'DAI', description: 'Business intelligence and AI systems' });
    const cloudDept = await models_1.Department.create({ name: 'Cloud & Infrastructure', code: 'CLD', description: 'DevOps and logistics automation' });
    // Projects (ERP, Commerce, Health System, Logistics)
    const erpProj = await models_1.Project.create({
        title: 'Nexora ERP',
        category: 'ERP',
        description: 'Core financial, HR, and inventory ERP modules.',
        departmentId: engDept.id,
    });
    const commerceProj = await models_1.Project.create({
        title: 'Nexora E-Commerce',
        category: 'Commerce',
        description: 'Multi-tenant storefront and order fulfillment APIs.',
        departmentId: prodDept.id,
    });
    const healthProj = await models_1.Project.create({
        title: 'Nexora Health System',
        category: 'Health System',
        description: 'Patient intake, scheduling, and clinical records portal.',
        departmentId: dataDept.id,
    });
    const logisticsProj = await models_1.Project.create({
        title: 'Nexora Logistics',
        category: 'Logistics',
        description: 'Dispatch optimization and shipment tracking platform.',
        departmentId: cloudDept.id,
    });
    const projectMap = {
        ERP: erpProj,
        Commerce: commerceProj,
        'Health System': healthProj,
        Logistics: logisticsProj,
    };
    // Single Administrator Access Login
    const sysAdminUser = await models_1.User.create({
        username: 'sysadmin',
        email: 'admin@nexoratech.software',
        fullName: 'Nexora System Administrator',
        passwordHash: await bcryptjs_1.default.hash('Admin@2026!', 10),
        role: 'SYSTEM_ADMIN',
        mustChangePassword: false,
        isActive: true,
    });
    const reviewerUser = sysAdminUser;
    const financeUser = sysAdminUser;
    // One Dedicated Test Intern Access
    const testInternUser = await models_1.User.create({
        username: 'NXT-2026-00001',
        email: 'test.intern@nexoratech.software',
        fullName: 'Test Intern',
        passwordHash: await bcryptjs_1.default.hash('TestIntern@2026!', 10),
        role: 'INTERN',
        mustChangePassword: false,
        isActive: true,
    });
    const testIntern = await models_1.Intern.create({
        userId: testInternUser.id,
        applicationId: 'NXT-2026-00001',
        fullName: 'Test Intern',
        email: 'test.intern@nexoratech.software',
        contactNumber: '+1-555-0001',
        departmentId: commerceProj.departmentId,
        position: 'Full-Stack Developer',
        startDate: 'Official assigned start date',
        endDate: '2026-Nov-20',
        duration: '2 Months',
        supervisorName: 'Nexora System Administrator',
        personalInfoVerified: true,
    });
    await models_1.InternAssignment.create({
        internId: testIntern.id,
        projectId: commerceProj.id,
        supervisorId: sysAdminUser.id,
        status: 'In Progress',
    });
    // Import all 72 interns from Nexora Intern Tracker
    for (const entry of INTERN_ROSTER) {
        const passwordHash = await bcryptjs_1.default.hash(entry.appId, 8);
        const assignedProject = entry.projectKey ? projectMap[entry.projectKey] : erpProj;
        const deptId = assignedProject.departmentId;
        const user = await models_1.User.create({
            username: entry.appId,
            email: entry.email,
            fullName: entry.fullName,
            passwordHash,
            role: 'INTERN',
            mustChangePassword: true,
            isActive: true,
        });
        const intern = await models_1.Intern.create({
            userId: user.id,
            applicationId: entry.appId,
            fullName: entry.fullName,
            email: entry.email,
            contactNumber: entry.contact || null,
            departmentId: deptId,
            position: 'Full-Stack Developer',
            startDate: '2026-06-01',
            endDate: '2026-11-30',
            duration: '6 Months',
            supervisorName: 'Marcus Chen',
            personalInfoVerified: true,
        });
        await models_1.InternAssignment.create({
            internId: intern.id,
            projectId: assignedProject.id,
            supervisorId: reviewerUser.id,
            status: entry.appId === 'NXT-2026-01135' ? 'COMPLETED' : 'ACTIVE',
        });
        // Cherenet Degefe (NXT-2026-01135): sample fully approved & certificate issued for verification
        if (entry.appId === 'NXT-2026-01135') {
            const q = await models_1.Questionnaire.create({
                internId: intern.id,
                version: 1,
                isCurrent: true,
                status: 'APPROVED',
                projectCompletionStatus: 'FULLY_COMPLETED',
                requirementsCompleted: true,
                githubSubmitted: true,
                repositoryAccessible: true,
                documentationSubmitted: true,
                finalPresentationCompleted: true,
                supervisorReviewed: true,
                declarationAccepted: true,
                submissionReference: 'NXT-SUB-2026-C1135',
                submittedAt: new Date(),
            });
            const sub = await models_1.ProjectSubmission.create({
                internId: intern.id,
                questionnaireId: q.id,
                githubRepoUrl: entry.githubUrl,
                documentationUrl: 'https://docs.nexoratech.software/commerce',
                descriptionOfWork: 'Completed Nexora E-Commerce full-stack modules, catalog, cart, and order management.',
                evaluationStatus: 'APPROVED',
                submittedAt: new Date(),
            });
            await models_1.ProjectReview.create({
                projectSubmissionId: sub.id,
                reviewerId: reviewerUser.id,
                decision: 'APPROVED',
                comments: 'Approved by Project Manager team. Clean architecture and complete deliverables.',
                reviewedAt: new Date(),
            });
            const pref = await models_1.CertificatePreference.create({
                internId: intern.id,
                format: 'DIGITAL',
                nameOnCertificate: intern.fullName,
                preferredDeliveryEmail: intern.email,
                feeAmount: 25,
            });
            await models_1.Payment.create({
                internId: intern.id,
                certificatePreferenceId: pref.id,
                certificateFormat: 'DIGITAL',
                expectedAmount: 25,
                paymentMethod: 'Bank Transfer',
                transactionReference: 'TXN-NCB-01135',
                paymentDate: '2026-12-05',
                status: 'VERIFIED',
                verifiedBy: financeUser.id,
                verifiedAt: new Date(),
                submittedAt: new Date(),
            });
            await models_1.Feedback.create({
                internId: intern.id,
                overallExperience: 5,
                projectRelevance: 5,
                supervisionQuality: 5,
                requirementClarity: 5,
                wouldRecommend: true,
            });
            const pdfPath = await (0, pdfService_1.generateCertificatePdf)({
                certificateNumber: 'NXT-CERT-2026-0001',
                recipientName: intern.fullName,
                applicationId: intern.applicationId,
                departmentName: 'Product & Systems',
                position: intern.position,
                projectTitle: assignedProject.title,
                startDate: intern.startDate,
                endDate: intern.endDate,
                certificateType: 'DIGITAL',
                issuedDate: '2026-12-10',
            });
            await models_1.Certificate.create({
                internId: intern.id,
                certificateNumber: 'NXT-CERT-2026-0001',
                certificateType: 'DIGITAL',
                recipientName: intern.fullName,
                status: 'ISSUED',
                approvedBy: sysAdminUser.id,
                approvedAt: new Date('2026-12-09'),
                generatedAt: new Date('2026-12-10'),
                issuedAt: new Date('2026-12-10'),
                pdfPath,
            });
        }
        else if (entry.appId === 'NXT-2026-01141') {
            // Tsion Kinde: submitted Steps 1-4 and currently under review by Project Manager team
            const q = await models_1.Questionnaire.create({
                internId: intern.id,
                version: 1,
                isCurrent: true,
                status: 'DRAFT',
                projectCompletionStatus: 'FULLY_COMPLETED',
                requirementsCompleted: true,
                githubSubmitted: true,
                repositoryAccessible: true,
                documentationSubmitted: true,
                finalPresentationCompleted: true,
                supervisorReviewed: true,
            });
            await models_1.ProjectSubmission.create({
                internId: intern.id,
                questionnaireId: q.id,
                githubRepoUrl: entry.githubUrl,
                documentationUrl: 'https://docs.nexoratech.software/logistics',
                descriptionOfWork: 'Implemented Nexora Logistics dispatch tracking and route management.',
                evaluationStatus: 'UNDER_EVALUATION',
                submittedAt: new Date(),
            });
        }
        else if (entry.githubUrl && entry.appId !== 'NXT-2026-01140') {
            // Seed submitted project for other interns who already have GitHub URLs in the tracker
            const q = await models_1.Questionnaire.create({
                internId: intern.id,
                version: 1,
                isCurrent: true,
                status: 'DRAFT',
                projectCompletionStatus: 'PARTIALLY_COMPLETED',
                requirementsCompleted: Boolean(entry.devApproved),
                githubSubmitted: true,
                repositoryAccessible: true,
            });
            await models_1.ProjectSubmission.create({
                internId: intern.id,
                questionnaireId: q.id,
                githubRepoUrl: entry.githubUrl,
                documentationUrl: 'https://docs.nexoratech.software/project-docs',
                descriptionOfWork: `Current stage: ${entry.stage || 'Development'}. GitHub repository linked from Nexora Intern Tracker.`,
                evaluationStatus: 'UNDER_EVALUATION',
                submittedAt: new Date(),
            });
        }
    }
}
