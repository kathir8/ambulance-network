# Public app translations

All rendered copy belongs in `en.json` and `ta.json`, under matching keys. Components use `t('entry.helpIsCloser')` or `locale.text(key)`; do not embed English/Tamil pairs in TypeScript or templates.

Use parameters for dynamic messages: `t('auth.resendCountdown', { seconds: 30 })`. Keep full sentences in the dictionaries instead of concatenating translated fragments. Language names intentionally use their native labels in both dictionaries.

Both JSON dictionaries are imported at build time for offline availability. `TranslationKey` checks keys in TypeScript, and the dictionary type checks Tamil key coverage. Page titles use route `titleKey` data and update when the language changes.
