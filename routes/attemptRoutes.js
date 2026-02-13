
const express = require('express');
const router = express.Router();
const attemptController = require('../controllers/attemptController');

router.post('/start-attempt', attemptController.startAttempt);
router.get('/attempt-status/:attemptId', attemptController.getAttemptStatus);
router.post('/log-events', attemptController.logEvents);
router.post('/submit/:attemptId', attemptController.submitAttempt);

module.exports = router;
