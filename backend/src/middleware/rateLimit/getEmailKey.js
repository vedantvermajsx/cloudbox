export function getEmailKey(request) {
  return String(request.body.email).trim().toLowerCase();
}
