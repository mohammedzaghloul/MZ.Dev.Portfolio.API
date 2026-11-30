import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CV_CONTROL_ICONS } from '../cv-section-icons';
import { RichTextEditorComponent } from '../rich-text-editor/rich-text-editor.component';

/** One editable field of a record. */
export interface EntryField {
  key: string;
  label: string;
  placeholder?: string;
  multiline?: boolean;
  width?: 'full' | 'half' | 'third';
}

/** Describes how a whole repeated section is laid out. */
export interface EntrySpec {
  fields: EntryField[];
  headingKeys: string[];
  bullets?: boolean;
  description?: boolean;
  currentCheckbox?: boolean;
  currentLabel?: string;
  addLabel: string;
}

type Entry = Record<string, unknown> & { bullets?: string[]; current?: boolean; startDate?: string; endDate?: string; period?: string };

@Component({
  selector: 'app-entry-list-editor',
  standalone: true,
  imports: [CommonModule, FormsModule, RichTextEditorComponent],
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

  value(item: T, key: string): unknown {
    return (item as Entry)?.[key] ?? '';
  }

  isCurrent(item: T): boolean {
    return !!(item as Entry)?.['current'];
  }

  toggleCurrent(index: number): void {
    const item = this.items[index] as Entry;
    const current = !item.current;
    
    // Automatically update period if dates exist
    const startDate = String(item.startDate || '').trim();
    const endDate = current ? 'Present' : String(item.endDate || '').trim();
    let period = item.period || '';
    if (startDate) {
      period = `${startDate} – ${endDate || (current ? 'Present' : '')}`;
    }

    const updated = {
      ...item,
      current,
      endDate: current ? '' : item.endDate,
      period
    };

    this.emit(this.items.map((it, i) => (i === index ? (updated as T) : it)));
  }

  descriptionValue(item: T): string {
    const value = (item as Entry)?.['description'];
    return typeof value === 'string' ? value : '';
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

    this.open = new Set(this.open);
  }

  isOpen(index: number): boolean {
    return this.open.has(index);
  }

  add(): void {
    const blank: Entry = {};
    for (const field of this.spec.fields) blank[field.key] = '';
    if (this.spec.bullets) blank['bullets'] = [];
    if (this.spec.description) blank['description'] = '';
    if (this.spec.currentCheckbox) blank['current'] = false;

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

  move(index: number, delta: number): void {
    const target = index + delta;
    if (target < 0 || target >= this.items.length) return;

    const next = [...this.items];
    [next[index], next[target]] = [next[target], next[index]];
    this.emit(next);
  }

  updateField(index: number, key: string, value: unknown): void {
    const item = this.items[index] as Entry;
    const updated = { ...item, [key]: value };

    // Update period automatically when startDate or endDate change
    if (key === 'startDate' || key === 'endDate') {
      const start = key === 'startDate' ? String(value || '').trim() : String(item.startDate || '').trim();
      const end = key === 'endDate' ? String(value || '').trim() : (item.current ? 'Present' : String(item.endDate || '').trim());
      if (start || end) {
        updated.period = [start, end].filter(Boolean).join(' – ');
      }
    }

    this.emit(this.items.map((it, i) => (i === index ? (updated as T) : it)));
  }

  /* ---- Bullets --------------------------------------------------- */

  bullets(index: number): string[] {
    const value = (this.items[index] as Entry)?.['bullets'];
    return Array.isArray(value) ? (value as string[]) : [];
  }

  addBullet(entryIndex: number): void {
    this.updateField(entryIndex, 'bullets', [...this.bullets(entryIndex), '']);
  }

  updateBullet(entryIndex: number, bulletIndex: number, value: string): void {
    const next = [...this.bullets(entryIndex)];
    next[bulletIndex] = value;
    this.updateField(entryIndex, 'bullets', next);
  }

  removeBullet(entryIndex: number, bulletIndex: number): void {
    const next = this.bullets(entryIndex).filter((_, i) => i !== bulletIndex);
    this.updateField(entryIndex, 'bullets', next);
  }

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
