import { Component, inject } from '@angular/core';
import { SessionService } from '../../core/auth/session.service';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../../shared/ui/icon.component';

@Component({
  selector: 'ma-workspace-guide',
  imports: [RouterLink, IconComponent],
  templateUrl: './workspace-guide.component.html',
  styleUrl: './workspace-guide.component.scss',
})
export class WorkspaceGuideComponent {
  readonly canEdit = inject(SessionService).canEdit;
}
