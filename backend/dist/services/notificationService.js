"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.notifyUser = notifyUser;
exports.notifyRoles = notifyRoles;
const resend_1 = require("resend");
const env_1 = require("../config/env");
const models_1 = require("../models");
const resend = env_1.env.resendApiKey ? new resend_1.Resend(env_1.env.resendApiKey) : null;
async function notifyUser(params) {
    let emailSent = false;
    if (params.sendEmail && params.emailAddress && resend) {
        try {
            await resend.emails.send({
                from: env_1.env.emailFrom,
                to: params.emailAddress,
                subject: `[Nexora Intern Portal] ${params.title}`,
                html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 8px;">
            <h2 style="color: #0f172a; margin-top: 0;">Nexora Technologies</h2>
            <h3 style="color: #1d4ed8;">${params.title}</h3>
            <p style="color: #334155; line-height: 1.6;">${params.message}</p>
            <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
            <p style="color: #64748b; font-size: 12px;">
              Nexora Technologies — Intern Completion &amp; Certificate Management System
            </p>
          </div>
        `,
            });
            emailSent = true;
        }
        catch (err) {
            console.error('Resend email failed:', err);
        }
    }
    await models_1.Notification.create({
        userId: params.userId,
        title: params.title,
        message: params.message,
        type: params.type || 'INFO',
        isRead: false,
        emailSent,
    });
}
async function notifyRoles(params) {
    const admins = await models_1.User.findAll({
        where: {
            role: params.roles,
            isActive: true,
        },
    });
    await Promise.all(admins.map((admin) => notifyUser({
        userId: admin.id,
        title: params.title,
        message: params.message,
        type: params.type || 'INFO',
    })));
}
