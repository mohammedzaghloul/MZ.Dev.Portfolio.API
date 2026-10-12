import { TestBed } from '@angular/core/testing';
import { EntryListEditorComponent, EntrySpec } from './entry-list-editor.component';

describe('EntryListEditorComponent', () => {
  it('opens a new entry so its fields can be edited immediately', async () => {
    await TestBed.configureTestingModule({
      imports: [EntryListEditorComponent]
    }).compileComponents();

    const fixture = TestBed.createComponent(EntryListEditorComponent);
    const component = fixture.componentInstance;
    component.items = [];
    component.spec = {
      fields: [{ key: 'company', label: 'Company', placeholder: 'Company name' }],
      headingKeys: ['company'],
      addLabel: 'Add experience'
    } satisfies EntrySpec;
    component.itemsChange.subscribe((items) => { component.items = items; });
    fixture.detectChanges();

    fixture.nativeElement.querySelector('.entries__add').click();
    fixture.detectChanges();

    expect(component.items.length).toBe(1);
    expect(component.isOpen(0)).toBe(true);
    expect(fixture.nativeElement.querySelector('input[placeholder="Company name"]')).not.toBeNull();
  });
});
