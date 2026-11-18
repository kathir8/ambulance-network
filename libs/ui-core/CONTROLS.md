# Shared controls

`AnButtonComponent` uses native-element selectors, so `<button anButton>` is an Angular component, not a plain page-owned button. Use `type="button"` for actions and `type="submit"` for form submission. Bind native `[disabled]`, ARIA attributes and events on the host. Use `<a anButton>` for navigation. Common styles belong in the component; `custom` is reserved for composed choice/card controls with existing layouts.

`AnMobileNumberComponent` is a dedicated `ControlValueAccessor` and validator. It supports template-driven and reactive Angular forms and owns the India +91 field, numeric sanitation, ten-digit validation, keyboard hints and linked error text. Supply translated label, placeholder, country code and error text from the app's JSON dictionaries. Do not route phone fields through `AnInputComponent` or `AnSelectComponent`.

The public app's `EmergencyHelpComponent` owns the fixed emergency-help panel and translations. Reuse it without visual variants or page-level overrides; see `docs/DESIGN.md`. New control types should be implemented only when a page requires them.
