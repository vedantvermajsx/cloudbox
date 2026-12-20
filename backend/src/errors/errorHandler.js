export function errorHandler(error, request, response, next) {
  if (error.name === 'CastError') return response.status(404).json({ message: 'Not found' });
  const status = error.status || 500;
  response.locals.error = error.message;
  if (status >= 500) console.error(error);
  response.status(status).json({ message: status >= 500 ? 'Something went wrong' : error.message });
}
