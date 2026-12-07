const { app, BrowserWindow, ipcMain, nativeImage, globalShortcut, screen } = require("electron");
const path = require('node:path');
const util = require('node:util');
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const { exec: _exec, spawn } = require('node:child_process');
const exec = util.promisify(_exec);

if (!app.isPackaged) {
    require('electron-reload')(__dirname, {
        electron: require(`${__dirname}/node_modules/electron`)
    });
}

const cacheDir = path.join(app.getPath('userData'), 'icon-cache');

ipcMain.handle('run-command', async (event, command) => {
    try {
        const { stdout, stderr } = await exec(command);
        return { success: true, stdout, stderr };
    } catch (error) {
        return {
            success: false,
            stdout: error.stdout || '',
            stderr: error.stderr || '',
            error: error.message,
        };
    }
});

ipcMain.handle('spawn-command', (event, command) => {
    const subprocess = spawn(command, [], {
        detached: true,
        stdio: 'ignore',
        shell: true,
    });

    subprocess.unref();
})

ipcMain.handle('get-user-data-path', () => {
  return app.getPath('userData');
});

ipcMain.handle('getCachedAppIconPath', async (event, appPath) => {
  return await getCachedAppIconPath(appPath);
});

function getCachePath(fp) {
    const key = crypto.createHash('sha256').update(path.resolve(fp)).digest('hex');
    return path.join(cacheDir, `${key}.png`);
}

async function getCachedAppIconPath(appPath) {
    const cachePath = getCachePath(appPath);

    try {
        await fs.access(cachePath);
        return cachePath;
    } catch (error) {
        if (error.code !== 'ENOENT') {
            throw error;
        }
    }

    const icon = await nativeImage.createThumbnailFromPath(appPath, {width: 24, height: 24});

    const png = icon.toPNG();

    await fs.mkdir(cacheDir, {recursive: true});
    await fs.writeFile(cachePath, png);

    return cachePath;
}

function escapeWindow() {
    mainWindow?.hide();
}

ipcMain.handle('escapeWindow', (event) => {
    escapeWindow();
});

ipcMain.handle('resizeWindow', (event, width, height) => {
    const [w, h] = mainWindow?.getSize();
    mainWindow?.setSize(width ?? w, height ?? h);
});

ipcMain.handle('quitApp', () => {
    app.quit();
});

let mainWindow;

app.whenReady().then(() => {
    app.dock?.hide();

    mainWindow = new BrowserWindow({
        width: 400,
        height: 400,
        frame: false,
        roundedCorners: false,
        titleBarStyle: "hidden",
        resizable: false,
        transparent: false,
        hasShadow: false,
        alwaysOnTop: true,
        fullscreenable: false,
        maximizable: false,
        type: process.platform === 'darwin' ? 'panel' : 'toolbar',
        hiddenInMissionControl: true,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
        },
    });

    mainWindow.loadFile("index.html");

    const shortcut = "CommandOrControl+Space";
    const registered = globalShortcut.register(shortcut, () => {
        if (!mainWindow) return;

        if (mainWindow.isVisible()) {
            if (mainWindow.isFocused()) {
                escapeWindow();
            } else {
                mainWindow.focus();
            }
        } else {
            mainWindow.show();
            mainWindow.focus();
        }
    });
    if (!registered) {
        console.error('global shortcut registration failed');
    }

    mainWindow.on('move', () => {
        const winBounds = mainWindow.getBounds();
        const display = screen.getDisplayMatching(winBounds);
        const { x: areaX, y: areaY, width: areaW, height: areaH } = display.workArea;

        const clampedX = Math.max(areaX, Math.min(winBounds.x, areaX + areaW - winBounds.width));
        const clampedY = Math.max(areaY, Math.min(winBounds.y, areaY + areaH - winBounds.height));

        if (clampedX !== winBounds.x || clampedY !== winBounds.y) {
            mainWindow.setPosition(clampedX, clampedY);
        }
    });
});

app.on('will-quit', () => {
    globalShortcut.unregisterAll();
})
