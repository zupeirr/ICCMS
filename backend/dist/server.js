"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const database_1 = require("./config/database");
const env_1 = require("./config/env");
const models_1 = require("./models");
const app_1 = require("./app");
const seedData_1 = require("./seed/seedData");
async function ensureUserSecurityColumns() {
    if (env_1.env.dbDialect !== 'sqlite')
        return;
    const [cols] = (await database_1.sequelize.query('PRAGMA table_info(users);'));
    const existing = new Set(cols.map((c) => c.name));
    const additions = [
        ['failedLoginAttempts', 'INTEGER DEFAULT 0'],
        ['lockedUntil', 'DATETIME'],
        ['tokenVersion', 'INTEGER DEFAULT 1'],
        ['twoFactorEnabled', 'TINYINT(1) DEFAULT 0'],
        ['twoFactorSecret', 'VARCHAR(128)'],
    ];
    for (const [col, def] of additions) {
        if (!existing.has(col)) {
            await database_1.sequelize.query(`ALTER TABLE users ADD COLUMN ${col} ${def};`);
        }
    }
    const [revCols] = (await database_1.sequelize.query('PRAGMA table_info(project_reviews);'));
    const existingRev = new Set(revCols.map((c) => c.name));
    const revAdditions = [
        'technicalScore',
        'functionalityScore',
        'codeQualityScore',
        'problemSolvingScore',
        'documentationScore',
        'presentationScore',
        'totalScore',
    ];
    for (const col of revAdditions) {
        if (!existingRev.has(col)) {
            await database_1.sequelize.query(`ALTER TABLE project_reviews ADD COLUMN ${col} INTEGER;`);
        }
    }
}
async function ensureInternProfileColumns() {
    if (env_1.env.dbDialect !== 'sqlite')
        return;
    const [cols] = (await database_1.sequelize.query('PRAGMA table_info(interns);'));
    const existing = new Set(cols.map((c) => c.name));
    const additions = [
        ['country', 'VARCHAR(100)'],
        ['city', 'VARCHAR(100)'],
        ['university', 'VARCHAR(150)'],
        ['fieldOfStudy', 'VARCHAR(150)'],
        ['githubProfile', 'VARCHAR(255)'],
    ];
    for (const [col, def] of additions) {
        if (!existing.has(col)) {
            await database_1.sequelize.query(`ALTER TABLE interns ADD COLUMN ${col} ${def};`);
        }
    }
    const [qCols] = (await database_1.sequelize.query('PRAGMA table_info(questionnaires);'));
    const qExisting = new Set(qCols.map((c) => c.name));
    if (!qExisting.has('responsesJson')) {
        await database_1.sequelize.query('ALTER TABLE questionnaires ADD COLUMN responsesJson TEXT;');
    }
}
async function start() {
    try {
        (0, models_1.initModels)(database_1.sequelize);
        await database_1.sequelize.authenticate();
        await database_1.sequelize.sync();
        await ensureUserSecurityColumns();
        await ensureInternProfileColumns();
        await (0, seedData_1.ensureSeeded)();
        const app = (0, app_1.createApp)();
        app.listen(env_1.env.port, () => {
            console.log(`Nexora Intern Portal API running on http://localhost:${env_1.env.port} (${env_1.env.dbDialect})`);
        });
    }
    catch (err) {
        console.error('Failed to start server:', err);
        process.exit(1);
    }
}
start();
