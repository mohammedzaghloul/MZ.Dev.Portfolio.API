import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CV_CONTROL_ICONS } from '../cv-section-icons';

/** One editable field of a record. */
export interface EntryField {
  key: string;
  label: string;
  placeholder?: string;
  multiline?: boolean;
  /**
   * How much of the row the field takes.
   *
   * Every field was full width, so three short ones - start date, end date,
   * location - stacked into three rows to hold about twenty characters each.
   * The pane was mostly whitespace and the record read as longer than it is.
   * Marking the short ones lets them share a line, which is the whole reason
   * this hint exists; `full` stays the default so a field nobody sized keeps
   * behaving exactly as it did.
   */
  width?: 'full' | 'half' | 'third';
}

/** Describes how a whole repeated section is laid out. */
export interface EntrySpec {
  /** The fields of a single record, in the order the user should see them. */
  fields: EntryField[];
  /** Which field names the record in the collapsed header. */
  headingKeys: string[];
  /** Whether each record carries a bullet list. */
  bullets?: boolean;
  /** Label on the "add" button. */
  addLabel: string;
}

type Entry = Record<string, unknown> & { bullets?: string[] };

/**
 * Generic editor for a repeated, structured record — an experience, a project,
 * an education or a language.
 *
 * Every field is bound by name rather than through a per-section template, so
 * all four sections share one implementation and a new one costs a spec object
 * instead of another component. The records themselves stay structured all the
 * way down; nothing here flattens a record into a single string.
 *
 * `T` is the concrete record type, so binding it to `experience` hands back a
 * fully typed `CvExperience[]` rather than a loose object.
 */
@Component({
  selector: 'app-entry-list-editor',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './entry-list-editor.component.html',
  styleUrls: ['./entry-list-editor.component.css', '../../cv-builder.tokens.css']
})
export class EntryListEditorComponent<T extends object = Entry> {
  @Input({ required: true }) items: T[] = [];
  @Input({ required: true }) spec!: EntrySpec;
  @Output() readonly itemsChange = new EventEmitter<T[]>();

  /** The row controls; see CV_CONTROL_ICONS. */
  readonly ctl = CV_CONTROL_ICONS;

  /** Which records are expanded. A fresh record starts open. */
  open = new Set<number>();

  /**
   * Reads one field for the template.
   *
   * `T` is a plain object type, so indexing it by a runtime key is only
   * type-safe through this helper. Defaults to '' so a field the record does not
   * carry yet binds to an empty control instead of `undefined`.
   */
  value(item: T, key: string): unknown {
    return (item as Entry)?.[key] ?? '';
  }

  heading(item: T): string {
    const record = item as Entry;
    const text = this.spec.headingKeys
      .map((key) => String(record?.[key] ?? '').trim())
      .filter(Boolean)
      .join(' — ');

    return text || 'Untitled';
  }

  toggle(index: number): void {
    if (this.open.has(index)) this.open.delete(index);
    else this.open.add(index);

    // The open set is mutated in place, so the view has to be told.
    this.open = new Set(this.open);
  }

  isOpen(index: number): boolean {
    return this.open.has(index);
  }

  add(): void {
    const blank: Entry = {};
    for (const field of this.spec.fields) blank[field.key] = '';
    if (this.spec.bullets) blank['bullets'] = [];

    const index = this.items.length;
    this.open.add(index);
    this.open = new Set(this.open);
    this.emit([...this.items, blank as T]);
  }

  remove(index: number): void {
    this.open.delete(index);
    this.open = new Set(this.open);
    this.emit(this.items.filter((_, i) => i !== index));
  }

  /** Moves a record by one position; a no-op at either end. */
  move(index: number, delta: number): void {
    const target = index + delta;
    if (target < 0 || target >= this.items.length) return;

    const next = [...this.items];
    [next[index], next[target]] = [next[target], next[index]];
    this.emit(next);
  }

  updateField(index: number, key: string, value: unknown): void {
    this.emit(this.items.map((item, i) => (i === index ? ({ ...item, [key]: value } as T) : item)));
  }

  /* ---- Bullets --------------------------------------------------- */

  bullets(index: number): string[] {
    const value = (this.items[index] as Entry)?.['bullets'];
    return Array.isArray(value) ? (value as string[]) : [];
  }

  addBullet(index: number): void {
    this.updateField(index, 'bullets', [...this.bullets(index), '']);
  }

  updateBullet(index: number, bulletIndex: number, value: string): void {
    const next = [...this.bullets(index)];
    next[bulletIndex] = value;
    this.updateField(index, 'bullets', next);
  }

  removeBullet(index: number, bulletIndex: number): void {
    const next = this.bullets(index).filter((_, i) => i !== bulletIndex);
    this.updateField(index, 'bullets', next);
  }

  /**
   * An untouched bullet is dropped rather than stored as an empty string, so a
   * half-finished row never becomes a blank line on the page.
   */
  private emit(items: T[]): void {
    this.itemsChange.emit(
      items.map((item) => {
        const record = item as Entry;
        if (!this.spec.bullets || !Array.isArray(record['bullets'])) return item;

        const bullets = (record['bullets'] as string[]).map((bullet) => bullet.trim()).filter(Boolean);
        return { ...record, bullets } as T;
      })
    );
  }
}
