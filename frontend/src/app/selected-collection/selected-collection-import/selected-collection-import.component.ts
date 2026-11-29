import { ChangeDetectionStrategy, Component, OnInit, Input, OnChanges, SimpleChanges, OnDestroy, computed, signal, WritableSignal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule, MatSelectChange } from '@angular/material/select'; // Import MatSelectChange
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { ImportService } from '../../client/services/ImportService';
import { Import } from '../../client/models/Import';

import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { ExtendedCollection } from '../selected-collection.component';
import { TaskCachingService } from '../../task-caching.service';
import { ImportStateService } from '../../import-state.service';
import { MatDialog } from '@angular/material/dialog';
import { FileImportDialog } from '../file-import-dialog/file-import-dialog';
import { Body_import_file_import__collection_id__post } from '../../client/models/Body_import_file_import__collection_id__post';
import { UrlImportDialog } from '../url-import-dialog/url-import-dialog';
import { Body_import_url_import_url__colletion_id__post } from '../../client/models/Body_import_url_import_url__colletion_id__post';
import { CollectionDetailsComponent } from '../collection-details/collection-details.component';
import { CollectionDetails, CollectionsService, FileImportSettings, FilesService, Task } from '../../client';
import { TaskCenterService } from '../../task-center/task-center.service';
import { SettingsService } from '../../settings.service';
import { PreviewPanelComponent } from '../preview-panel/preview-panel.component';
import { InspectDialogComponent } from '../inspect-dialog/inspect-dialog.component';
import { SummaryDialogComponent } from '../summary-dialog/summary-dialog.component';
import { CollectionRefreshService } from '../../collection-refresh.service';
import { DeleteConfirmationDialogComponent } from '../../delete-confirmation-dialog/delete-confirmation-dialog.component';
import { TestIds } from '../../testing/test-ids';

@Component({
  selector: 'app-selected-collection-import',
  standalone: true,
  imports: [
    CommonModule,
    MatFormFieldModule,
    MatSelectModule,
    MatInputModule,
    MatButtonModule,
    ReactiveFormsModule,
    MatProgressBarModule,
    MatTooltipModule,
    CollectionDetailsComponent,
    MatIconModule,
    PreviewPanelComponent,
    InspectDialogComponent,
    SummaryDialogComponent
  ],
  templateUrl: './selected-collection-import.component.html',
  styleUrl: './selected-collection-import.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})

@UntilDestroy()
export class SelectedCollectionImportComponent implements OnInit, OnChanges{
  protected readonly TestIds = TestIds;
  private static readonly RECENT_FILTERS_SETTING = 'UrlImportRecentFilters';
  private static readonly MAX_RECENT_FILTERS = 5;


  @Input() collection: ExtendedCollection | undefined;
  @Input() collectionDetails: WritableSignal<CollectionDetails | null> = signal(null);
  @Input() filesImported: boolean = false;

  importForm!: FormGroup;
  importTypes: Import[] = [];
  collectionId = signal<string | undefined>(undefined);
  task = computed<Task | undefined>(() => {
    const collectionId = this.collectionId();
    return collectionId ? this.importStateService.getState(collectionId)?.task : undefined;
  });
  showProgressBar = computed(() => this.task() !== undefined);
  infoString = computed(() => {
    const collectionId = this.collectionId();
    return collectionId ? this.importStateService.getState(collectionId)?.info ?? '' : '';
  });
  twoStepImport = signal<boolean>(false);
  showPreview = signal(false);
  showInspect = signal(false);
  showSummary = signal(false);
  previewData = signal<{
    collectionName: string | undefined;
    collectionId: string;
    model: string;
    settings: FileImportSettings;
  } | null>(null);
  
  constructor(
    private fb: FormBuilder,
    private importStateService: ImportStateService,
    private taskCachingService: TaskCachingService,
    private dialog: MatDialog,
    private readonly taskCenterService: TaskCenterService,
    private readonly settingsService: SettingsService,
    private readonly collectionRefreshService: CollectionRefreshService,
  ) {}

  async ngOnInit(): Promise<void> {

    this.importForm = this.fb.group({
      importType: ['', Validators.required]
    });

    await this.getImportTypes();

    this.collectionId.set(this.collection?.id);
    void this.taskCachingService.refresh();

    this.taskCachingService
      .tasks$
      .pipe(untilDestroyed(this))
      .subscribe(() => this.collectionRefreshService.triggerRefresh());

     if (this.collection?.saved && this.collection?.import_type)
     {
        const collectionImport: Import = {
          name : this.collection?.import_type,
          model: this.collection?.model!, 
          settings:  JSON.parse(this.collection!.settings!)
        }
        this.importForm.get('importType')?.setValue(collectionImport);
     }

     this.settingsService.settings$
     .pipe(untilDestroyed(this))
     .subscribe(settings => {
      const twoStepImort = settings.find(i=>i.name == "TwoStepImport");
      this.twoStepImport.set(twoStepImort?.value === "true");
    });

     const twoStepImort = this.settingsService.settings.find(i=>i.name == "TwoStepImport");
     this.twoStepImport.set(twoStepImort?.value === "true");
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['filesImported'] && !this.filesImported) {
      this.showPreview.set(false);
    }

    if (changes['collection']) {
      const previousCollectionId = changes['collection'].previousValue?.id;
      const currentCollectionId = this.collection?.id;
      this.collectionId.set(currentCollectionId);

      // The parent replaces the collection object whenever it refreshes, so
      // only close the inline preview when the user actually switched
      // collections (not on every background refresh).
      if (previousCollectionId !== currentCollectionId) {
        this.showPreview.set(false);
        this.showInspect.set(false);
        this.showSummary.set(false);
        this.previewData.set(null);
      }

      if (this.collection) {
        void this.taskCachingService.refresh();
      }
    }

    if (changes['collection'] && this.collection && this.importForm) {
      if (this.collectionIsSaved()) {
        this.importForm?.get('importType')?.disable({ emitEvent: false });
      } else {
        this.importForm.get('importType')?.enable({ emitEvent: false });
      }
     
      if (this.collectionIsSaved()) {
        const importType = this.importTypes.find(i => i.name === this.collection!.import_type);
        const initialState = {
          importType: importType,
          settings: this.collection!.settings
        };

        this.importForm.patchValue(initialState, { emitEvent: false });
      } else {

        this.importForm.reset({
          importType: '',
          settings: {}
        }, { emitEvent: false });

      }

      this.importForm.markAsPristine();
      this.importForm.markAsUntouched();
      this.importForm.updateValueAndValidity({ emitEvent: false });
  
    }
  }


  async getImportTypes(): Promise<void> {
    try {
      const data = await ImportService.getImportsImportGet();
      this.importTypes = data;
    } 
    catch (e)
    {
        console.error('Error fetching import types:', e);
    }
    
  }

  onImportTypeChange(event: MatSelectChange): void {
    const selectedImportType: Import = event.value;
    this.importForm.get('importType')?.setValue(selectedImportType);
  }

  openSelectedImportDialog(): void {
    const selectedImportType: Import | null = this.importForm.get('importType')?.value ?? null;
    if (!selectedImportType) {
      return;
    }

    const commonData = this.getDialogData(selectedImportType);

    if (selectedImportType.name === 'FILE') {
      this.dialog.open(FileImportDialog, { width: '760px', maxWidth: '94vw', data: { ...commonData, twoStepImport: this.twoStepImport() } })
        .afterClosed()
        .subscribe(result => { if (result) this.handleFileImport(result, selectedImportType); });
      return;
    }

    if (selectedImportType.name === 'URL') {
      this.dialog.open(UrlImportDialog, { width: '800px', maxWidth: '94vw', data: {...commonData, twoStepImport: this.twoStepImport() } })
        .afterClosed()
        .subscribe(result => { if (result) this.handleUrlImport(result, selectedImportType); });
      return;
    }

    console.log('Other import types are not yet implemented.');
  }

  private getDialogData(selectedImportType: Import) {
    return {
      collectionName: this.collection?.name,
      collectionId: this.collection?.id,
      model: this.collectionIsSaved() ? this.collection!.model! : selectedImportType.model,
      settings: this.collectionIsSaved() ? JSON.parse(this.collection!.settings!) : selectedImportType.settings,
      saved: this.collection?.saved,
      recentFilters: this.getRecentFilters()
    };
  }

  private getRecentFilters(): string[] {
    const setting = this.settingsService.settings
      .find(s => s.name === SelectedCollectionImportComponent.RECENT_FILTERS_SETTING);
    if (!setting?.value) {
      return [];
    }
    try {
      const parsed = JSON.parse(setting.value);
      return Array.isArray(parsed)
        ? parsed.filter((value): value is string => typeof value === 'string' && value.trim().length > 0)
        : [];
    } catch {
      return [];
    }
  }

  private async rememberUrlFilter(result: any): Promise<void> {
    if (!result.filterEnabled) {
      return;
    }
    const filter = (result.urlFilterRegex ?? '').trim();
    if (!filter) {
      return;
    }

    const recentFilters = [
      filter,
      ...this.getRecentFilters().filter(existing => existing !== filter)
    ].slice(0, SelectedCollectionImportComponent.MAX_RECENT_FILTERS);

    try {
      await this.settingsService.updateSettings([{
        name: SelectedCollectionImportComponent.RECENT_FILTERS_SETTING,
        value: JSON.stringify(recentFilters)
      }]);
    } catch (error) {
      console.error('Error saving recent URL filters:', error);
    }
  }

  private buildFileFormData(selectedImportType: Import, result: any): Body_import_file_import__collection_id__post {
    const savedSettings = this.collection?.settings ? JSON.parse(this.collection.settings) : null;
    const chunkType = savedSettings?.chunk_type
      ?? selectedImportType.settings?.chunk_type
      ?? 'RECURSIVE_CHARACTER';

    return {
      file: result.selectedFile,
      import_params: JSON.stringify({
        name: selectedImportType.name,
        model: result.model,
        settings: {
          chunk_size: result.chunkSize,
          chunk_overlap: result.chunkOverlap,
          no_chunks: false,
          chunk_type: chunkType
        }
      })
    };
  }

  private async handleFileImport(result: any, selectedImportType: Import) {
    const formData = this.buildFileFormData(selectedImportType, result);
    this.importStateService.clearInfo(result.collectionId);
    try {
      if (this.twoStepImport()) {
        const previousCount = await this.countPreparedFiles(result.collectionId);
        await ImportService.importFileStep1ImportStep1CollectionIdPost(result.collectionId, formData);
        void this.waitForPreparedFiles(result.collectionId, previousCount);
      } else {
        await ImportService.importFileImportCollectionIdPost(result.collectionId, formData);
      }
      console.log('File imported successfully');
    } catch (error) {
      console.error('Error importing file:', error);
    }
  }

  private async countPreparedFiles(collectionId: string): Promise<number> {
    try {
      const files = await FilesService.readFilesFilesCollectionIdGet(collectionId);
      return Array.isArray(files) ? files.length : 0;
    } catch {
      return 0;
    }
  }

  /**
   * Step 1 runs in a background task and prepared files appear asynchronously.
   * Poll briefly for the new file so the "2. Review and vectorize" button shows
   * even if the task SSE event was missed (for example right after login).
   */
  private async waitForPreparedFiles(collectionId: string, previousCount: number): Promise<void> {
    for (let attempt = 0; attempt < 120; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 500));
      if (await this.countPreparedFiles(collectionId) > previousCount) {
        this.collectionRefreshService.triggerRefresh();
        return;
      }
    }
  }

  private buildUrlFormData(selectedImportType: Import, result: any): Body_import_url_import_url__colletion_id__post {
    return {
      import_params: JSON.stringify({
        name: selectedImportType.name,
        model: result.model,
        settings: {
          chunk_size: result.chunkSize,
          chunk_overlap: result.chunkOverlap,
          no_chunks: result.no_chunks ?? result.noChunks,
          filter: result.filterEnabled ? (result.urlFilterRegex?.trim() || null) : null
        }
      })
    };
  }

  private async handleUrlImport(result: any, selectedImportType: Import) {
    const formData = this.buildUrlFormData(selectedImportType, result);
    console.log('form data', formData);
    this.importStateService.clearInfo(result.collectionId);
    try {
      if (this.twoStepImport()){
        const previousCount = await this.countPreparedFiles(result.collectionId);
        await ImportService.importUrlStep1ImportUrlStep1CollectionIdPost(result.collectionId, result.url, formData);
        void this.waitForPreparedFiles(result.collectionId, previousCount);
      }
      else{
        await ImportService.importUrlImportUrlColletionIdPost(result.collectionId, result.url, formData);
      }
      await this.rememberUrlFilter(result);
      console.log('Url imported successfully');
    } catch (error) {
      console.error('Error importing Url:', error);
    }
  }

  async openPreviewPanel(): Promise<void> {
    const selectedImportType: Import | null = this.importForm.get('importType')?.value ?? null;
    const collection = this.collection;
    if (!selectedImportType || !collection) {
      return;
    }

    let collectionName = collection.name;
    let model = selectedImportType.model;
    let settings = selectedImportType.settings;

    // Step 1 persists the import settings on the collection. Read the latest
    // copy so the preview always uses the chunk settings used for step 1 even
    // if the parent collection input has not been refreshed yet.
    try {
      const freshCollection = await CollectionsService.readCollectionCollectionsCollectionIdGet(collection.id);
      collectionName = freshCollection.name;
      if (freshCollection.import_type !== 'NONE') {
        model = freshCollection.model ?? model;
        settings = freshCollection.settings ? JSON.parse(freshCollection.settings) : settings;
      }
    } catch (error) {
      console.error('Failed to load latest collection settings for preview:', error);
    }

    this.showInspect.set(false);
    this.showSummary.set(false);
    this.previewData.set({
      collectionName,
      collectionId: collection.id,
      model,
      settings,
    });
    this.showPreview.set(true);
  }

  closePreviewPanel(): void {
    this.showPreview.set(false);
  }

  openInspectPanel(): void {
    this.showPreview.set(false);
    this.showSummary.set(false);
    this.showInspect.set(true);
  }

  closeInspectPanel(): void {
    this.showInspect.set(false);
  }

  openSummaryPanel(): void {
    this.showPreview.set(false);
    this.showInspect.set(false);
    this.showSummary.set(true);
  }

  closeSummaryPanel(): void {
    this.showSummary.set(false);
  }

  async onPreviewImport(result: any): Promise<void> {
    const selectedImportType: Import | null = this.importForm.get('importType')?.value ?? null;
    if (!selectedImportType) {
      return;
    }

    await this.handle2ndStepFileImport(result, selectedImportType);
    this.closePreviewPanel();
    this.collectionRefreshService.triggerRefresh();
  }
  async handle2ndStepFileImport(result: any, selectedImportType: Import) {
   
    const selectedFiles: string[] = result.selectedFiles || [];
    this.importStateService.clearInfo(result.collectionId);
    const formData = this.buildUrlFormData(selectedImportType, result);
    let importParams = JSON.parse(formData.import_params);
    importParams.settings.chunk_type = result.chunkType;
   // importParams.settings.filter = false;
   // importParams.settings.urlFilterRegex = "";

    try {
      await ImportService.importFileStep2ImportStep2CollectionIdPost(
        result.collectionId,
        {
          import_files_ids: JSON.stringify(selectedFiles),
          import_params: JSON.stringify(importParams)
        }
      );
      console.log('File imported successfully');
    } catch (error) {
      console.error('Error importing Url:', error);
    }
  }

  compareImportTypes(o1: Import, o2: Import): boolean {
    return o1 && o2 ? o1.name === o2.name : o1 === o2;
  }

  trackByImportType(index: number, item: Import): string {
    return item.name;
  }

  private collectionIsSaved(): boolean {
    return (this.collection?.saved) ?? false;
  }

  async cancelTask(taskId: string): Promise<void> {
    await this.taskCenterService.cancelTask(taskId);
    await this.taskCachingService.refresh();
  }

  async onDeleteFiles() {
    if (!this.collection) return;

    const dialogRef = this.dialog.open(DeleteConfirmationDialogComponent, {
      width: '440px', maxWidth: '92vw', data: {
        title: 'Delete Files',
        message: `Are you sure you want to delete all files from collection "${this.collection.name}"?`
      },
    });

    dialogRef.afterClosed().subscribe(async result => {
      if (result) {
        try {
          await FilesService.deleteFilesFilesCollectionIdDelete(this.collection!.id);
          this.collectionRefreshService.triggerRefresh();
        } catch (error) {
          console.error('Error deleting files:', error);
        }
      }
    });
  }
}

