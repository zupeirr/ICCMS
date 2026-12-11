"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const database_1 = require("../config/database");
const models_1 = require("../models");
const seedData_1 = require("./seedData");
async function runSeed() {
    (0, models_1.initModels)(database_1.sequelize);
    await database_1.sequelize.authenticate();
    await database_1.sequelize.sync({ force: true });
    await (0, seedData_1.ensureSeeded)();
    console.log('Database seeded successfully.');
    process.exit(0);
}
runSeed().catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
});
