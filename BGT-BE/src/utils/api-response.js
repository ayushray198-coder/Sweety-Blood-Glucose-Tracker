export function sendSuccess(response, data, message = 'Operation successful', status = 200) {
  return response.status(status).json({ success: true, message, data });
}
