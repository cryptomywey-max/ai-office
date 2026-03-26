const { bot } = require('./bot/telegramBot');
const { connectDb } = require('./db/client');

async function startApp() {
  console.log('AI Office is starting...');

  await connectDb();

  await bot.launch();

  console.log('Telegram bot started');
}

startApp().catch((error) => {
  console.error('Failed to start AI Office:', error);
  process.exit(1);
});
