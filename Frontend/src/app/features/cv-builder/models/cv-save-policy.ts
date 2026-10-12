/** Keeps deliberately loaded demo content in memory until the user saves it. */
export class CvSavePolicy {
  private explicitSaveRequired = false;

  canAutosave(): boolean {
    return !this.explicitSaveRequired;
  }

  requireExplicitSave(): void {
    this.explicitSaveRequired = true;
  }

  onManualSave(): void {
    this.explicitSaveRequired = false;
  }
}
