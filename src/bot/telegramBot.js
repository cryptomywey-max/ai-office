const { Telegraf } = require('telegraf');
const { BOT_TOKEN } = require('../config/env');
const {
  handleNewTask,
  handleNaturalTask,
  handleStatus,
  handleAssign,
  handleTaskStatusChange,
  handleSaveReport,
  handleSaveQaReport,
  handleReportStatus,
  handleSendToQa,
  handleCloseTask,
  handleReturnTask,
  handleNextAction,
  handleTaskInfo,
  handleTaskHistory
} = require('../orchestrator/leadService');
const {
  runAssignedAgent,
  handleJobsList,
  handleJobInfo,
  handleJobStart,
  handleJobResult,
  handleJobFail,
  handleJobRun
} = require('../agents/agentService');

if (!BOT_TOKEN) {
  throw new Error('BOT_TOKEN is not set in .env');
}

const bot = new Telegraf(BOT_TOKEN);

function parseSingleId(commandText) {
  const match = (commandText || '').match(/^\/\w+\s+(\d+)$/);

  if (!match) {
    return null;
  }

  return {
    id: parseInt(match[1], 10)
  };
}

function parseIdAndText(commandText) {
  const match = (commandText || '').match(/^\/\w+\s+(\d+)\s+([\s\S]+)$/);

  if (!match) {
    return null;
  }

  return {
    id: parseInt(match[1], 10),
    text: match[2].trim()
  };
}

bot.start((ctx) => {
  ctx.reply(
    '🚀 AI Office запущен.\n' +
    'Я твой Lead ассистент.\n\n' +
    'Ты можешь:\n' +
    '- писать задачи обычным текстом\n' +
    '- или использовать команды\n\n' +
    'Команды:\n' +
    '/task <текст>\n' +
    '/status\n' +
    '/assign <id> <role>\n' +
    '/starttask <id>\n' +
    '/reviewtask <id>\n' +
    '/donetask <id>\n' +
    '/runagent <id>\n' +
    '/jobs\n' +
    '/jobinfo <id>\n' +
    '/jobstart <id>\n' +
    '/jobresult <id> <текст>\n' +
    '/jobfail <id> <текст>\n' +
    '/jobrun <id>\n' +
    '/report <id> <текст>\n' +
    '/qareport <id> <текст>\n' +
    '/reportstatus <id>\n' +
    '/sendtoqa <id>\n' +
    '/closetask <id>\n' +
    '/returntask <id> <role> <комментарий>\n' +
    '/next <id>\n' +
    '/taskinfo <id>\n' +
    '/history <id>\n\n' +
    'Роли: botdev, webdev, qa, ops'
  );
});

bot.command('task', async (ctx) => {
  try {
    const text = ctx.message.text.replace('/task', '').trim();
    const result = await handleNewTask(text);
    await ctx.reply(result.message);
  } catch (error) {
    console.error(error);
    await ctx.reply('❌ Ошибка при создании задачи.');
  }
});

bot.command('status', async (ctx) => {
  try {
    const message = await handleStatus();
    await ctx.reply(message);
  } catch (error) {
    console.error(error);
    await ctx.reply('❌ Ошибка при получении списка задач.');
  }
});

bot.command('assign', async (ctx) => {
  try {
    const parts = ctx.message.text.split(' ');
    const id = parseInt(parts[1], 10);
    const role = parts[2];

    const result = await handleAssign(id, role);
    await ctx.reply(result.message);
  } catch (error) {
    console.error(error);
    await ctx.reply('❌ Ошибка при назначении задачи.');
  }
});

bot.command('starttask', async (ctx) => {
  try {
    const parts = ctx.message.text.split(' ');
    const id = parseInt(parts[1], 10);

    const result = await handleTaskStatusChange(id, 'in_progress');
    await ctx.reply(result.message);
  } catch (error) {
    console.error(error);
    await ctx.reply('❌ Ошибка при запуске задачи.');
  }
});

bot.command('reviewtask', async (ctx) => {
  try {
    const parts = ctx.message.text.split(' ');
    const id = parseInt(parts[1], 10);

    const result = await handleTaskStatusChange(id, 'review');
    await ctx.reply(result.message);
  } catch (error) {
    console.error(error);
    await ctx.reply('❌ Ошибка при переводе задачи в review.');
  }
});

bot.command('donetask', async (ctx) => {
  try {
    const parts = ctx.message.text.split(' ');
    const id = parseInt(parts[1], 10);

    const result = await handleTaskStatusChange(id, 'done');
    await ctx.reply(result.message);
  } catch (error) {
    console.error(error);
    await ctx.reply('❌ Ошибка при завершении задачи.');
  }
});

bot.command('runagent', async (ctx) => {
  try {
    const parts = ctx.message.text.split(' ');
    const id = parseInt(parts[1], 10);

    const result = await runAssignedAgent(id);
    await ctx.reply(result.message);
  } catch (error) {
    console.error(error);
    await ctx.reply('❌ Ошибка при запуске агента.');
  }
});

bot.command('jobs', async (ctx) => {
  try {
    const message = await handleJobsList();
    await ctx.reply(message);
  } catch (error) {
    console.error(error);
    await ctx.reply('❌ Ошибка при получении списка agent jobs.');
  }
});

bot.command('jobinfo', async (ctx) => {
  try {
    const parsed = parseSingleId(ctx.message.text);

    if (!parsed) {
      await ctx.reply('❌ Формат: /jobinfo <jobId>');
      return;
    }

    const message = await handleJobInfo(parsed.id);
    await ctx.reply(message);
  } catch (error) {
    console.error(error);
    await ctx.reply('❌ Ошибка при получении agent job.');
  }
});

bot.command('jobstart', async (ctx) => {
  try {
    const parsed = parseSingleId(ctx.message.text);

    if (!parsed) {
      await ctx.reply('❌ Формат: /jobstart <jobId>');
      return;
    }

    const result = await handleJobStart(parsed.id);
    await ctx.reply(result.message);
  } catch (error) {
    console.error(error);
    await ctx.reply('❌ Ошибка при запуске agent job.');
  }
});

bot.command('jobresult', async (ctx) => {
  try {
    const parsed = parseIdAndText(ctx.message.text);

    if (!parsed) {
      await ctx.reply('❌ Формат: /jobresult <jobId> <текст результата>');
      return;
    }

    const result = await handleJobResult(parsed.id, parsed.text);
    await ctx.reply(result.message);
  } catch (error) {
    console.error(error);
    await ctx.reply('❌ Ошибка при сохранении результата agent job.');
  }
});

bot.command('jobfail', async (ctx) => {
  try {
    const parsed = parseIdAndText(ctx.message.text);

    if (!parsed) {
      await ctx.reply('❌ Формат: /jobfail <jobId> <текст ошибки>');
      return;
    }

    const result = await handleJobFail(parsed.id, parsed.text);
    await ctx.reply(result.message);
  } catch (error) {
    console.error(error);
    await ctx.reply('❌ Ошибка при сохранении ошибки agent job.');
  }
});

bot.command('jobrun', async (ctx) => {
  try {
    const parsed = parseSingleId(ctx.message.text);

    if (!parsed) {
      await ctx.reply('❌ Формат: /jobrun <jobId>');
      return;
    }

    await ctx.reply(`⏳ Запускаю OpenClaw для job #${parsed.id}...`);

    const result = await handleJobRun(parsed.id);
    await ctx.reply(result.message);
  } catch (error) {
    console.error(error);
    await ctx.reply('❌ Ошибка при запуске job через OpenClaw.');
  }
});

bot.command('report', async (ctx) => {
  try {
    const parsed = parseIdAndText(ctx.message.text);

    if (!parsed) {
      await ctx.reply('❌ Формат: /report <taskId> <текст отчёта>');
      return;
    }

    const result = await handleSaveReport(parsed.id, parsed.text);
    await ctx.reply(result.message);
  } catch (error) {
    console.error(error);
    await ctx.reply('❌ Ошибка при сохранении отчёта разработчика.');
  }
});

bot.command('qareport', async (ctx) => {
  try {
    const parsed = parseIdAndText(ctx.message.text);

    if (!parsed) {
      await ctx.reply('❌ Формат: /qareport <taskId> <текст QA-отчёта>');
      return;
    }

    const result = await handleSaveQaReport(parsed.id, parsed.text);
    await ctx.reply(result.message);
  } catch (error) {
    console.error(error);
    await ctx.reply('❌ Ошибка при сохранении QA-отчёта.');
  }
});

bot.command('reportstatus', async (ctx) => {
  try {
    const parts = ctx.message.text.split(' ');
    const id = parseInt(parts[1], 10);

    const message = await handleReportStatus(id);
    await ctx.reply(message);
  } catch (error) {
    console.error(error);
    await ctx.reply('❌ Ошибка при получении отчёта.');
  }
});

bot.command('sendtoqa', async (ctx) => {
  try {
    const parts = ctx.message.text.split(' ');
    const id = parseInt(parts[1], 10);

    const result = await handleSendToQa(id);
    await ctx.reply(result.message);
  } catch (error) {
    console.error(error);
    await ctx.reply('❌ Ошибка при передаче задачи на QA.');
  }
});

bot.command('closetask', async (ctx) => {
  try {
    const parts = ctx.message.text.split(' ');
    const id = parseInt(parts[1], 10);

    const result = await handleCloseTask(id);
    await ctx.reply(result.message);
  } catch (error) {
    console.error(error);
    await ctx.reply('❌ Ошибка при закрытии задачи.');
  }
});

bot.command('returntask', async (ctx) => {
  try {
    const text = ctx.message.text;
    const parts = text.split(' ');

    const id = parseInt(parts[1], 10);
    const role = parts[2];
    const feedback = parts.slice(3).join(' ');

    const result = await handleReturnTask(id, role, feedback);
    await ctx.reply(result.message);
  } catch (error) {
    console.error(error);
    await ctx.reply('❌ Ошибка при возврате задачи в доработку.');
  }
});

bot.command('next', async (ctx) => {
  try {
    const parts = ctx.message.text.split(' ');
    const id = parseInt(parts[1], 10);

    const message = await handleNextAction(id);
    await ctx.reply(message);
  } catch (error) {
    console.error(error);
    await ctx.reply('❌ Ошибка при определении следующего шага.');
  }
});

bot.command('taskinfo', async (ctx) => {
  try {
    const parts = ctx.message.text.split(' ');
    const id = parseInt(parts[1], 10);

    const message = await handleTaskInfo(id);
    await ctx.reply(message);
  } catch (error) {
    console.error(error);
    await ctx.reply('❌ Ошибка при получении карточки задачи.');
  }
});

bot.command('history', async (ctx) => {
  try {
    const parts = ctx.message.text.split(' ');
    const id = parseInt(parts[1], 10);

    const message = await handleTaskHistory(id);
    await ctx.reply(message);
  } catch (error) {
    console.error(error);
    await ctx.reply('❌ Ошибка при получении истории задачи.');
  }
});

bot.on('text', async (ctx) => {
  try {
    const text = ctx.message.text || '';

    if (text.startsWith('/')) {
      return;
    }

    const result = await handleNaturalTask(text);
    await ctx.reply(result.message);
  } catch (error) {
    console.error(error);
    await ctx.reply('❌ Ошибка при обработке сообщения.');
  }
});

module.exports = { bot };
