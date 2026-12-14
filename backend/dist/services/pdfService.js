"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateCertificatePdf = generateCertificatePdf;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const pdfkit_1 = __importDefault(require("pdfkit"));
const env_1 = require("../config/env");
async function generateCertificatePdf(input) {
    fs_1.default.mkdirSync(env_1.env.certificateDir, { recursive: true });
    const fileName = `${input.certificateNumber}.pdf`;
    const fullPath = path_1.default.join(env_1.env.certificateDir, fileName);
    await new Promise((resolve, reject) => {
        const doc = new pdfkit_1.default({
            size: 'A4',
            layout: 'landscape',
            margins: { top: 40, bottom: 40, left: 50, right: 50 },
        });
        const stream = fs_1.default.createWriteStream(fullPath);
        doc.pipe(stream);
        const width = doc.page.width;
        const height = doc.page.height;
        // Outer & inner decorative borders
        doc.rect(20, 20, width - 40, height - 40).lineWidth(3).stroke('#0f172a');
        doc.rect(30, 30, width - 60, height - 60).lineWidth(1).stroke('#1d4ed8');
        // Header brand
        doc
            .font('Helvetica-Bold')
            .fontSize(14)
            .fillColor('#1d4ed8')
            .text('NEXORA TECHNOLOGIES', 0, 62, { align: 'center' });
        doc
            .font('Helvetica')
            .fontSize(10)
            .fillColor('#475569')
            .text('Building structured digital solutions for better operations', 0, 82, { align: 'center' });
        // Title
        doc
            .font('Helvetica-Bold')
            .fontSize(30)
            .fillColor('#0f172a')
            .text('CERTIFICATE OF INTERNSHIP COMPLETION', 0, 122, { align: 'center' });
        doc
            .moveTo(width / 2 - 140, 165)
            .lineTo(width / 2 + 140, 165)
            .lineWidth(1.5)
            .stroke('#1d4ed8');
        // Body
        doc
            .font('Helvetica')
            .fontSize(14)
            .fillColor('#334155')
            .text('This is to proudly certify that', 0, 190, { align: 'center' });
        doc
            .font('Helvetica-Bold')
            .fontSize(26)
            .fillColor('#0f172a')
            .text(input.recipientName, 0, 222, { align: 'center' });
        doc
            .font('Helvetica')
            .fontSize(12)
            .fillColor('#64748b')
            .text(`Application ID: ${input.applicationId}`, 0, 258, { align: 'center' });
        doc
            .font('Helvetica')
            .fontSize(13)
            .fillColor('#334155')
            .text(`has successfully completed the ${input.position} internship programme in the ${input.departmentName} Department from ${input.startDate} to ${input.endDate}, and delivered the approved project:`, 90, 290, { align: 'center', width: width - 180, lineGap: 4 });
        doc
            .font('Helvetica-Bold')
            .fontSize(16)
            .fillColor('#1d4ed8')
            .text(`"${input.projectTitle}"`, 80, 345, { align: 'center', width: width - 160 });
        // Footer signatures & metadata
        const footerY = height - 125;
        doc.moveTo(90, footerY).lineTo(270, footerY).lineWidth(1).stroke('#94a3b8');
        doc.font('Helvetica-Bold').fontSize(11).fillColor('#0f172a').text('Human Resources Director', 90, footerY + 8, { width: 180, align: 'center' });
        doc.font('Helvetica').fontSize(9).fillColor('#64748b').text('Nexora Technologies', 90, footerY + 24, { width: 180, align: 'center' });
        doc.moveTo(width - 270, footerY).lineTo(width - 90, footerY).lineWidth(1).stroke('#94a3b8');
        doc.font('Helvetica-Bold').fontSize(11).fillColor('#0f172a').text('Head of Engineering', width - 270, footerY + 8, { width: 180, align: 'center' });
        doc.font('Helvetica').fontSize(9).fillColor('#64748b').text('Nexora Technologies', width - 270, footerY + 24, { width: 180, align: 'center' });
        // Certificate Verification Metadata
        doc
            .font('Helvetica')
            .fontSize(9)
            .fillColor('#475569')
            .text(`Certificate ID: ${input.certificateNumber}   |   Format: ${input.certificateType.replace(/_/g, ' ')}   |   Issued: ${input.issuedDate}`, 0, height - 62, { align: 'center' });
        doc
            .font('Helvetica')
            .fontSize(8)
            .fillColor('#64748b')
            .text('Verify authenticity at nexoratech.software/intern-portal/verify', 0, height - 48, { align: 'center' });
        doc.end();
        stream.on('finish', () => resolve());
        stream.on('error', (err) => reject(err));
    });
    return fullPath;
}
