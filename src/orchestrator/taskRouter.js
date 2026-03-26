function detectRoleFromTask(text) {
  const lowerText = text.toLowerCase();

  const qaKeywords = [
    'qa',
    'test',
    'тест',
    'проверь',
    'проверить',
    'проверка'
  ];

  const opsKeywords = [
    'deploy',
    'server',
    'docker',
    'pm2',
    'nginx',
    'env',
    'production',
    'сервер',
    'деплой',
    'докер'
  ];

  const webKeywords = [
    'site',
    'website',
    'web',
    'frontend',
    'backend',
    'page',
    'dashboard',
    'admin panel',
    'landing',
    'api',
    'сайт',
    'страница',
    'панель',
    'веб'
  ];

  const botKeywords = [
    'telegram',
    'bot',
    'vpn bot',
    'callback',
    'inline button',
    'fsm',
    'scene',
    'telegraf',
    'бот',
    'телеграм',
    'кнопка',
    'подписка'
  ];

  if (qaKeywords.some((word) => lowerText.includes(word))) {
    return 'qa';
  }

  if (opsKeywords.some((word) => lowerText.includes(word))) {
    return 'ops';
  }

  if (webKeywords.some((word) => lowerText.includes(word))) {
    return 'webdev';
  }

  if (botKeywords.some((word) => lowerText.includes(word))) {
    return 'botdev';
  }

  return 'botdev';
}

module.exports = {
  detectRoleFromTask
};
