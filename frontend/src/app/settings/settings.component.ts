import { Component, ElementRef, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { ActivatedRoute, Router } from '@angular/router';
import { SettingsService } from '../settings.service';
import { Setting } from '../client/models/Setting';
import { SettingCreate } from '../client/models/SettingCreate';
import { Observable, of } from 'rxjs';
import { map } from 'rxjs/operators';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TestIds } from '../testing/test-ids';
import { AccessComponent } from '../access/access.component';
import { LlmProfilesComponent } from './llm-profiles/llm-profiles.component';

type SettingsTab = 'general' | 'access' | 'agent-api';

interface SettingsTabDefinition {
  id: SettingsTab;
  label: string;
  icon: string;
  testId: string;
}

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatSlideToggleModule,
    MatSelectModule,
    MatIconModule,
    AccessComponent,
    LlmProfilesComponent
  ],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.scss'
})
export class SettingsComponent implements OnInit {
  protected readonly TestIds = TestIds;
  readonly activeTab = signal<SettingsTab>('general');
  readonly tabs: SettingsTabDefinition[] = [
    { id: 'general', label: 'General', icon: 'settings', testId: TestIds.settingsTabGeneral },
    { id: 'access', label: 'Access', icon: 'key', testId: TestIds.settingsTabAccess },
    { id: 'agent-api', label: 'Agent API', icon: 'smart_toy', testId: TestIds.settingsTabAgentApi },
  ];
  settings$: Observable<Setting[]> = of([]);
  agentSettings$: Observable<Setting[]> = of([]);
  private readonly agentSettingNames = new Set<string>([
    'AgentMaxToolRounds',
    'AgentMaxToolCallsPerRound',
  ]);
  private readonly selectOptions: Record<string, string[]> = {
    JsRenderMode: ['auto', 'always', 'off'],
  };
  private readonly hiddenSettings = new Set<string>([
    'UrlImportRecentFilters',
    'AgentMaxToolRounds',
    'AgentMaxToolCallsPerRound',
  ]);

  constructor(private settingsService: SettingsService,
              private snackBar: MatSnackBar,
              private route: ActivatedRoute,
              private router: Router,
              private elementRef: ElementRef<HTMLElement>) {}

  ngOnInit(): void {
    const requestedTab = this.route.snapshot.queryParamMap.get('tab');
    if (this.isSettingsTab(requestedTab)) {
      this.activeTab.set(requestedTab);
    }
    this.resetScroll();
    this.settingsService.loadSettings();
    this.settings$ = this.settingsService.settings$.pipe(
      map(settings => settings.filter(setting => !this.hiddenSettings.has(setting.name)))
    );
    this.agentSettings$ = this.settingsService.settings$.pipe(
      map(settings => settings.filter(setting => this.agentSettingNames.has(setting.name)))
    );
  }

  selectTab(tab: SettingsTab): void {
    if (this.activeTab() === tab) {
      return;
    }
    this.activeTab.set(tab);
    this.resetScroll();
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab: tab === 'general' ? null : tab },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  private isSettingsTab(value: string | null): value is SettingsTab {
    return value === 'general' || value === 'access' || value === 'agent-api';
  }

  private resetScroll(): void {
    this.elementRef.nativeElement
      .closest('.selected-topic')
      ?.scrollTo({ top: 0 });
  }

  updateSetting(setting: Setting, newValue: string) {
    const updatedSetting = { ...setting, value: newValue };
    this.settingsService.updateLocalSetting(updatedSetting);
  }

  async saveSettings() {
    const allSettings = this.settingsService.settings;
    const settingsToUpdate: SettingCreate[] = allSettings.map(({ name, value }) => ({ name, value }));

    try {
      await this.settingsService.updateSettings(settingsToUpdate);

      this.snackBar.open('Settings saved successfully!', 'Close', {
      duration: 3000, // auto close after 3 seconds
      horizontalPosition: 'right', // position in the corner
      verticalPosition: 'bottom',
    });
      // Optionally, provide user feedback that settings have been saved.
      console.log("All settings saved successfully!");
    } catch (error) {
      console.error("Failed to save all settings", error);
      // Optionally, provide user feedback about the error.
      alert("Failed to save settings. Please try again.");
    }
  }

  isNumeric(value: string): boolean {
    return value.trim() !== '' && !isNaN(parseFloat(value)) && isFinite(Number(value));
  }

  isBoolean(value: string): boolean {
    return value.toLowerCase() === 'true' || value.toLowerCase() === 'false';
  }

  isTrue(value: string): boolean {
    return value.toLowerCase() === 'true';
  }

  optionsFor(setting: Setting): string[] | null {
    return this.selectOptions[setting.name] ?? null;
  }

  minFor(setting: Setting): number {
    return [
      'MaxCrawlPages',
      'RequestTimeoutSec',
      'RetrievalFetchK',
      'AgentMaxToolRounds',
      'AgentMaxToolCallsPerRound',
    ].includes(setting.name)
      ? 1
      : 0;
  }

  labelFor(name: string): string {
    const spaced = name
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .replace(/[_-]+/g, ' ')
      .trim();
    return spaced.charAt(0).toUpperCase() + spaced.slice(1);
  }

  testIdFor(setting: Setting): string | null {
    if (setting.name === 'TwoStepImport') {
      return this.TestIds.twoStepImportSwitch;
    }
    if (setting.name === 'RerankEnabled') {
      return this.TestIds.rerankEnabledSwitch;
    }
    if (setting.name === 'RetrievalFetchK') {
      return this.TestIds.retrievalFetchKInput;
    }
    if (setting.name === 'JsRenderMode') {
      return this.TestIds.jsRenderModeSelect;
    }
    if (setting.name === 'AgentMaxToolRounds') {
      return this.TestIds.agentMaxToolRoundsInput;
    }
    if (setting.name === 'AgentMaxToolCallsPerRound') {
      return this.TestIds.agentMaxToolCallsPerRoundInput;
    }
    return null;
  }

}
