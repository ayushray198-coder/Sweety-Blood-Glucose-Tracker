
import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

import { useReadingMutations } from '../../features/readings/hooks/useReadings.js';

import {
  getBrowserToday,
  TIME_SLOTS,
} from '../../features/readings/constants.js';

import { getApiErrorMessage } from '../../utils/apiErrors.js';

import {
  isFutureReadingDate,
  validateGlucoseInput,
} from '../../features/readings/schemas/readingSchema.js';


function closeDialog(dialog) {
  if (dialog?.open && typeof dialog.close === 'function') {
    dialog.close();
  } else {
    dialog?.removeAttribute('open');
  }
}

function ReadingFormDialogContent({
  open,
  onClose,
  userId,
  initialReading = null,
  initialDate,
  initialTimeSlot,
  occupiedSlots = [],
}) {
  const dialogRef = useRef(null);

  const [readingDate, setReadingDate] = useState(
    initialReading?.readingDate ??
      initialDate ??
      getBrowserToday()
  );

  const [timeSlot, setTimeSlot] = useState(
    initialReading?.timeSlot ??
      initialTimeSlot ??
      'MORNING_FASTING'
  );

  const [glucoseValue, setGlucoseValue] = useState(
    initialReading ? String(initialReading.glucoseValue) : ''
  );

  const [fieldError, setFieldError] = useState('');
  const [formError, setFormError] = useState('');

  const mutations = useReadingMutations(userId);

  const mutation = initialReading
    ? mutations.update
    : mutations.create;

  const pending = mutation.isPending;
  const maxDate = getBrowserToday();

  // Open and close dialog
  useEffect(() => {
    if (!open) return undefined;

    const dialog = dialogRef.current;
    const previousFocus = document.activeElement;

    if (dialog && !dialog.open) {
      if (typeof dialog.showModal === 'function') {
        dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
    }

    return () => {
      closeDialog(dialog);

      if (previousFocus instanceof HTMLElement) {
        previousFocus.focus();
      }
    };
  }, [open]);

  // Close dialog
  function requestClose() {
    if (pending) return;

    closeDialog(dialogRef.current);
    onClose();
  }

  // Submit reading
  async function submit(event) {
    event.preventDefault();

    if (pending) return;

    setFieldError('');
    setFormError('');

    const glucoseError = validateGlucoseInput(glucoseValue);

    if (glucoseError) {
      setFieldError(glucoseError);
      return;
    }

    const numericValue = Number(glucoseValue);

    if (!readingDate || !timeSlot) {
      setFormError('Choose a date and time slot.');
      return;
    }

    if (isFutureReadingDate(readingDate, getBrowserToday())) {
      setFormError('Date cannot be in the future.');
      return;
    }

    const input = {
      readingDate,
      timeSlot,
      glucoseValue: numericValue,
    };

    try {
      if (initialReading) {
        await mutations.update.mutateAsync({
          id: initialReading.id,
          changes: input,
        });
      } else {
        await mutations.create.mutateAsync(input);
      }

      closeDialog(dialogRef.current);
      onClose(true);
    } catch (error) {
      setFormError(
        getApiErrorMessage(
          error,
          'Could not save this reading. Please try again.'
        )
      );
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="reading-dialog-title"
      onCancel={(event) => {
        event.preventDefault();

        if (!pending) {
          requestClose();
        }
      }}
      className="
        fixed inset-0 m-0
        flex h-dvh w-full max-h-none max-w-none
        items-center justify-center p-4
        border-0 bg-transparent
        backdrop:bg-slate-950/35
      "
    >
      <div className="max-h-[calc(100dvh-2rem)] w-[min(32rem,calc(100vw-2rem))] overflow-y-auto rounded-3xl border border-slate-200 bg-white text-slate-900 shadow-2xl">
      {/* Dialog Header */}
      <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-teal-800">
            Daily tracker
          </p>

          <h2
            id="reading-dialog-title"
            className="mt-1 text-xl font-semibold"
          >
            {initialReading ? 'Edit reading' : 'Add a reading'}
          </h2>
        </div>

        <button
          type="button"
          onClick={requestClose}
          disabled={pending}
          aria-label="Close reading form"
          className="
            grid size-10 place-items-center
            rounded-xl text-slate-500
            transition-colors
            hover:bg-slate-100
            focus-visible:outline-2
            focus-visible:outline-teal-700
            disabled:cursor-not-allowed
            disabled:opacity-50
          "
        >
          <X className="size-5" />
        </button>
      </div>

      {/* Reading Form */}
      <form
        onSubmit={submit}
        className="space-y-4 px-5 py-5 sm:px-6"
      >
        {/* Form Error */}
        {formError && (
          <p
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
          >
            {formError}
          </p>
        )}

        {/* Reading Date */}
        <div>
          <label
            htmlFor="reading-date"
            className="mb-1.5 block text-sm font-medium"
          >
            Date
          </label>

          <input
            id="reading-date"
            type="date"
            required
            max={maxDate}
            value={readingDate}
            disabled={pending}
            onChange={(event) => {
              setReadingDate(event.target.value);
              setFormError('');
            }}
            className="
              min-h-11 w-full rounded-xl
              border border-slate-300
              px-3 text-sm
              focus:border-teal-700
              focus:outline-none
              focus:ring-2 focus:ring-teal-100
              disabled:opacity-60
            "
          />
        </div>

        {/* Time Slot */}
        <div>
          <label
            htmlFor="reading-slot"
            className="mb-1.5 block text-sm font-medium"
          >
            Time slot
          </label>

          <select
            id="reading-slot"
            required
            value={timeSlot}
            disabled={pending}
            onChange={(event) => {
              setTimeSlot(event.target.value);
              setFormError('');
            }}
            className="
              min-h-11 w-full rounded-xl
              border border-slate-300
              bg-white px-3 text-sm
              focus:border-teal-700
              focus:outline-none
              focus:ring-2 focus:ring-teal-100
              disabled:opacity-60
            "
          >
            {TIME_SLOTS.map((slot) => {
              const occupied =
                occupiedSlots.includes(slot.value) &&
                slot.value !== initialReading?.timeSlot;

              return (
                <option
                  key={slot.value}
                  value={slot.value}
                  disabled={occupied}
                >
                  {slot.label}
                  {occupied ? ' · already recorded' : ''}
                </option>
              );
            })}
          </select>
        </div>

        {/* Glucose Value */}
        <div>
          <label
            htmlFor="reading-value"
            className="mb-1.5 block text-sm font-medium"
          >
            Glucose value
          </label>

          <div className="relative">
            <input
              id="reading-value"
              type="number"
              inputMode="numeric"
              step="1"
              min="40"
              max="600"
              required
              disabled={pending}
              value={glucoseValue}
              onChange={(event) => {
                setGlucoseValue(event.target.value);
                setFieldError('');
                setFormError('');
              }}
              aria-describedby={
                fieldError
                  ? 'reading-value-error reading-value-unit'
                  : 'reading-value-unit'
              }
              aria-invalid={Boolean(fieldError)}
              className={`
                min-h-11 w-full rounded-xl
                border px-3 pr-16
                font-mono tabular-nums
                focus:outline-none focus:ring-2
                disabled:opacity-60
                ${
                  fieldError
                    ? 'border-red-400 focus:ring-red-100'
                    : 'border-slate-300 focus:border-teal-700 focus:ring-teal-100'
                }
              `}
            />

            <span
              id="reading-value-unit"
              className="
                pointer-events-none
                absolute inset-y-0 right-3
                flex items-center
                text-sm text-slate-500
              "
            >
              mg/dl
            </span>
          </div>

          {fieldError && (
            <p
              id="reading-value-error"
              role="alert"
              className="mt-1 text-xs text-red-700"
            >
              {fieldError}
            </p>
          )}

          <p className="mt-1 text-xs text-slate-500">
            Enter a whole number from 40 to 600.
          </p>
        </div>

        {/* Form Actions */}
        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={requestClose}
            disabled={pending}
            className="
              min-h-11 rounded-xl
              border border-slate-300
              px-4 text-sm font-semibold
              text-slate-700
              transition-colors
              hover:bg-slate-50
              disabled:cursor-not-allowed
              disabled:opacity-50
            "
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={pending}
            className="
              min-h-11 rounded-xl
              bg-teal-800 px-5
              text-sm font-semibold text-white
              transition-colors
              hover:bg-teal-900
              disabled:cursor-wait
              disabled:opacity-60
            "
          >
            {pending
              ? 'Saving…'
              : initialReading
                ? 'Save changes'
                : 'Save reading'}
          </button>
        </div>
      </form>
      </div>
    </dialog>
  );
}

export function ReadingFormDialog(props) {
  if (!props.open) return null;

  const key =
    props.initialReading?.id ??
    `${props.initialDate ?? 'today'}-${props.initialTimeSlot ?? 'new'}`;

  return <ReadingFormDialogContent key={key} {...props} />;
}
