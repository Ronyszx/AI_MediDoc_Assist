import { AbstractControl, ValidationErrors } from '@angular/forms';

export function trimmedRequired(control: AbstractControl): ValidationErrors | null {
  return typeof control.value === 'string' && control.value.trim().length > 0
    ? null
    : { required: true };
}

export function localToday(): string {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
}

export function pastOrPresentDate(control: AbstractControl): ValidationErrors | null {
  const value: string = control.value;
  if (!value) {
    return null;
  }
  const date = new Date(`${value}T00:00:00`);
  const parts = value.split('-').map(Number);
  const valid =
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    date.getFullYear() === parts[0] &&
    date.getMonth() + 1 === parts[1] &&
    date.getDate() === parts[2];
  return valid && value <= localToday() ? null : { birthDate: true };
}
