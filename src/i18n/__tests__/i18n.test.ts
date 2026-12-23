import { afterEach, describe, expect, it } from 'vitest';
import { en } from '../en';
import { id } from '../id';
import { resolveInitialLanguage, translate } from '../useTranslation';

describe('i18n dictionaries and translation helpers', () => {
  const originalLanguageDescriptor = Object.getOwnPropertyDescriptor(
    window.navigator,
    'language',
  );

  afterEach(() => {
    if (originalLanguageDescriptor) {
      Object.defineProperty(window.navigator, 'language', originalLanguageDescriptor);
    }
  });

  it('maintains exact key parity between en and id', () => {
    expect(Object.keys(id).sort()).toEqual(Object.keys(en).sort());
  });

  it('contains no emoji in en or id strings', () => {
    const emojiPattern = /\p{Extended_Pictographic}/u;
    for (const value of [...Object.values(en), ...Object.values(id)]) {
      expect(emojiPattern.test(value)).toBe(false);
    }
  });

  it('interpolates {token} placeholders cleanly', () => {
    expect(translate('en', 'brewHome.dayBadge', { days: 8 })).toBe('Day 8');
    expect(translate('id', 'brewHome.dayBadge', { days: 8 })).toBe('Hari 8');
    expect(translate('en', 'brewMode.stepOf', { current: 2, total: 5 })).toBe(
      'Step 2 of 5',
    );
    expect(translate('id', 'brewMode.stepOf', { current: 2, total: 5 })).toBe(
      'Langkah 2 dari 5',
    );
  });

  it('resolves initial language from stored preference or navigator.language', () => {
    Object.defineProperty(window.navigator, 'language', {
      value: 'id-ID',
      configurable: true,
    });
    expect(resolveInitialLanguage()).toBe('id');
    expect(resolveInitialLanguage('en')).toBe('en');

    Object.defineProperty(window.navigator, 'language', {
      value: 'en-US',
      configurable: true,
    });
    expect(resolveInitialLanguage()).toBe('en');
    expect(resolveInitialLanguage('id')).toBe('id');
  });
});
