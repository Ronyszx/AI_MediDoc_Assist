import { Component, input } from '@angular/core';

@Component({
  selector: 'ma-status-pill',
  template: `<span class="pill" [class.neutral]="tone() === 'neutral'"
    ><span class="dot"></span>{{ label() }}</span
  >`,
  styles: [
    ':host { display: inline-flex; }',
    '.pill { display: inline-flex; align-items: center; gap: 7px; font-size: .73rem; font-weight: 600; border-radius: 6px; padding: 5px 9px; background: #edf7f1; color: #307353; white-space: nowrap; }',
    '.dot { width: 5px; height: 5px; border-radius: 50%; background: currentColor; }',
    '.neutral { background: #f0f3f1; color: #738077; }',
  ],
})
export class StatusPillComponent {
  readonly label = input.required<string>();
  readonly tone = input<'positive' | 'neutral'>('positive');
}
