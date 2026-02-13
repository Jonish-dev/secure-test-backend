
// Simple in-memory store
// In a production app, use Redis or a database

class Store {
    constructor() {
        this.attempts = new Map();
    }

    createAttempt(id, data) {
        this.attempts.set(id, {
            id,
            ...data,
            logs: [],
            violations: 0,
            status: 'active'
        });
        return this.attempts.get(id);
    }

    getAttempt(id) {
        return this.attempts.get(id);
    }

    updateAttempt(id, updates) {
        const attempt = this.attempts.get(id);
        if (!attempt) return null;
        Object.assign(attempt, updates);
        return attempt;
    }

    addLog(id, logEntry) {
        const attempt = this.attempts.get(id);
        if (!attempt) return false;
        attempt.logs.push(logEntry);
        return true;
    }
}

module.exports = new Store();
