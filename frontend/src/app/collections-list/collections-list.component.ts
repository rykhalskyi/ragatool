import { Component, OnInit, OnDestroy } from '@angular/core';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { CollectionsService } from '../client/services/CollectionsService';
import { Collection } from '../client/models/Collection';
import { Router } from '@angular/router';
import { MatDialogModule } from '@angular/material/dialog';
import { CollectionRefreshService } from '../collection-refresh.service';
import { Subscription } from 'rxjs';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { MatTooltipModule } from '@angular/material/tooltip'; // Import MatTooltipModule
import { TestIds } from '../testing/test-ids';
import { CurrentCollectionService } from '../agent-pane/current-collection.service';

@UntilDestroy()
@Component({
  selector: 'app-collections-list',
  standalone: true,
  imports: [
    MatListModule,
    MatIconModule,
    CommonModule,
    MatButtonModule,
    MatDialogModule,
    MatTooltipModule, // Add MatTooltipModule here
    // Removed: BrowserAnimationsModule
  ],
  templateUrl: './collections-list.component.html',
  styleUrl: './collections-list.component.scss'
})
export class CollectionsListComponent implements OnInit, OnDestroy {
  protected readonly TestIds = TestIds;
  collections: Collection[] = [];
  private refreshSubscription: Subscription;

  constructor(private router: Router,
    private collectionRefreshService: CollectionRefreshService,
    private currentCollectionService: CurrentCollectionService
  ) {
    this.refreshSubscription = this.collectionRefreshService.refreshNeeded$
    .pipe(untilDestroyed(this))
    .subscribe(() => {
      console.log('refresh triggered');
      this.fetchCollections();
    });
  }

  ngOnInit(): void {
    this.fetchCollections();
  }

  ngOnDestroy(): void {
    if (this.refreshSubscription) {
      this.refreshSubscription.unsubscribe();
    }
  }

  async fetchCollections(): Promise<void> {
    try {
      this.collections = await CollectionsService.readCollectionsCollectionsGet();
    } catch (error) {
      console.error('Error fetching collections:', error);
    }
  }

  selectCollection(collection: Collection): void {
    // Set the agent context from the already-loaded list item so a message
    // sent right after clicking uses this collection, not the previous one.
    this.currentCollectionService.set({
      id: collection.id,
      name: collection.name,
    });
    this.router.navigate(['/collection', collection.id]);
  }

  isActive(collectionId: string): boolean {
    // Compare route segments rather than the raw URL so query strings,
    // fragments and matrix params do not break the highlight.
    const segments =
      this.router.parseUrl(this.router.url).root.children['primary']?.segments ??
      [];
    return (
      segments.length === 2 &&
      segments[0].path === 'collection' &&
      segments[1].path === collectionId
    );
  }
}
