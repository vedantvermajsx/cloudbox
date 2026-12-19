export function errorHandler(err, req, res, next) {
  if (err.name === 'CastError') return res.status(404).json({ message: 'Not found' });
  const status = err.status || 500;
  res.locals.error = err.message;
  if (status >= 500) console.error(err);
  res.status(status).json({ message: status >= 500 ? 'Something went wrong' : err.message });
}
