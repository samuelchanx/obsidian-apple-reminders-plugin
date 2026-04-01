import { executor } from './apple-integration';
import { AppleReminderSpec, FilterModel, ListModel, ReminderModel } from '../models/shared.models';
import { AppleRemindersPluginSettings, DEFAULT_SETTINGS } from '../ui/settings';
import { APPLE_DATE_FORMAT } from './constants';
import { predicate } from './utilities';
import { moment } from 'obsidian';



export const RemindersDataService = (function () {
    let logger = console.log;
    let settings: AppleRemindersPluginSettings = DEFAULT_SETTINGS;

    const getAllLists = async () => {
        logger("Getting all lists");
        return await executor(`tell application "Reminders" to return properties of lists`);
    };

    const getList = async (list_name: ListModel["name"]): Promise<ListModel> => {
        logger("Looking for " + list_name)
        let ret = <ListModel>await executor(
            `tell application "Reminders"
                        try
                            return properties of list list_name
                        on error
                            set lis to make new list
                            set name of lis to list_name
                            return properties of lis
                        end try
                    end tell`,
            { list_name }
        );

        logger("Done", 3000)
        return ret;
    };
    const getReminders = async (list_name: ListModel["name"], filters: FilterModel[] | undefined): Promise<ReminderModel[]> => {
        logger("Getting reminders in " + list_name)
        let x = await executor(
            `tell list list_name in application "Reminders"
                        set buffer to ((current date) - hours * 1)
                        return properties of reminders whose completion date comes after buffer or completed is false	
                    end tell`,
            { list_name }
        );
        logger("Done", 3000)

        if (!Array.isArray(x)) return [];
        if(filters) {
            x = x.filter((value) => predicate(value, filters, null))
        }
        return <ReminderModel[]>x;
    };
    const getOrCreateReminder = async (list_name: ListModel["name"], reminder_name: ReminderModel["name"]): Promise<ReminderModel> => {
        logger("Looking for " + reminder_name + " in " + list_name + " before attempting to create")
        let ret = <ReminderModel> await executor(`tell list list_name in application "Reminders"
                                    try
                                        return properties of reminder reminder_name
                                    on error
                                        set rem to make new reminder
                                        set name of rem to reminder_name
                                        return properties of rem
                                    end try
                                end tell`,
            { list_name, reminder_name });
        return ret;
    };
    const refreshReminder = (reminderId: ReminderModel["id"]) => { };

    const getTodayReminders = async (): Promise<Array<{reminder: ReminderModel, listName: string}>> => {
        let listNames: string[];

        // Check if user specified lists in settings
        const includedListsSetting = settings.includedLists?.trim();
        if (includedListsSetting) {
            listNames = includedListsSetting.split(',').map(s => s.trim()).filter(Boolean);
            logger("Using specified lists: " + listNames.join(", "));
        } else {
            // Fallback to all lists
            const lists = await getAllLists();
            const listArray = Array.isArray(lists) ? lists : [lists];
            if (listArray.length === 0) return [];
            listNames = listArray.map(l => l.name);
            logger("Using all lists: " + listNames.join(", "));
        }

        const results: Array<{reminder: ReminderModel, listName: string}> = [];
        const todayStart = moment().startOf('day');
        const tomorrowStart = moment().startOf('day').add(1, 'day');

        for (const listName of listNames) {
            const listStart = Date.now();
            logger("Getting today's reminders in " + listName);

            // Fetch all reminders and filter in JS to avoid AppleScript missing value errors
            const reminders = await executor(
                `tell list list_name in application "Reminders"
                    return properties of reminders
                end tell`,
                { list_name: listName }
            );

            const remArray = Array.isArray(reminders) ? reminders : [reminders].filter(Boolean);
            let matchCount = 0;

            for (const rem of remArray) {
                if (!rem || !rem.name || rem.name === 'missing value') continue;
                const dueDateStr = rem['due date'];
                if (!dueDateStr || dueDateStr === 'missing value') continue;

                try {
                    const dueDate = moment(dueDateStr, APPLE_DATE_FORMAT);
                    if (dueDate.isSameOrAfter(todayStart) && dueDate.isBefore(tomorrowStart)) {
                        results.push({ reminder: rem, listName: listName });
                        matchCount++;
                    }
                } catch (e) {
                    continue;
                }
            }
            console.log(`[Apple Reminders] ${listName}: ${remArray.length} total, ${matchCount} due today (${Date.now() - listStart}ms)`);
        }
        console.log(`[Apple Reminders] Total: ${results.length} reminders due today`);

        return results;
    };

    const toggleReminderDoneStatus = async (list_name: ListModel["name"], reminder_name: ReminderModel["name"]): Promise<ReminderModel> => {

        logger("Toggling Reminder: " + reminder_name + " in list " + list_name)
        let ret = <ReminderModel>await executor(`tell list list_name in application "Reminders"
                                    set rem to reminder reminder_name
                                    set completed in rem to not completed in rem
                                    return properties of rem
                                end tell`,
            { list_name, reminder_name });
        logger("Done", 3000);
        return ret;
    };

    return {
        getAllLists,
        getList,
        getReminders,
        getOrCreateReminder,
        refreshReminder,
        getTodayReminders,
        toggleReminderDoneStatus,

        setLogger: (func: (arg: any, clearAfter: number | undefined) => void) => {
            logger = (x, clearAfter) => {
                func(x, clearAfter);
                // console.log({ x, clearAfter })
            };
        },

        setSettings: (_settings: AppleRemindersPluginSettings) => {
            settings = _settings;
        },

        fetchData: (spec: AppleReminderSpec, fileName: string | null = null) => {
            let customReminders = spec.reminders? spec.reminders: [];
            // console.log({customReminders});
            
            return Promise.all([
                getList(spec.list),
                getReminders(spec["list"], spec["filters"]),
                Promise.all(customReminders.map(rem => getOrCreateReminder(spec.list, rem)))
            ])
        },

        getSettings: () => settings
    }
})();