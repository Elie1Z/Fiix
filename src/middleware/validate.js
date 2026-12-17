function validate(req, res, next) {
  const errors = req.validationErrors || [];
  if (errors.length) {
    return res.status(400).json({
      success: false,
      message: 'Missing or invalid input',
      errors: errors.map(({ path, msg }) => ({ field: path, message: msg })),
    });
  }
  return next();
}

module.exports = validate;
