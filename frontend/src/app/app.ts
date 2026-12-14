import { Component, HostListener, inject, signal } from '@angular/core';
import { SessionService } from './core/auth/session.service';
import { SignInComponent } from './features/access/sign-in.component';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { IconComponent } from './shared/ui/icon.component';

@Component({
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent, SignInComponent],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  readonly session = inject(SessionService);
  readonly menuOpen = signal(false);

  toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  @HostListener('document:keydown.escape')
  closeMenu(): void {
    this.menuOpen.set(false);
  }
}
