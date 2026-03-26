const { execFile } = require('node:child_process');
const { promisify } = require('node:util');

const execFileAsync = promisify(execFile);

async function runOpenClawPrompt(message) {
  const { stdout, stderr } = await execFileAsync(
    'openclaw',
    [
      '--no-color',
      'agent',
      '--agent',
      'main',
      '--message',
      message,
      '--timeout',
      '120'
    ],
    {
      maxBuffer: 1024 * 1024 * 10
    }
  );

  return {
    stdout: (stdout || '').trim(),
    stderr: (stderr || '').trim()
  };
}

module.exports = {
  runOpenClawPrompt
};
