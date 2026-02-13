
const { v4: uuidv4 } = require('uuid');
const store = require('../services/store');

// Configuration
const ATTEMPT_DURATION_SECONDS = 600; // 10 minutes for demo
const VIOLATION_LIMIT = 5;

exports.startAttempt = (req, res) => {
    const attemptId = uuidv4();
    const startTime = new Date();

    // Store attempt
    const attempt = store.createAttempt(attemptId, {
        serverStartTime: startTime,
        duration: ATTEMPT_DURATION_SECONDS
    });

    // Initial log for timer start
    store.addLog(attemptId, {
        eventType: 'timer_started',
        serverTimestamp: startTime.toISOString(),
        metadata: { duration: ATTEMPT_DURATION_SECONDS }
    });

    console.log(`[START] Attempt ${attemptId} started at ${startTime.toISOString()}`);

    res.json({
        attemptId,
        serverStartTime: startTime,
        duration: ATTEMPT_DURATION_SECONDS
    });
};

exports.getAttemptStatus = (req, res) => {
    const { attemptId } = req.params;
    const attempt = store.getAttempt(attemptId);

    if (!attempt) {
        return res.status(404).json({ error: 'Attempt not found' });
    }

    const now = new Date();
    const elapsedTime = (now - new Date(attempt.serverStartTime)) / 1000;
    const remainingTime = Math.max(0, attempt.duration - elapsedTime);

    // Auto-expire if time is up
    if (remainingTime === 0 && attempt.status === 'active') {
        attempt.status = 'expired';
        store.addLog(attemptId, {
            eventType: 'timer_expired',
            serverTimestamp: now.toISOString(),
            metadata: { reason: 'timer_zero' }
        });
        console.log(`[EXPIRE] Attempt ${attemptId} expired automatically.`);
    }

    res.json({
        status: attempt.status,
        remainingTime,
        violations: attempt.violations
    });
};

exports.logEvents = (req, res) => {
    const { attemptId, events } = req.body || {};
    const attempt = store.getAttempt(attemptId);

    if (!attempt) {
        return res.status(404).json({ error: 'Attempt not found' });
    }

    if (attempt.status !== 'active') {
        return res.json({
            success: false,
            status: attempt.status,
            error: 'Attempt is no longer active'
        });
    }

    if (!Array.isArray(events)) {
        return res.status(400).json({ error: 'Events must be an array' });
    }

    let violationAdded = false;
    const now = new Date().toISOString();

    events.forEach(event => {
        // Enforce Unified Event Schema
        const logEntry = {
            attemptId, // Added Attempt ID
            eventType: event.eventType,
            questionId: event.questionId || null, // Question ID (if applicable)
            metadata: event.metadata || {}, // Metadata (browser info, focus state, etc.)
            serverTimestamp: now // Timestamp (server-side)
        };
        store.addLog(attemptId, logEntry);

        // Check for specific violation types to increment counter
        const violationTypes = [
            'tab_switch', 'blur', 'copy', 'paste',
            'context_menu', 'devtools_open', 'fullscreen_exit'
        ];

        if (violationTypes.includes(event.eventType)) {
            const isImmediate = ['tab_switch', 'fullscreen_exit', 'blur'].includes(event.eventType);
            attempt.violations = isImmediate ? Math.max(attempt.violations, 5) : attempt.violations + 1;
            violationAdded = true;
        }
    });

    if (violationAdded) {
        console.log(`[VIOLATION] Attempt ${attemptId} has ${attempt.violations} violations.`);
        if (attempt.violations >= VIOLATION_LIMIT) {
            attempt.status = 'expired'; // Immediate termination
            store.addLog(attemptId, {
                attemptId,
                eventType: 'forced_termination',
                serverTimestamp: now,
                metadata: { reason: 'excessive_violations', count: attempt.violations }
            });
            console.log(`[TERMINATE] Attempt ${attemptId} terminated due to excessive violations.`);
        }
    }

    res.json({ success: true, status: attempt.status, violations: attempt.violations });
};

exports.submitAttempt = (req, res) => {
    const { attemptId } = req.params;
    const attempt = store.getAttempt(attemptId);

    if (!attempt) {
        return res.status(404).json({ error: 'Attempt not found' });
    }

    if (attempt.status !== 'active') {
        return res.status(400).json({ error: `Attempt is ${attempt.status}` });
    }

    // Validate time
    const now = new Date();
    const elapsedTime = (now - new Date(attempt.serverStartTime)) / 1000;
    if (elapsedTime > attempt.duration + 10) { // 10 second grace period for network lag
        attempt.status = 'expired';
        store.addLog(attemptId, {
            eventType: 'auto_submission_triggered',
            serverTimestamp: now.toISOString(),
            metadata: { reason: 'grace_period_exceeded' }
        });
        return res.status(400).json({ error: 'Time expired' });
    }

    attempt.status = 'submitted';
    attempt.completionTime = now;

    store.addLog(attemptId, {
        eventType: 'manual_submission',
        serverTimestamp: now.toISOString()
    });

    console.log(`[SUBMIT] Attempt ${attemptId} submitted successfully.`);

    res.json({ success: true, status: 'submitted' });
};
