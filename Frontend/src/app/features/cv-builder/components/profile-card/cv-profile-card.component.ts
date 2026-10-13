import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';

import { CvApiService } from '../../services/cv-api.service';
import { CvData, CvLink } from '../../models/cv-data.model';
import {
  CV_LINK_TYPES,
  CvLinkType,
  linkType,
  normalizeLinkValue,
  validateLinkValue
} from '../../models/cv-links';
import {
  PERSONAL_DETAIL_ICONS,
  PERSONAL_DETAIL_LABELS,
  PERSONAL_DETAIL_KEYS,
  PersonalDetailKey,
  manifestFor
} from '../../models/template-manifest';
import { PROFILE_STRINGS } from '../../models/cv-strings';
import {
  PHOTO_MAX_BYTES,
  processPhotoFile,
  squareCropSource,
  validatePhotoFile
} from '../../models/cv-photo';

/** The cropper's square frame, in CSS pixels. */
const CROP_FRAME_SIDE = 260;

/** How many detail picker entries stay visible before "Show more". */
const DETAILS_COLLAPSED_COUNT = 4;

interface CropImage {
  url: string;
  file: File;
  width: number;
  height: number;
}

/**
 * The Profile & contact card.
 *
 * The card shows exactly what the selected template's manifest allows: the
 * photo block only exists when the template has a photo slot, personal detail
 * fields appear only for details the template renders (the rest wait in the
 * "Not shown in this template" group, still editable), and the link list is
 * labelled with how many links the template actually draws.
 *
 * The card never deletes anything. Every edit is a patch upward; the document
 * owns the data and the template only decides what is drawn.
 */
@Component({
  selector: 'app-cv-profile-card',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cv-profile-card.component.html',
  styleUrls: ['./cv-profile-card.component.css', '../../cv-builder.tokens.css']
})
export class CvProfileCardComponent {
  private readonly api = inject(CvApiService);

  /** The document's profile data. */
  readonly data = input.required<CvData>();

  /** The selected template; its manifest decides what this card offers. */
  readonly templateId = input<string>('classic');

  /** Whether the card is expanded. The header lives in the workspace. */
  readonly open = input<boolean>(true);

  /** Emitted when the user clicks the card header. */
  readonly toggle = output<void>();

  /** Every edit, as a partial patch the workspace applies to the document. */
  readonly patchData = output<Partial<CvData>>();

  readonly strings = PROFILE_STRINGS;
  readonly linkTypes = CV_LINK_TYPES;
  readonly detailKeys = PERSONAL_DETAIL_KEYS;
  readonly detailLabels = PERSONAL_DETAIL_LABELS;
  readonly detailIcons = PERSONAL_DETAIL_ICONS;
  readonly photoMaxMb = Math.round(PHOTO_MAX_BYTES / 1024 / 1024);

  /* ---- manifest-driven state --------------------------------------- */

  private readonly manifest = computed(() => manifestFor(this.templateId()));

  readonly photoSupported = computed(() => this.manifest().capabilities.photo !== 'none');

  readonly linkMax = computed(() => Math.max(0, this.manifest().capabilities.links.max));

  readonly links = computed<CvLink[]>(() => this.data().links ?? []);

  readonly hiddenLinkCount = computed(() =>
    Math.max(0, this.links().length - this.linkMax())
  );

  private readonly _detailValues = computed(() => this.data().personalDetails ?? {});

  /** Public accessor for the detail values map. */
  readonly detailValues = computed(() => this._detailValues());

  /** Detail keys the user added that this template renders. */
  readonly shownDetailKeys = computed(() => {
    const allowed = new Set(this.manifest().capabilities.personalDetails);
    return PERSONAL_DETAIL_KEYS.filter((key) => allowed.has(key) && key in this._detailValues());
  });

  /** Detail keys the user added that this template does not render. */
  readonly hiddenDetailKeys = computed(() => {
    const allowed = new Set(this.manifest().capabilities.personalDetails);
    return PERSONAL_DETAIL_KEYS.filter((key) => !allowed.has(key) && key in this._detailValues());
  });

  /** Detail keys the user has not added yet - what the picker offers. */
  readonly availableDetailKeys = computed(() => {
    const present = new Set(Object.keys(this._detailValues()));
    return PERSONAL_DETAIL_KEYS.filter((key) => !present.has(key));
  });

  /* ---- picker state ------------------------------------------------- */

  readonly tipsOpen = signal(false);
  readonly detailsExpanded = signal(false);
  readonly notShownOpen = signal(false);
  readonly linkSearch = signal('');
  /** Whether the full link list is showing; see visibleLinkTypes. */
  readonly linksExpanded = signal(false);

  /** How many link chips show before Show More. */
  static readonly LINK_CHIP_COUNT = 10;

  /**
   * The link types offered as chips.
   *
   * Twenty-six chips is not a list anybody reads, so the common ones show and
   * Show More reveals the rest. The search still narrows it - it is how you
   * reach the twenty-fourth network - but it is no longer the only way in.
   */
  readonly visibleLinkTypes = computed<CvLinkType[]>(() => {
    const query = this.linkSearch().trim().toLowerCase();
    const matched = query
      ? CV_LINK_TYPES.filter(
          (type) => type.label.toLowerCase().includes(query) || type.id.includes(query)
        )
      : [...CV_LINK_TYPES];
    // A search means you already know which one you want; only the
    // unsearched list is worth truncating.
    return query || this.linksExpanded()
      ? matched
      : matched.slice(0, CvProfileCardComponent.LINK_CHIP_COUNT);
  });

  readonly filteredLinkTypes = computed<CvLinkType[]>(() => this.visibleLinkTypes());

  /* ---- photo state --------------------------------------------------- */

  readonly photoBusy = signal(false);
  readonly photoError = signal<string | null>(null);
  readonly cropImage = signal<CropImage | null>(null);
  readonly cropZoom = signal(1);
  readonly cropOffsets = signal({ x: 0, y: 0 });

  private drag: { pointerId: number; startX: number; startY: number; originX: number; originY: number } | null = null;

  /** The name input, for the blank preview's "start typing" shortcut. */
  readonly fullNameInput = viewChild<ElementRef<HTMLInputElement>>('fullNameInput');

  focusFullName(): void {
    this.fullNameInput()?.nativeElement.focus();
  }

  /* ---- simple fields -------------------------------------------------- */

  patchField(key: 'fullName' | 'title' | 'email' | 'phone' | 'location', value: string): void {
    this.patchData.emit({ [key]: value });
  }

  /* ---- personal details ------------------------------------------------ */

  detailLabel(key: PersonalDetailKey): string {
    return PERSONAL_DETAIL_LABELS[key];
  }

  detailIcon(key: PersonalDetailKey): string {
    return PERSONAL_DETAIL_ICONS[key];
  }

  visibleAvailableDetailKeys(): PersonalDetailKey[] {
    const available = this.availableDetailKeys();
    return this.detailsExpanded() ? available : available.slice(0, DETAILS_COLLAPSED_COUNT);
  }

  addDetail(key: PersonalDetailKey): void {
    this.patchData.emit({ personalDetails: { ...this._detailValues(), [key]: '' } });
  }

  setDetail(key: PersonalDetailKey, value: string): void {
    this.patchData.emit({ personalDetails: { ...this._detailValues(), [key]: value } });
  }

  removeDetail(key: PersonalDetailKey): void {
    const next = { ...this._detailValues() };
    delete next[key];
    this.patchData.emit({ personalDetails: next });
  }

  /* ---- links ------------------------------------------------------------ */

  linkTypeOf(link: CvLink): CvLinkType {
    return linkType(link.type);
  }

  linkIcon(typeId: string): { d: string } {
    return linkType(typeId).icon;
  }

  addLink(typeId: string): void {
    // Normalise what is already there so a stored value is never a raw draft.
    const links = [
      ...this.links().map((link) => ({ ...link, value: normalizeLinkValue(link.type, link.value) })),
      { type: typeId, value: '' }
    ];
    this.patchData.emit({ links });
    this.linkSearch.set('');
  }

  setLinkValue(index: number, value: string): void {
    const next = this.links().map((link, i) => (i === index ? { ...link, value } : link));
    this.patchData.emit({ links: next });
  }

  /** Normalises one row's value once the user is done typing in it. */
  commitLinkValue(index: number): void {
    const link = this.links()[index];
    if (!link) return;
    const normalized = normalizeLinkValue(link.type, link.value);
    if (normalized !== link.value) this.setLinkValue(index, normalized);
  }

  setLinkLabel(index: number, label: string): void {
    const next = this.links().map((link, i) => (i === index ? { ...link, label } : link));
    this.patchData.emit({ links: next });
  }

  moveLink(index: number, delta: number): void {
    const next = [...this.links()];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    this.patchData.emit({ links: next });
  }

  removeLink(index: number): void {
    this.patchData.emit({ links: this.links().filter((_, i) => i !== index) });
  }

  linkError(index: number): string | null {
    const link = this.links()[index];
    if (!link) return null;
    return validateLinkValue(link.type, link.value);
  }

  /* ---- photo ------------------------------------------------------------ */

  photoFileName(): string {
    const url = this.data().photo?.url ?? '';
    return url.split('/').pop() || 'photo';
  }

  onPhotoFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    const problem = validatePhotoFile(file);
    if (problem) {
      this.photoError.set(problem);
      return;
    }
    this.photoError.set(null);

    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      this.cropImage.set({ url, file, width: image.naturalWidth, height: image.naturalHeight });
      this.cropZoom.set(1);
      this.cropOffsets.set({ x: 0, y: 0 });
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      this.photoError.set(PROFILE_STRINGS.photoErrorGeneric);
    };
    image.src = url;
  }

  cancelCrop(): void {
    if (this.cropImage()) URL.revokeObjectURL(this.cropImage()!.url);
    this.cropImage.set(null);
  }

  removePhoto(): void {
    // The photo is a reference; dropping it leaves every other field alone.
    this.patchData.emit({ photo: undefined });
  }

  /** Displayed size of the image inside the cropper frame, before the zoom. */
  cropBaseWidth(): number {
    const image = this.cropImage();
    if (!image) return CROP_FRAME_SIDE;
    const scale = CROP_FRAME_SIDE / Math.min(image.width, image.height);
    return Math.round(image.width * scale);
  }

  cropBaseHeight(): number {
    const image = this.cropImage();
    if (!image) return CROP_FRAME_SIDE;
    const scale = CROP_FRAME_SIDE / Math.min(image.width, image.height);
    return Math.round(image.height * scale);
  }

  onCropPointerDown(event: PointerEvent): void {
    if (!this.cropImage()) return;
    this.drag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: this.cropOffsets().x,
      originY: this.cropOffsets().y
    };
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
  }

  onCropPointerMove(event: PointerEvent): void {
    if (!this.drag || event.pointerId !== this.drag.pointerId) return;
    this.cropOffsets.set({
      x: this.drag.originX + (event.clientX - this.drag.startX),
      y: this.drag.originY + (event.clientY - this.drag.startY)
    });
  }

  onCropPointerUp(event: PointerEvent): void {
    if (this.drag?.pointerId === event.pointerId) this.drag = null;
  }

  async saveCrop(): Promise<void> {
    const image = this.cropImage();
    if (!image) return;

    this.photoBusy.set(true);
    this.photoError.set(null);
    try {
      const crop = squareCropSource(
        image.width,
        image.height,
        this.cropZoom(),
        this.cropOffsets().x,
        this.cropOffsets().y,
        CROP_FRAME_SIDE
      );
      const processed = await processPhotoFile(image.file, crop);
      const photoFile = new File([processed.blob], 'photo.webp', { type: processed.mime, lastModified: Date.now() });
      const { url } = await firstValueFrom(this.api.uploadPhoto(photoFile));
      this.patchData.emit({ photo: { url } });
      this.cancelCrop();
    } catch {
      this.photoError.set(PROFILE_STRINGS.photoErrorGeneric);
    } finally {
      this.photoBusy.set(false);
    }
  }
}
