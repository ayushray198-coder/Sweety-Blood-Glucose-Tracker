import { apiClient } from '../../../services/apiClient.js';

const unwrap = async (promise) => (await promise).data.data;

export async function listReadings(filters = {}) {
  return unwrap(apiClient.get('/readings', { params: filters }));
}

export async function createReading(input) {
  return unwrap(apiClient.post('/readings', input));
}

export async function updateReading({ id, changes }) {
  return unwrap(apiClient.patch(`/readings/${id}`, changes));
}

export async function deleteReading(id) {
  return unwrap(apiClient.delete(`/readings/${id}`));
}
