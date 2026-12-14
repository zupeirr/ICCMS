"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sqliteDialectModule = void 0;
// Lightweight Sequelize 6 dialectModule adapter using Node's built-in `node:sqlite`
// so local SQLite development & testing work without native C++ build toolchains.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DatabaseSync } = require('node:sqlite');
class NodeSqliteDatabase {
    db;
    constructor(filename, modeOrCb, cb) {
        const callback = typeof modeOrCb === 'function' ? modeOrCb : cb;
        try {
            this.db = new DatabaseSync(filename || ':memory:');
            if (callback)
                queueMicrotask(() => callback(null));
        }
        catch (err) {
            if (callback)
                queueMicrotask(() => callback(err));
            else
                throw err;
        }
    }
    serialize(fn) {
        fn();
    }
    normalizeValue(p) {
        if (p === undefined)
            return null;
        if (typeof p === 'boolean')
            return p ? 1 : 0;
        if (p instanceof Date)
            return p.toISOString();
        return p;
    }
    execPrepared(sql, paramsOrCb, mode) {
        const stmt = this.db.prepare(sql);
        let args = [];
        if (Array.isArray(paramsOrCb)) {
            args = paramsOrCb.map((v) => this.normalizeValue(v));
        }
        else if (paramsOrCb && typeof paramsOrCb === 'object') {
            const obj = {};
            for (const [k, v] of Object.entries(paramsOrCb)) {
                obj[k] = this.normalizeValue(v);
            }
            args = [obj];
        }
        if (mode === 'run') {
            const info = stmt.run(...args);
            return {
                context: {
                    lastID: Number(info.lastInsertRowid),
                    changes: Number(info.changes),
                },
            };
        }
        if (mode === 'all') {
            return { result: stmt.all(...args) };
        }
        return { result: stmt.get(...args) };
    }
    run(sql, paramsOrCb, cb) {
        const hasParams = typeof paramsOrCb !== 'function' && paramsOrCb !== undefined;
        const callback = typeof paramsOrCb === 'function' ? paramsOrCb : cb;
        try {
            const { context } = this.execPrepared(sql, hasParams ? paramsOrCb : undefined, 'run');
            if (callback)
                callback.call(context, null);
        }
        catch (err) {
            if (callback)
                callback.call({ lastID: 0, changes: 0 }, err);
        }
        return this;
    }
    all(sql, paramsOrCb, cb) {
        const hasParams = typeof paramsOrCb !== 'function' && paramsOrCb !== undefined;
        const callback = typeof paramsOrCb === 'function' ? paramsOrCb : cb;
        try {
            const { result } = this.execPrepared(sql, hasParams ? paramsOrCb : undefined, 'all');
            if (callback)
                callback(null, result);
        }
        catch (err) {
            if (callback)
                callback(err);
        }
        return this;
    }
    get(sql, paramsOrCb, cb) {
        const hasParams = typeof paramsOrCb !== 'function' && paramsOrCb !== undefined;
        const callback = typeof paramsOrCb === 'function' ? paramsOrCb : cb;
        try {
            const { result } = this.execPrepared(sql, hasParams ? paramsOrCb : undefined, 'get');
            if (callback)
                callback(null, result);
        }
        catch (err) {
            if (callback)
                callback(err);
        }
        return this;
    }
    exec(sql, cb) {
        try {
            this.db.exec(sql);
            if (cb)
                cb(null);
        }
        catch (err) {
            if (cb)
                cb(err);
        }
        return this;
    }
    close(cb) {
        try {
            this.db.close();
            if (cb)
                cb(null);
        }
        catch (err) {
            if (cb)
                cb(err);
        }
    }
}
exports.sqliteDialectModule = {
    Database: NodeSqliteDatabase,
    OPEN_READONLY: 1,
    OPEN_READWRITE: 2,
    OPEN_CREATE: 4,
};
