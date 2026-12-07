import * as helper from './helper.js';
import fuzzysort from './fuzzysort.js';

export class Result {
    label = '';
    icon = '';
    command = '';
    alternativeCommand = '';

    constructor(label, icon, command, alternativeCommand) {
        if (new.target === Result) {
            throw new Error("Cannot instantiate abstract class Result.");
        }

        this.label = label;
        this.icon = icon;
        this.command = command;
        this.alternativeCommand = alternativeCommand;
    }

    static async searchAll(query = '') {
        let q = (query || '').trim();
        return [
            ...(await UserShortcutResult.search(q)),
            ...(await MathResult.search(q)),
            ...(await AppResult.search(q)),
        ]
    }

    static async search(query = '') {
        return [];
    }
}

export class UserShortcutResult extends Result {
    constructor(label, icon, command) {
        super(
            label,
            icon,
            command,
            undefined
        );
    }
}

export class AppResult extends Result {
    #iconUpdateCallbacks = [];

    constructor(label, appPath, iconUpdateCallback) {
        super(
            label,
            '',
            `open -a "${appPath}"`,
            `open -R "${appPath}"`,
        );

        if (iconUpdateCallback) this.onIconUpdate(iconUpdateCallback);
        this.#getCachedIcon(appPath);
    }

    #getCachedIcon(appPath) {
        window.electronAPI.getCachedAppIconPath(appPath).then(iconPath => {
            this.icon = iconPath;
            this.#triggerIconUpdateCallbacks();
        });
    }

    onIconUpdate(callback, runImmediatelyIfIconAlreadyLoaded = false) {
        if (typeof callback !== 'function') {
            throw new Error("onIconUpdate callback must be function");
        }
        this.#iconUpdateCallbacks.push(callback);
        if (runImmediatelyIfIconAlreadyLoaded) callback(this.icon);
    }

    #triggerIconUpdateCallbacks() {
        for (let callback of this.#iconUpdateCallbacks) {
            callback(this.icon);
        }
    }

    static async search(query) {
        if (!query) return [];

        let searchCommand = `find /Applications /System/Applications ~/Applications -maxdepth 3 -name "*.app" -prune`;
        const {error, stdout, stderr} = await helper.exec(searchCommand);
        if (error !== null) {
            console.log("error", {error, stdout, stderr});
            return [];
        }
        let apps = stdout.split("\n");
        let result = fuzzysort.go(
            query,
            apps.map(
                path => {
                    return {path, name: path.split("/").at(-1).split(".")[0]};
                }
            ),
            {
                key: 'name',
                limit: 0,
            },
        );
        return result.map(value => new AppResult(value.target, value.obj.path));
    }
}

export class MathResult extends Result {
    constructor(label, value) {
        let cmd = `echo "${value}" | pbcopy`;
        super(
            label,
            '', // TODO:
            cmd,
            undefined,
        );
    }

    static async search(query) {
        if (!query) return [];

        let result = '';
        try {
            result = math.evaluate(query);
        } catch (error) {
            return [];
        }

        if (typeof result === 'function') return [];

        return [new MathResult(`= ${result.toString()}`, result)];
    }
}
