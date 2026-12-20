export class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export { fail } from './fail.js';
export { str } from './str.js';
