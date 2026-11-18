import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Attribute component: keeps native form submission, keyboard and ARIA behaviour. */
@Component({
  selector: 'button[anButton], a[anButton]', standalone: true,
  template: '<ng-content />',
  host: { '[attr.data-variant]': 'variant()' },
  styleUrl: './an-button.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnButtonComponent {
  readonly variant = input<'primary' | 'secondary' | 'emergency' | 'text' | 'icon' | 'custom'>('primary');
}
