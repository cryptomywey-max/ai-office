const {
  createTask,
  getAllTasks,
  getTaskById,
  assignTask,
  updateTaskStatus,
  saveTaskReport,
  saveQaReport,
  sendTaskToQa,
  returnTaskToAssignee
} = require('../store/taskStore');
const { addTaskEvent, getTaskEvents } = require('../store/taskEventStore');
const { detectRoleFromTask } = require('./taskRouter');
const { buildNextActionMessage } = require('./nextActionService');
const { buildTaskCard } = require('./taskCardService');
const { createQaJobForTask } = require('../agents/agentService');

const VALID_ROLES = ['botdev', 'webdev', 'qa', 'ops'];
const VALID_STATUSES = ['new', 'assigned', 'in_progress', 'review', 'done'];

async function handleNewTask(rawText) {
  const text = rawText.trim();

  if (!text) {
    return {
      ok: false,
      message: '❌ После /task нужно написать текст задачи.'
    };
  }

  const task = await createTask(text);
  await addTaskEvent(task.id, 'task_created', `Создана задача: ${task.text}`);

  return {
    ok: true,
    message:
      `✅ Задача создана\n` +
      `ID: ${task.id}\n` +
      `Текст: ${task.text}\n` +
      `Статус: ${task.status}`
  };
}

async function handleNaturalTask(rawText) {
  const text = rawText.trim();

  if (!text) {
    return {
      ok: false,
      message: '❌ Пустое сообщение. Напиши задачу обычным текстом.'
    };
  }

  const role = detectRoleFromTask(text);
  const task = await createTask(text);
  await addTaskEvent(task.id, 'task_created', `Создана задача: ${task.text}`);

  const assignedTask = await assignTask(task.id, role);
  await addTaskEvent(
    assignedTask.id,
    'task_assigned',
    `Назначено на ${assignedTask.assignee}`
  );

  const { runAssignedAgent } = require('../agents/agentService');
  const jobResult = await runAssignedAgent(assignedTask.id);

  return {
    ok: true,
    message:
      `🧠 Lead принял задачу\n\n` +
      `ID: ${assignedTask.id}\n` +
      `Текст: ${assignedTask.text}\n` +
      `Назначено: ${assignedTask.assignee}\n` +
      `Статус: ${assignedTask.status}\n\n` +
      jobResult.message
  };
}

async function handleStatus() {
  const tasks = await getAllTasks();

  if (tasks.length === 0) {
    return '📭 Пока задач нет.';
  }

  const lines = tasks.map((task) => {
    const assignee = task.assignee ? ` -> ${task.assignee}` : '';
    return `#${task.id} [${task.status}]${assignee} ${task.text}`;
  });

  return `📋 Текущие задачи:\n\n${lines.join('\n')}`;
}

async function handleAssign(id, role) {
  if (!VALID_ROLES.includes(role)) {
    return {
      ok: false,
      message: `❌ Неверная роль. Доступно: ${VALID_ROLES.join(', ')}`
    };
  }

  const task = await assignTask(id, role);

  if (!task) {
    return {
      ok: false,
      message: '❌ Задача не найдена'
    };
  }

  await addTaskEvent(task.id, 'task_assigned', `Назначено на ${task.assignee}`);

  return {
    ok: true,
    message:
      `👤 Назначено\n` +
      `ID: ${task.id}\n` +
      `Исполнитель: ${task.assignee}\n` +
      `Статус: ${task.status}`
  };
}

async function handleTaskStatusChange(id, status) {
  if (!VALID_STATUSES.includes(status)) {
    return {
      ok: false,
      message: `❌ Неверный статус. Доступно: ${VALID_STATUSES.join(', ')}`
    };
  }

  const task = await updateTaskStatus(id, status);

  if (!task) {
    return {
      ok: false,
      message: '❌ Задача не найдена'
    };
  }

  await addTaskEvent(task.id, 'status_changed', `Статус изменён на ${task.status}`);

  return {
    ok: true,
    message:
      `🔄 Статус обновлён\n` +
      `ID: ${task.id}\n` +
      `Статус: ${task.status}\n` +
      `Исполнитель: ${task.assignee || 'не назначен'}`
  };
}

async function handleSaveReport(id, rawReport) {
  const report = rawReport.trim();

  if (!report) {
    return {
      ok: false,
      message: '❌ После /report нужно написать текст отчёта.'
    };
  }

  const task = await saveTaskReport(id, report);

  if (!task) {
    return {
      ok: false,
      message: '❌ Задача не найдена'
    };
  }

  await addTaskEvent(task.id, 'dev_report_saved', report);

  return {
    ok: true,
    message:
      `📝 Отчёт разработчика сохранён\n` +
      `Task ID: ${task.id}\n` +
      `Report: ${task.report}`
  };
}

async function handleSaveQaReport(id, rawQaReport) {
  const qaReport = rawQaReport.trim();

  if (!qaReport) {
    return {
      ok: false,
      message: '❌ После /qareport нужно написать текст QA-отчёта.'
    };
  }

  const task = await getTaskById(id);

  if (!task) {
    return {
      ok: false,
      message: '❌ Задача не найдена'
    };
  }

  if (task.assignee !== 'qa') {
    return {
      ok: false,
      message: '❌ QA-отчёт можно сохранить только для задачи, назначенной на qa.'
    };
  }

  const updatedTask = await saveQaReport(id, qaReport);
  await addTaskEvent(updatedTask.id, 'qa_report_saved', qaReport);

  return {
    ok: true,
    message:
      `🧪 QA-отчёт сохранён\n` +
      `Task ID: ${updatedTask.id}\n` +
      `QA Report: ${updatedTask.qa_report}`
  };
}

async function handleReportStatus(id) {
  const task = await getTaskById(id);

  if (!task) {
    return '❌ Задача не найдена';
  }

  return (
    `📄 Отчёт по задаче\n\n` +
    `ID: ${task.id}\n` +
    `Текст: ${task.text}\n` +
    `Статус: ${task.status}\n` +
    `Исполнитель: ${task.assignee || 'не назначен'}\n` +
    `Dev Report: ${task.report || 'пока нет'}\n` +
    `QA Report: ${task.qa_report || 'пока нет'}\n` +
    `QA Feedback: ${task.qa_feedback || 'пока нет'}`
  );
}

async function handleSendToQa(id) {
  const task = await getTaskById(id);

  if (!task) {
    return {
      ok: false,
      message: '❌ Задача не найдена'
    };
  }

  if (!task.report) {
    return {
      ok: false,
      message: '❌ Нельзя отправить на QA задачу без отчёта агента.'
    };
  }

  const updatedTask = await sendTaskToQa(id);
  await addTaskEvent(updatedTask.id, 'sent_to_qa', 'Задача передана на QA');

  const qaJobResult = await createQaJobForTask(updatedTask.id);

  if (!qaJobResult.ok) {
    return {
      ok: true,
      message:
        `🧪 Задача передана на QA\n` +
        `ID: ${updatedTask.id}\n` +
        `Статус: ${updatedTask.status}\n` +
        `Исполнитель: ${updatedTask.assignee}\n\n` +
        `⚠️ QA job не создана: ${qaJobResult.message}`
    };
  }

  return {
    ok: true,
    message:
      `🧪 Задача передана на QA\n` +
      `ID: ${updatedTask.id}\n` +
      `Статус: ${updatedTask.status}\n` +
      `Исполнитель: ${updatedTask.assignee}\n\n` +
      `🤖 QA job created\n` +
      `Job ID: ${qaJobResult.job.id}\n` +
      `Task ID: ${qaJobResult.job.task_id}\n` +
      `Role: ${qaJobResult.job.role}\n` +
      `Job Status: ${qaJobResult.job.status}`
  };
}

async function handleCloseTask(id) {
  const task = await getTaskById(id);

  if (!task) {
    return {
      ok: false,
      message: '❌ Задача не найдена'
    };
  }

  if (!task.qa_report) {
    return {
      ok: false,
      message: '❌ Нельзя закрыть задачу без QA-отчёта.'
    };
  }

  const updatedTask = await updateTaskStatus(id, 'done');
  await addTaskEvent(updatedTask.id, 'task_closed', 'Задача закрыта');

  return {
    ok: true,
    message:
      `✅ Задача закрыта\n` +
      `ID: ${updatedTask.id}\n` +
      `Статус: ${updatedTask.status}\n` +
      `Исполнитель: ${updatedTask.assignee || 'не назначен'}`
  };
}

async function handleReturnTask(id, role, rawFeedback) {
  const feedback = rawFeedback.trim();

  if (!VALID_ROLES.includes(role) || role === 'qa') {
    return {
      ok: false,
      message: '❌ Возврат возможен только на botdev, webdev или ops.'
    };
  }

  if (!feedback) {
    return {
      ok: false,
      message: '❌ Нужно написать комментарий QA для возврата задачи.'
    };
  }

  const task = await getTaskById(id);

  if (!task) {
    return {
      ok: false,
      message: '❌ Задача не найдена'
    };
  }

  if (task.assignee !== 'qa') {
    return {
      ok: false,
      message: '❌ Возвращать задачу можно только из состояния QA.'
    };
  }

  const updatedTask = await returnTaskToAssignee(id, role, feedback);
  await addTaskEvent(updatedTask.id, 'returned_to_dev', feedback);

  return {
    ok: true,
    message:
      `↩️ Задача возвращена в доработку\n` +
      `ID: ${updatedTask.id}\n` +
      `Исполнитель: ${updatedTask.assignee}\n` +
      `Статус: ${updatedTask.status}\n` +
      `Комментарий QA: ${updatedTask.qa_feedback}`
  };
}

async function handleNextAction(id) {
  const task = await getTaskById(id);
  return buildNextActionMessage(task);
}

async function handleTaskInfo(id) {
  const task = await getTaskById(id);
  return buildTaskCard(task);
}

async function handleTaskHistory(id) {
  const task = await getTaskById(id);

  if (!task) {
    return '❌ Задача не найдена.';
  }

  const events = await getTaskEvents(id);

  if (events.length === 0) {
    return `🕘 История задачи #${id}\n\nИстория пока пуста.`;
  }

  const lines = events.map((event, index) => {
    return `${index + 1}. ${event.event_type} — ${event.details || 'без деталей'}`;
  });

  return `🕘 История задачи #${id}\n\n${lines.join('\n')}`;
}

module.exports = {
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
};