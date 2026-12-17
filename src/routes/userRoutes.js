const express = require('express');
const { authenticate, allowRoles } = require('../middleware/auth');
const { listWorkers } = require('../controllers/problemController');

const router = express.Router();
router.get('/workers', authenticate, allowRoles('leader'), listWorkers);

module.exports = router;
