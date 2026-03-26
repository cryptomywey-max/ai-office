function buildNextActionMessage(task) {
  if (!task) {
    return '❌ Задача не найдена.';
  }

  const header =
    `🧭 Следующий шаг по задаче\n\n` +
    `ID: ${task.id}\n` +
    `Текст: ${task.text}\n` +
    `Статус: ${task.status}\n` +
    `Исполнитель: ${task.assignee || 'не назначен'}\n\n`;

  if (task.status === 'new') {
    return (
      header +
      `Рекомендация:\n` +
      `Назначь исполнителя через:\n` +
      `/assign ${task.id} botdev`
    );
  }

  if (task.status === 'assigned') {
    return (
      header +
      `Рекомендация:\n` +
      `Запусти агента через:\n` +
      `/runagent ${task.id}`
    );
  }

  if (task.status === 'in_progress') {
    if (!task.report) {
      return (
        header +
        `Рекомендация:\n` +
        `Сохрани отчёт разработчика через:\n` +
        `/report ${task.id} <текст отчёта>`
      );
    }

    return (
      header +
      `Рекомендация:\n` +
      `У задачи уже есть dev report.\n` +
      `Отправь её на QA через:\n` +
      `/sendtoqa ${task.id}`
    );
  }

  if (task.status === 'review') {
    if (!task.qa_report) {
      return (
        header +
        `Рекомендация:\n` +
        `Сохрани QA-отчёт или верни задачу в доработку.\n\n` +
        `Команды:\n` +
        `/qareport ${task.id} <текст>\n` +
        `/returntask ${task.id} botdev <комментарий>`
      );
    }

    return (
      header +
      `Рекомендация:\n` +
      `QA-отчёт уже есть.\n` +
      `Можно закрыть задачу через:\n` +
      `/closetask ${task.id}`
    );
  }

  if (task.status === 'done') {
    return (
      header +
      `✅ Задача уже завершена.\n` +
      `Дополнительных действий не требуется.`
    );
  }

  return (
    header +
    `ℹ️ Для этой задачи пока нет автоматической рекомендации.`
  );
}

module.exports = {
  buildNextActionMessage
};
