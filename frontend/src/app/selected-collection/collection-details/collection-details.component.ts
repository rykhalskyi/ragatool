import { Component, Input, OnChanges, signal, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CollectionDetails } from '../../client/models/CollectionDetails';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog } from '@angular/material/dialog'; // Import MatDialog
import { MatButtonModule } from '@angular/material/button';
import { InspectDialogComponent } from '../inspect-dialog/inspect-dialog.component'; // Import InspectDialogComponent
import { SummaryDialogComponent } from '../summary-dialog/summary-dialog.component';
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

  protected canInspect = signal<boolean>(false);
  constructor(public dialog: MatDialog) {} // Inject MatDialog
  ngOnChanges(changes: SimpleChanges): void {
    if (this.collectionDetails?.count)
    {
      this.canInspect.set(this.collectionDetails?.count > 0);
    }
    else{
      this.canInspect.set(false);
    }
    console.log('can inspect', this.collectionDetails?.count, this.canInspect);
  }

  openInspectDialog(): void {
    if (this.collectionDetails) {
      this.dialog.open(InspectDialogComponent, {
        width: '900px',
        maxWidth: '94vw',
        height: '640px',
        maxHeight: '88vh',
        data: { collectionId: this.collectionDetails.id }
      });
    }
  }

  openSummaryDialog(): void {
    if (this.collectionDetails) {
      this.dialog.open(SummaryDialogComponent, {
        width: '1000px',
        maxWidth: '94vw',
        height: '750px',
        maxHeight: '88vh',
        data: { 
          collectionId: this.collectionDetails.id,
          collectionName: this.collectionDetails.name 
        }
      });
    }
  }
}
