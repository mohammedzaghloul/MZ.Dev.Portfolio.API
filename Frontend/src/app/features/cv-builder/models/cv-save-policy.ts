/**
 * Saving in the CV editor is the user's decision, not a side effect of typing.
 *
 * It used to autosave on a debounce, so a half-typed bullet was written to the
 * server before the sentence existed and there was no way to leave an edit
 * unsaved. Now the editor only writes when Save is pressed (or when a flow such
 * as downloading a PDF has to persist first), and leaving with unsaved changes
 * asks for confirmation.
 */
export class CvSavePolicy {
  /** Autosave is off for good; kept as a field so a future flow can opt in. */
  private autosaveEnabled = false;
  private explicitSaveRequired = false;

  canAutosave(): boolean {
    return this.autosaveEnabled && !this.explicitSaveRequired;
  }

  requireExplicitSave(): void {
    this.explicitSaveRequired = true;
  }

  onManualSave(): void {
    this.explicitSaveRequired = false;
  }
}
