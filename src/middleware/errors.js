function notFound(req, res) {
  res.status(404).json({ success: false, message: 'Route not found' });
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  console.error(error);
  res.status(500).json({ success: false, message: 'Server error' });
}

module.exports = { notFound, errorHandler };
