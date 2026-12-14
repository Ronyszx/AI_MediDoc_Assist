import { Component, inject } from '@angular/core';
import { SessionService } from '../../core/auth/session.service';
import { IconComponent } from '../../shared/ui/icon.component';

@Component({
  selector: 'ma-sign-in',
  imports: [IconComponent],
  templateUrl: './sign-in.component.html',
  styleUrl: './sign-in.component.scss',
})
export class SignInComponent {
  readonly session = inject(SessionService);
}
