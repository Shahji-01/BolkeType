import { expect, it } from 'vitest';
import { editDraft } from '../../../../packages/shared/draftEdit';
it('applies precise spoken edits locally without interpreting replacement tokens', () => {
  expect(editDraft('Plan for Monday.', 'Change Monday to Tuesday.')).toBe('Plan for Tuesday.');
  expect(editDraft('Pay ₹20 now.', 'replace ₹20 with $30')).toBe('Pay $30 now.');
  expect(editDraft('कल मिलेंगे।', 'replace कल with आज')).toBe('आज मिलेंगे।');
  expect(editDraft('कल मिलेंगे।', 'कल की जगह आज लिखो।')).toBe('आज मिलेंगे।');
  expect(editDraft('Call on Monday.', 'Monday ki jagah Tuesday likho')).toBe('Call on Tuesday.');
  expect(editDraft('Done. Send later.', 'last sentence hata do')).toBe('Done.');
  expect(editDraft('Meet at 3.30. Bring the files.', 'Remove the last sentence.')).toBe('Meet at 3.30.');
});
it('does not silently pick a match or remove an entire draft', () => {
  expect(() => editDraft('two two', 'replace two with three')).toThrow('more than once');
  expect(() => editDraft('tomorrow', 'replace row with bat')).toThrow('exact phrase');
  expect(() => editDraft('Hello', 'delete last sentence')).toThrow();
  expect(editDraft('Hi!', 'make this shorter')).toBeUndefined();
});
