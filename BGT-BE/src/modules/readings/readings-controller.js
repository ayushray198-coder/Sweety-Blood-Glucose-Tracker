import { sendSuccess } from '../../utils/api-response.js';
import { createReading, deleteReading, getReading, listReadings, updateReading } from './readings-service.js';

export async function create(request, response) {
  const reading = await createReading(request.user.id, request.validated.body);
  return sendSuccess(response, { reading }, 'Reading created successfully.', 201);
}

export async function list(request, response) {
  const result = await listReadings(request.user.id, request.validated.query);
  return sendSuccess(response, result);
}

export async function getOne(request, response) {
  const reading = await getReading(request.user.id, request.validated.params.id);
  return sendSuccess(response, { reading });
}

export async function update(request, response) {
  const reading = await updateReading(request.user.id, request.validated.params.id, request.validated.body);
  return sendSuccess(response, { reading }, 'Reading updated successfully.');
}

export async function remove(request, response) {
  await deleteReading(request.user.id, request.validated.params.id);
  return sendSuccess(response, {}, 'Reading deleted successfully.');
}
