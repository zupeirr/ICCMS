"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.recordAuditLog = recordAuditLog;
const models_1 = require("../models");
async function recordAuditLog(params) {
    await models_1.AuditLog.create({
        actorUserId: params.actorUserId ?? null,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId !== undefined && params.entityId !== null ? String(params.entityId) : null,
        details: params.details ? JSON.stringify(params.details) : null,
        ipAddress: params.ipAddress ?? null,
    });
}
