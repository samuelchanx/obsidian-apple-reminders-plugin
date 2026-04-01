import { PluginSettingTab, App, Setting } from "obsidian";
import AppleRemindersPlugin from "../main";

export interface AppleRemindersPluginSettings {
	autoRefreshTime: number;
	includedLists: string;
}

export const DEFAULT_SETTINGS: AppleRemindersPluginSettings = {
	autoRefreshTime: 60,
	includedLists: ""
}

export class SampleSettingTab extends PluginSettingTab {
	plugin: AppleRemindersPlugin;

	constructor(app: App, plugin: AppleRemindersPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;

		containerEl.empty();

		containerEl.createEl('h2', { text: 'Apple Reminders Plugin' });

		new Setting(containerEl)
			.setName('Auto Refresh Time (seconds)')
			.setDesc('Please input time in seconds. This controls the interval between which the plugin automatically refreshes with Apple Reminders. (Restart Obsidian for changes to take affect)')
			.setTooltip("300 seconds = 5 minutes")
			.addSlider(text => text
				.setLimits(60, 600, 10)
				.setValue(this.plugin.settings.autoRefreshTime)
				.onChange(async (value) => {
					this.plugin.settings.autoRefreshTime = value;
					await this.plugin.saveSettings();
				}));

		new Setting(containerEl)
			.setName('Included Lists (for "Pull Today\'s Reminders")')
			.setDesc('Comma-separated list names. If empty, all lists are included. Example: Finance, Personal, Errands')
			.addText(text => text
				.setPlaceholder('Finance, Personal, Errands')
				.setValue(this.plugin.settings.includedLists)
				.onChange(async (value) => {
					this.plugin.settings.includedLists = value;
					await this.plugin.saveSettings();
				}));
	}
}