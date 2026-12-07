export async function exec(command, runInBackground = false) {
    if (runInBackground) {
        window.electronAPI.spawnCommand(command);
        return {
            error: undefined,
            stdout: '',
            stderr: '',
        };
    }

    const result = await window.electronAPI.runCommand(command);
    const error = result.success ? null : new Error(result.error || 'Command failed');

    return {
        error,
        stdout: (result.stdout || '').trim(),
        stderr: (result.stderr || '').trim(),
    };
}
