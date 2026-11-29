import { Component, EventEmitter, Input, OnChanges, Output, signal, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CollectionDetails } from '../../client/models/CollectionDetails';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { TestIds } from '../../testing/test-ids';

@Component({
  selector: 'app-collection-details',
  standalone: true,
  imports: [CommonModule, MatListModule, MatIconModule, MatButtonModule],
  templateUrl: './collection-details.component.html',
  styleUrls: ['./collection-details.component.scss']
})
export class CollectionDetailsComponent implements OnChanges{
  protected readonly TestIds = TestIds;
  @Input() collectionDetails: CollectionDetails | null = null;
  @Input() filesImported: boolean = false;
  @Output() inspectRequested = new EventEmitter<void>();
  @Output() summaryRequested = new EventEmitter<void>();

  protected canInspect = signal<boolean>(false);
  ngOnChanges(changes: SimpleChanges): void {
    const count = Number(this.collectionDetails?.count ?? 0);
    this.canInspect.set(!!this.collectionDetails?.id && count > 0);
  }

  openInspectDialog(): void {
    if (this.canInspect()) {
      this.inspectRequested.emit();
    }
  }

  openSummaryDialog(): void {
    if (this.canInspect()) {
      this.summaryRequested.emit();
    }
  }
}
