const { buildNextActionMessage } = require('./nextActionService');

function buildTaskCard(task) {
  if (!task) {
    return '❌ Задача не найдена.';
  }

  const nextAction = buildNextActionMessage(task);

  return (
    `📌 Карточка задачи\n\n` +
    `ID: ${task.id}\n` +
    `Текст: ${task.text}\n` +
    `Статус: ${task.status}\n` +
    `Исполнитель: ${task.assignee || 'не назначен'}\n\n` +
    `Dev Report: ${task.report || 'пока нет'}\n\n` +
    `QA Report: ${task.qa_report || 'пока нет'}\n\n` +
    `QA Feedback: ${task.qa_feedback || 'пока нет'}\n\n` +
    `--------------------\n` +
    `${nextAction}`
  );
}

module.exports = {
  buildTaskCard
};
