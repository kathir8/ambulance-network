import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'an-icon', standalone: true,
  template: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    @switch (name()) {
      @case ('home-health') { <path d="m3 11 9-8 9 8M5 10v11h14V10M12 11v7m-3.5-3.5h7"/> }
      @case ('hospital') { <path d="M4 3h16v18H4zM12 7v10m-5-5h10"/> }
      @case ('calendar') { <path d="M4 5h16v16H4zM4 10h16M8 2v6m8-6v6m-8 8 3 3 5-6"/> }
      @case ('bookings') { <path d="M6 3h14v18H6zM3 17h3M9 7h8M9 11h8M9 15h5"/> }
      @case ('person') { <circle cx="12" cy="7" r="3"/><path d="M4 21v-3c0-5 16-5 16 0v3z"/> }
      @case ('edit') { <path d="m15 3 6 6-11 11-7 1 1-7zM13 5l6 6"/> }
      @case ('verified') { <path d="m12 2 8 3v6c0 5-4 9-8 11-4-2-8-6-8-11V5zM8 12l3 3 5-6"/> }
      @case ('lock') { <path d="M5 10h14v11H5zM8 10V6a4 4 0 0 1 8 0v4M12 14v3"/> }
      @case ('ambulance') { <path d="M2 16V6h13v11H2M15 9h4l3 5v3h-7M6 8v5m-2.5-2.5h5M17 11v3h4"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/> }
      @case ('shield') { <path d="m12 2 8 3v6c0 5-4 9-8 11-4-2-8-6-8-11V5zM12 7v9m-4.5-4.5h9"/> }
      @case ('phone') { <path d="M4 3h4l2 5-3 2c2 4 3 5 7 7l2-3 5 2v4c-1 4-9 0-13-4S0 4 4 3Z"/> }
      @case ('back') { <path d="m15 5-7 7 7 7"/> }
      @case ('chevron') { <path d="m6 9 6 6 6-6"/> }
      @case ('check') { <path d="m5 12 4 4L19 6"/> }
      @case ('info') { <path d="m12 2 8 3v6c0 5-4 9-8 11-4-2-8-6-8-11V5zM12 7v6m0 4h.01"/> }
      @default { <path d="M3 12h18m-7-7 7 7-7 7"/> }
    }
  </svg>`,
  styles: [':host { display:inline-flex; width:24px; height:24px; flex-shrink:0; } svg { width:100%; height:100%; }'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IconComponent { readonly name = input('arrow'); }
