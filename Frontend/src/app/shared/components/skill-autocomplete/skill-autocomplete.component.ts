import { Component, input, output, model, computed, signal, HostListener, ElementRef, viewChild, inject, AfterViewInit, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';

export interface SkillOption {
  name: string;
  icon: string;
  category: string;
  aliases: string[];
  isCustom?: boolean;
}

@Component({
  selector: 'app-skill-autocomplete',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './skill-autocomplete.component.html',
  styleUrls: ['./skill-autocomplete.component.scss']
})
export class SkillAutocompleteComponent implements AfterViewInit {
  private http = inject(HttpClient);
  private el = inject(ElementRef);
  private platformId = inject(PLATFORM_ID);

  readonly placeholder = input<string>('Type a skill name...');
  readonly query = model<string>('');
  readonly selected = model<SkillOption | null>(null);

  readonly skillSelected = output<SkillOption>();
  readonly customName = output<string>();

  readonly allSkills = signal<SkillOption[]>([]);
  readonly isOpen = signal<boolean>(false);
  readonly highlightIndex = signal<number>(-1);

  private readonly inputEl = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  readonly filteredSkills = computed(() => {
    const q = this.query().toLowerCase().trim();
    if (!q) return [];
    const skills = this.allSkills();
    const matches = skills.filter(s => {
      if (s.name.toLowerCase().includes(q)) return true;
      return s.aliases.some(a => a.toLowerCase().includes(q));
    });
    return matches.slice(0, 8);
  });

  readonly showCreateCustom = computed(() => {
    const q = this.query().toLowerCase().trim();
    if (!q || q.length < 1) return false;
    const skills = this.filteredSkills();
    if (skills.length === 0) return true;
    return !skills.some(s => s.name.toLowerCase() === q);
  });

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      this.http.get<SkillOption[]>('/data/skills.json').subscribe({
        next: data => this.allSkills.set(data),
        error: () => this.allSkills.set([])
      });
    }
  }

  ngAfterViewInit() {
    if (isPlatformBrowser(this.platformId)) {
      this.inputEl()?.nativeElement?.focus();
    }
  }

  onInput(e: Event) {
    const value = (e.target as HTMLInputElement).value;
    this.query.set(value);
    this.isOpen.set(value.trim().length > 0);
    this.highlightIndex.set(-1);
    this.selected.set(null);
  }

  onFocus() {
    if (this.query().trim().length > 0) {
      this.isOpen.set(true);
    }
  }

  selectSkill(skill: SkillOption) {
    this.query.set(skill.name);
    this.selected.set(skill);
    this.isOpen.set(false);
    this.skillSelected.emit(skill);
  }

  selectCustom() {
    const name = this.query().trim();
    if (!name) return;
    this.customName.emit(name);
    this.isOpen.set(false);
  }

  @HostListener('keydown', ['$event'])
  onKeydown(e: KeyboardEvent) {
    if (!this.isOpen()) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        this.isOpen.set(true);
      }
      return;
    }

    const skills = this.filteredSkills();
    const maxIndex = skills.length + (this.showCreateCustom() ? 1 : 0) - 1;

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        this.highlightIndex.set(Math.min(this.highlightIndex() + 1, maxIndex));
        this.scrollIntoView();
        break;
      case 'ArrowUp':
        e.preventDefault();
        this.highlightIndex.set(Math.max(this.highlightIndex() - 1, -1));
        break;
      case 'Enter':
        e.preventDefault();
        if (this.highlightIndex() >= 0 && this.highlightIndex() < skills.length) {
          this.selectSkill(skills[this.highlightIndex()]);
        } else if (this.highlightIndex() === skills.length && this.showCreateCustom()) {
          this.selectCustom();
        }
        break;
      case 'Escape':
        this.isOpen.set(false);
        this.highlightIndex.set(-1);
        break;
    }
  }

  @HostListener('document:click', ['$event'])
  onClickOutside(e: MouseEvent) {
    if (!this.el.nativeElement.contains(e.target)) {
      this.isOpen.set(false);
    }
  }

  trackByName(_index: number, item: SkillOption) {
    return item.name;
  }

  private scrollIntoView() {
    if (!isPlatformBrowser(this.platformId)) return;
    setTimeout(() => {
      const el = document.querySelector('.skill-autocomplete-dropdown .highlight');
      el?.scrollIntoView({ block: 'nearest' });
    });
  }
}
