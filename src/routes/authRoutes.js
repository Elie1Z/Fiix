const express = require('express');
const rateLimit = require('express-rate-limit');
const { body, validationResult } = require('express-validator');
const { register, login, changePassword } = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();
const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: 'Too many login attempts' },
});
const collectErrors = (req, res, next) => {
  req.validationErrors = validationResult(req).array();
  next();
};

router.post('/register',
  body('name').trim().isLength({ min: 2, max: 120 }).withMessage('Name must be 2 to 120 characters'),
  body('email').trim().isEmail().normalizeEmail().withMessage('A valid email is required'),
  body('password').isLength({ min: 8, max: 72 }).withMessage('Password must be 8 to 72 characters'),
  collectErrors, validate, register);

router.post('/login', loginLimit,
  body('email').trim().isEmail().normalizeEmail().withMessage('A valid email is required'),
  body('password').isString().notEmpty().withMessage('Password is required'),
  collectErrors, validate, login);

router.post('/change-password', authenticate,
  body('currentPassword').isString().notEmpty().withMessage('Current password is required'),
  body('newPassword').isString().isLength({ min: 8, max: 72 }).withMessage('New password must be 8 to 72 characters'),
  collectErrors, validate, changePassword);

module.exports = router;
