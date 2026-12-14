import { FormControl } from '@angular/forms';
import { localToday, pastOrPresentDate, trimmedRequired } from './patient-form.validators';

describe('Patient form validators', () => {
  it('rejects whitespace-only required values', () => {
    expect(trimmedRequired(new FormControl('   '))).toEqual({ required: true });
    expect(trimmedRequired(new FormControl(' Ada '))).toBeNull();
  });
  it('accepts today and earlier valid dates', () => {
    expect(pastOrPresentDate(new FormControl(localToday()))).toBeNull();
    expect(pastOrPresentDate(new FormControl('2000-02-29'))).toBeNull();
  });
  it('rejects invalid dates and future dates', () => {
    expect(pastOrPresentDate(new FormControl('2001-02-29'))).toEqual({ birthDate: true });
    expect(pastOrPresentDate(new FormControl('9999-12-31'))).toEqual({ birthDate: true });
  });
});
