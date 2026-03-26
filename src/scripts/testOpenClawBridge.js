const { runOpenClawPrompt } = require('../integrations/openclawRunner');

async function main() {
  const result = await runOpenClawPrompt(
    'Create file /Users/mac/.openclaw/workspace/node-bridge-test.txt with text NODE_BRIDGE_OK'
  );

  console.log('STDOUT:');
  console.log(result.stdout || '(empty)');
  console.log('\nSTDERR:');
  console.log(result.stderr || '(empty)');
}

main().catch((error) => {
  console.error('Bridge test failed:', error);
  process.exit(1);
});
