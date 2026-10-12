import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SiteSettingsService, VerificationMethod } from '../../../core/services/site-settings.service';

interface MethodOption {
  value: VerificationMethod;
  label: string;
  description: string;
  icon: string;
}

@Component({
  selector: 'app-auth-settings',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './auth-settings.component.html',
  styleUrl: './auth-settings.component.scss'
})
export class AuthSettingsComponent implements OnInit {
  private readonly settingsService = inject(SiteSettingsService);

  readonly methods: MethodOption[] = [
    {
      value: 'PhoneOtp',
      label: 'Phone OTP only',
      description: 'A 6-digit code is sent to the WhatsApp number. No email confirmation is required.',
      icon: 'fab fa-whatsapp'
    },
    {
      value: 'EmailLink',
      label: 'Email link only',
      description: 'A verification link is sent to the email address. No phone number is needed.',
      icon: 'fas fa-envelope'
    },
    {
      value: 'Both',
      label: 'Phone OTP and email',
      description: 'Both are required before the account can be used.',
      icon: 'fas fa-shield-halved'
    }
  ];

  readonly loading = signal<boolean>(true);
  readonly saving = signal<boolean>(false);
  readonly errorMsg = signal<string | null>(null);
  readonly successMsg = signal<string | null>(null);

  selectedMethod: VerificationMethod = 'PhoneOtp';
  defaultEmail = '';

  ngOnInit(): void {
    this.settingsService.load().subscribe({
      next: res => {
        this.selectedMethod = res.verificationMethod;
        this.defaultEmail = res.defaultEmail ?? '';
        this.loading.set(false);
      },
      error: err => {
        this.errorMsg.set(err.error?.message || 'Could not load the current settings.');
        this.loading.set(false);
      }
    });
  }

  get currentOption(): MethodOption {
    return this.methods.find(m => m.value === this.selectedMethod) ?? this.methods[0];
  }

  save(): void {
    this.errorMsg.set(null);
    this.successMsg.set(null);
    this.saving.set(true);

    const payload = {
      verificationMethod: this.selectedMethod,
      defaultEmail: this.defaultEmail.trim() ? this.defaultEmail.trim() : null
    };

    this.settingsService.update(payload).subscribe({
      next: res => {
        this.saving.set(false);
        this.selectedMethod = res.verificationMethod;
        this.defaultEmail = res.defaultEmail ?? '';
        this.successMsg.set('Settings saved. New registrations will use this verification method.');
      },
      error: err => {
        this.saving.set(false);
        this.errorMsg.set(err.error?.message || 'Could not save the settings.');
      }
    });
  }
}