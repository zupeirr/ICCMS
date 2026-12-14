"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sequelize = void 0;
exports.createSequelizeInstance = createSequelizeInstance;
const sequelize_1 = require("sequelize");
const env_1 = require("./env");
const sqliteAdapter_1 = require("./sqliteAdapter");
function createSequelizeInstance(customSqlitePath) {
    if (env_1.env.dbDialect === 'mysql' && !customSqlitePath) {
        return new sequelize_1.Sequelize(env_1.env.mysql.database, env_1.env.mysql.user, env_1.env.mysql.password, {
            host: env_1.env.mysql.host,
            port: env_1.env.mysql.port,
            dialect: 'mysql',
            logging: env_1.env.nodeEnv === 'development' ? false : false,
            pool: {
                max: 10,
                min: 0,
                acquire: 30000,
                idle: 10000,
            },
        });
    }
    return new sequelize_1.Sequelize({
        dialect: 'sqlite',
        dialectModule: sqliteAdapter_1.sqliteDialectModule,
        storage: customSqlitePath || env_1.env.sqliteStorage,
        logging: false,
    });
}
exports.sequelize = createSequelizeInstance();
