import { CanDeactivateFn } from '@angular/router';

/** Anything the guard can ask about unsaved work. */
export interface UnsavedChangesAware {
  hasUnsavedChanges(): boolean;
}

/**
 * Stops a route change from throwing away edits.
 *
 * Saving in the CV editor is manual, so a stray click on "Dashboard" or the back
 * button would otherwise lose whatever was typed since the last Save. The
 * component is destroyed by the navigation, so the question has to be asked
 * here, before the router commits to it.
 */
export const unsavedChangesGuard: CanDeactivateFn<UnsavedChangesAware> = (component) => {
  if (!component || typeof component.hasUnsavedChanges !== 'function') return true;
  if (!component.hasUnsavedChanges()) return true;

  return window.confirm(
    'لديك تغييرات غير محفوظة في السيرة الذاتية. هل تريد الخروج بدون حفظ؟\n\n' +
      'You have unsaved changes. Leave without saving?'
  );
};
