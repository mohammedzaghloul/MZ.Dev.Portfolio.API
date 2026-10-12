import { Component, forwardRef, signal, ElementRef, viewChildren } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

/**
 * Six-box OTP entry. Type a digit to jump to the next box, backspace to go
 * back, paste a full code to fill every box at once, arrows to move freely.
 * Implements ControlValueAccessor so it plugs into reactive forms via
 * formControlName.
 */
@Component({
  selector: 'app-otp-input',
  standalone: true,
  imports: [CommonModule],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => OtpInputComponent),
      multi: true
    }
  ],
  template: `
    <div class="otp-boxes" [class.disabled]="isDisabled()">
      @for (digit of digits(); track $index) {
        <input
          #box
          type="text"
          inputmode="numeric"
          autocomplete="one-time-code"
          maxlength="1"
          [value]="digit"
          [disabled]="isDisabled()"
          (input)="onInput($index, $event)"
          (keydown)="onKeyDown($index, $event)"
          (paste)="onPaste($event)"
          (focus)="onFocus($index)"
          (click)="selectBoxContent($event)"
          aria-label="Digit {{ $index + 1 }}"
        />
      }
    </div>
  `,
  styles: [`
    .otp-boxes {
      display: flex;
      gap: 0.6rem;
      justify-content: center;
      direction: ltr;
    }
    input {
      width: 3rem;
      height: 3.4rem;
      text-align: center;
      font-size: 1.35rem;
      font-weight: 800;
      font-family: 'Space Grotesk', 'Inter', sans-serif;
      color: var(--text);
      background: var(--surface2, rgba(255, 255, 255, 0.05));
      border: 1.5px solid var(--border, rgba(255, 255, 255, 0.15));
      border-radius: 0.75rem;
      outline: none;
      transition: border-color 0.2s ease, box-shadow 0.2s ease, transform 0.15s ease;
      caret-color: var(--accent, #8b5cf6);
    }
    input:focus {
      border-color: var(--accent, #8b5cf6);
      box-shadow: 0 0 0 4px rgba(var(--accent-rgb, 139, 92, 246), 0.15);
      transform: translateY(-1px);
    }
    input:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }
    @media (max-width: 420px) {
      input { width: 2.55rem; height: 3rem; font-size: 1.15rem; }
      .otp-boxes { gap: 0.45rem; }
    }
  `]
})
export class OtpInputComponent implements ControlValueAccessor {
  readonly digits = signal<string[]>(['', '', '', '', '', '']);
  readonly isDisabled = signal<boolean>(false);
  private readonly boxes = viewChildren<ElementRef<HTMLInputElement>>('box');

  private onChange: (value: string) => void = () => {};
  private onTouched: () => void = () => {};

  writeValue(value: string | null): void {
    const chars = (value || '').replace(/\D/g, '').slice(0, 6).split('');
    this.digits.set([0, 1, 2, 3, 4, 5].map(i => chars[i] ?? ''));
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.isDisabled.set(isDisabled);
  }

  /** Clicking a filled box selects its content so typing overwrites it. */
  selectBoxContent(event: Event): void {
    (event.target as HTMLInputElement).select();
  }

  onInput(index: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    const raw = input.value.replace(/\D/g, '');
    if (!raw) {
      this.setDigit(index, '');
      return;
    }

    // Typing/pasting multiple characters into one box spreads them forward.
    const chars = raw.split('');
    let cursor = index;
    for (const char of chars) {
      if (cursor > 5) break;
      this.setDigit(cursor, char);
      cursor++;
    }
    this.focusBox(Math.min(cursor, 5));
    this.emit();
  }

  onKeyDown(index: number, event: KeyboardEvent): void {
    if (event.key === 'Backspace') {
      event.preventDefault();
      if (this.digits()[index]) {
        this.setDigit(index, '');
        this.emit();
      } else if (index > 0) {
        this.focusBox(index - 1);
        this.setDigit(index - 1, '');
        this.emit();
      }
      return;
    }

    if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault();
      this.focusBox(index - 1);
    } else if (event.key === 'ArrowRight' && index < 5) {
      event.preventDefault();
      this.focusBox(index + 1);
    } else if (event.key.length === 1 && !/\d/.test(event.key) && !event.ctrlKey && !event.metaKey) {
      // Block non-digits from even appearing.
      event.preventDefault();
    }
  }

  onPaste(event: ClipboardEvent): void {
    event.preventDefault();
    const pasted = event.clipboardData?.getData('text') || '';
    const chars = pasted.replace(/\D/g, '').slice(0, 6).split('');
    if (chars.length === 0) return;

    this.digits.set([0, 1, 2, 3, 4, 5].map(i => chars[i] ?? ''));
    this.focusBox(Math.min(chars.length, 5));
    this.emit();
  }

  onFocus(_index: number): void {
    this.onTouched();
  }

  private setDigit(index: number, value: string): void {
    this.digits.update(current => {
      const next = [...current];
      next[index] = value;
      return next;
    });
  }

  private emit(): void {
    this.onChange(this.digits().join(''));
  }

  private focusBox(index: number): void {
    const box = this.boxes()[index];
    box?.nativeElement.focus();
  }
}
