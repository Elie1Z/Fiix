const express = require('express');
const { body, param, query, validationResult } = require('express-validator');
const { authenticate, allowRoles } = require('../middleware/auth');
const validate = require('../middleware/validate');
const problems = require('../controllers/problemController');

const router = express.Router();
const collectErrors = (req, res, next) => {
  req.validationErrors = validationResult(req).array();
  next();
};
const idParam = param('id').isInt({ min: 1 }).withMessage('Problem id must be a positive integer');
const categories = ['water', 'light', 'road', 'other'];
const states = ['open', 'assigned', 'repaired', 'closed'];

router.use(authenticate);

router.post('/', allowRoles('resident'),
  body('title').trim().isLength({ min: 3, max: 160 }).withMessage('Title must be 3 to 160 characters'),
  body('description').trim().isLength({ min: 3, max: 10000 }).withMessage('Description must be 3 to 10000 characters'),
  body('category').isIn(categories).withMessage('Category must be water, light, road or other'),
  body('location').trim().isLength({ min: 2, max: 255 }).withMessage('Location must be 2 to 255 characters'),
  collectErrors, validate, problems.createProblem);

router.get('/',
  query('status').optional().isIn(states).withMessage('Invalid status filter'),
  query('category').optional().isIn(categories).withMessage('Invalid category filter'),
  collectErrors, validate, problems.listProblems);

router.get('/:id', idParam, collectErrors, validate, problems.getProblem);

router.patch('/:id/assign', allowRoles('leader'), idParam,
  body('workerId').isInt({ min: 1 }).withMessage('workerId must be a positive integer'),
  body('note').optional().isString().isLength({ max: 1000 }).withMessage('Note must be at most 1000 characters'),
  collectErrors, validate, problems.assignWorker);

router.patch('/:id/repair', allowRoles('worker'), idParam,
  body('note').optional().isString().isLength({ max: 1000 }).withMessage('Note must be at most 1000 characters'),
  collectErrors, validate, problems.markRepaired);

router.post('/:id/confirm', allowRoles('resident'), idParam,
  body('works').isBoolean().withMessage('works must be true or false'),
  body('note').optional().isString().isLength({ max: 1000 }).withMessage('Note must be at most 1000 characters'),
  collectErrors, validate, problems.confirmRepair);

router.patch('/:id', allowRoles('resident'), idParam,
  body('title').optional().trim().isLength({ min: 3, max: 160 }).withMessage('Title must be 3 to 160 characters'),
  body('description').optional().trim().isLength({ min: 3, max: 10000 }).withMessage('Description must be 3 to 10000 characters'),
  body('category').optional().isIn(categories).withMessage('Invalid category'),
  body('location').optional().trim().isLength({ min: 2, max: 255 }).withMessage('Location must be 2 to 255 characters'),
  collectErrors, validate, problems.editProblem);

router.delete('/:id', idParam, collectErrors, validate, problems.deleteProblem);

module.exports = router;
