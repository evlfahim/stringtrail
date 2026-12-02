import { describe, it, expect } from 'vitest';
import { STRINGTRAIL_CORE_VERSION, placeholder } from './index.js';

describe('core scaffold', () => {
  it('exposes version', () => {
    expect(STRINGTRAIL_CORE_VERSION).toBe('0.1.0');
    expect(placeholder()).toBe('0.1.0');
  });
});
