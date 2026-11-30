import {
  Component,
  Input,
  Output,
  EventEmitter,
  AfterViewInit,
  OnChanges,
  SimpleChanges,
  ElementRef,
  ViewChild,
  HostListener,
  SecurityContext
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DomSanitizer } from '@angular/platform-browser';

@Component({
  selector: 'app-rich-text-editor',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './rich-text-editor.component.html',
  styleUrls: ['./rich-text-editor.component.css']
})
export class RichTextEditorComponent implements AfterViewInit, OnChanges {
  @Input() content: string = '';
  @Input() placeholder: string = 'Start writing…';
  @Output() contentChange = new EventEmitter<string>();
  @ViewChild('editor') editor!: ElementRef<HTMLDivElement>;

  private lastEmittedValue: string = '';

  // Active toolbar states
  isBold = false;
  isItalic = false;
  isUnderline = false;
  isUnorderedList = false;
  isOrderedList = false;

  // Link dialog state
  showLinkInput = false;
  linkUrl = '';
  private savedSelection: Range | null = null;

  constructor(private sanitizer: DomSanitizer) {}

  ngAfterViewInit(): void {
    if (this.editor) {
      const sanitized = this.cleanHtml(this.content || '');
      this.editor.nativeElement.innerHTML = sanitized;
      this.lastEmittedValue = sanitized;
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['content'] && this.editor) {
      const newContent = changes['content'].currentValue || '';
      if (newContent !== this.lastEmittedValue && newContent !== this.editor.nativeElement.innerHTML) {
        const sanitized = this.cleanHtml(newContent);
        this.editor.nativeElement.innerHTML = sanitized;
        this.lastEmittedValue = sanitized;
      }
    }
  }

  @HostListener('document:selectionchange')
  onSelectionChange(): void {
    this.updateActiveStates();
  }

  private cleanHtml(html: string): string {
    return this.sanitizer.sanitize(SecurityContext.HTML, html) ?? '';
  }

  private updateActiveStates(): void {
    if (!this.editor || !document.getSelection()?.anchorNode) return;
    
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return;
    const anchor = selection.anchorNode;
    if (!anchor || !this.editor.nativeElement.contains(anchor)) return;

    try {
      this.isBold = document.queryCommandState('bold');
      this.isItalic = document.queryCommandState('italic');
      this.isUnderline = document.queryCommandState('underline');
      this.isUnorderedList = document.queryCommandState('insertUnorderedList');
      this.isOrderedList = document.queryCommandState('insertOrderedList');
    } catch {
      // Query command state may fail silently
    }
  }

  onInput(): void {
    if (!this.editor) return;
    const rawHtml = this.editor.nativeElement.innerHTML;
    const sanitized = this.cleanHtml(rawHtml);
    this.lastEmittedValue = sanitized;
    this.contentChange.emit(sanitized);
    this.updateActiveStates();
  }

  execCommand(command: string, value: string = ''): void {
    this.editor.nativeElement.focus();
    document.execCommand(command, false, value);
    this.onInput();
  }

  formatBold(): void {
    this.execCommand('bold');
  }

  formatItalic(): void {
    this.execCommand('italic');
  }

  formatUnderline(): void {
    this.execCommand('underline');
  }

  openLinkDialog(): void {
    const selection = window.getSelection();
    if (selection && selection.rangeCount > 0) {
      this.savedSelection = selection.getRangeAt(0).cloneRange();
    } else {
      this.savedSelection = null;
    }
    this.linkUrl = '';
    this.showLinkInput = true;
  }

  cancelLink(): void {
    this.showLinkInput = false;
    this.linkUrl = '';
    this.savedSelection = null;
    this.editor.nativeElement.focus();
  }

  applyLink(): void {
    if (!this.linkUrl.trim()) {
      this.cancelLink();
      return;
    }

    let url = this.linkUrl.trim();
    if (!/^https?:\/\//i.test(url) && !url.startsWith('mailto:') && !url.startsWith('tel:')) {
      url = 'https://' + url;
    }

    this.editor.nativeElement.focus();
    if (this.savedSelection) {
      const selection = window.getSelection();
      if (selection) {
        selection.removeAllRanges();
        selection.addRange(this.savedSelection);
      }
    }

    document.execCommand('createLink', false, url);
    
    const links = this.editor.nativeElement.querySelectorAll('a');
    links.forEach((a) => {
      if (a.getAttribute('href') === url) {
        a.setAttribute('target', '_blank');
        a.setAttribute('rel', 'noopener noreferrer');
      }
    });

    this.showLinkInput = false;
    this.linkUrl = '';
    this.savedSelection = null;
    this.onInput();
  }

  formatUnorderedList(): void {
    this.execCommand('insertUnorderedList');
  }

  formatOrderedList(): void {
    this.execCommand('insertOrderedList');
  }

  formatUndo(): void {
    this.execCommand('undo');
  }

  formatRedo(): void {
    this.execCommand('redo');
  }
}
