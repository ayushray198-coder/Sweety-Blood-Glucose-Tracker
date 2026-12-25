import { env } from '../../config/env.config.js';
import { getTimeSlotLabel } from '../../constants/time-slots.constants.js';
import { postgres } from '../../database/postgres.js';
import { ApiError } from '../../utils/api-error.js';
import { createPagination } from '../../utils/pagination.utils.js';
import { isFutureDate } from '../../utils/date.utils.js';
import {
  countByDate,
  deleteReading as deleteReadingRow,
  findReadingById,
  getReadingsVersion,
  hasSlot,
  incrementReadingsVersion,
  insertReading,
  listReadings as listReadingRows,
  lockUser,
  updateReading as updateReadingRow,
} from './readings-repository.js';
import { invalidatePatientReportCache } from '../reports/reports-cache.js';

function validateBusinessFields(reading) {
  if (isFutureDate(reading.readingDate, new Date(), env.APP_TIMEZONE)) {
    throw new ApiError(400, 'FUTURE_DATE', 'Date cannot be in the future.');
  }
}

function duplicateError(timeSlot) {
  const label = getTimeSlotLabel(timeSlot);
  const article = /^[aeiou]/i.test(label) ? 'an' : 'a';
  return new ApiError(409, 'DUPLICATE_READING', `You already have ${article} ${label} reading for this date.`);
}

async function commitMutation(userId, mutation) {
  const client = await postgres.connect();
  try {
    await client.query('BEGIN');
    const result = await mutation(client);
    await incrementReadingsVersion(userId, client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23505' && error.constraint === 'readings_user_date_slot_uidx') {
      const slot = error.detail?.match(/time_slot\)=\([^,]+,\s*[^,]+,\s*([^)]+)\)/)?.[1];
      throw duplicateError(slot ?? 'reading');
    }
    throw error;
  } finally {
    client.release();
  }
}

export async function createReading(userId, input) {
  validateBusinessFields(input);
  const reading = await commitMutation(userId, async (client) => {
    if (!await lockUser(userId, client)) throw new ApiError(404, 'NOT_FOUND', 'User not found.');
    const count = await countByDate(userId, input.readingDate, client);
    if (count >= 4) throw new ApiError(409, 'DAILY_LIMIT_REACHED', 'You can add only 4 readings per day.');
    if (await hasSlot(userId, input.readingDate, input.timeSlot, client)) throw duplicateError(input.timeSlot);
    return insertReading({ userId, ...input }, client);
  });
  await invalidatePatientReportCache(userId);
  return reading;
}

export async function getReading(userId, id) {
  const reading = await findReadingById(userId, id);
  if (!reading) throw new ApiError(404, 'NOT_FOUND', 'Reading not found.');
  return reading;
}

export async function listReadings(userId, filters) {
  const { items, total } = await listReadingRows({ userId, ...filters });
  return { items, pagination: createPagination(filters.page, filters.limit, total) };
}

export async function updateReading(userId, id, changes) {
  const existing = await findReadingById(userId, id);
  if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Reading not found.');
  const updatedValues = { ...existing, ...changes };
  const merged = {
    readingDate: updatedValues.readingDate,
    timeSlot: updatedValues.timeSlot,
    glucoseValue: updatedValues.glucoseValue,
  };
  validateBusinessFields(merged);

  const reading = await commitMutation(userId, async (client) => {
    if (!await lockUser(userId, client)) throw new ApiError(404, 'NOT_FOUND', 'User not found.');
    const lockedExisting = await findReadingById(userId, id, client, true);
    if (!lockedExisting) throw new ApiError(404, 'NOT_FOUND', 'Reading not found.');
    const lockedMerged = { ...lockedExisting, ...changes };
    const count = await countByDate(userId, lockedMerged.readingDate, client, id);
    if (count >= 4) throw new ApiError(409, 'DAILY_LIMIT_REACHED', 'You can add only 4 readings per day.');
    if (await hasSlot(userId, lockedMerged.readingDate, lockedMerged.timeSlot, client, id)) {
      throw duplicateError(lockedMerged.timeSlot);
    }
    return updateReadingRow(id, userId, lockedMerged, client);
  });
  await invalidatePatientReportCache(userId);
  return reading;
}

export async function deleteReading(userId, id) {
  const reading = await commitMutation(userId, async (client) => {
    if (!await lockUser(userId, client)) throw new ApiError(404, 'NOT_FOUND', 'User not found.');
    const existing = await findReadingById(userId, id, client, true);
    if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Reading not found.');
    return deleteReadingRow(id, userId, client);
  });
  await invalidatePatientReportCache(userId);
  return reading;
}

export async function getVersion(userId) {
  return getReadingsVersion(userId);
}
