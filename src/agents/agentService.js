const {
  getTaskById,
  updateTaskStatus,
  saveTaskReport,
  saveQaReport,
  sendTaskToQa
} = require('../store/taskStore');
const {
  createAgentJob,
  getAllAgentJobs,
  getAgentJobById,
  updateAgentJobStatus,
  completeAgentJob,
  failAgentJob
} = require('../store/agentJobStore');
const { addTaskEvent } = require('../store/taskEventStore');
const { runOpenClawPrompt } = require('../integrations/openclawRunner');

function buildAgentInstruction(task) {
  return (
    `You are ${task.assignee}.\n` +
    `Work on task #${task.id}: ${task.text}\n\n` +
    `Current status: ${task.status}\n` +
    `Your job is to complete the task carefully, keep changes minimal, and prepare the result for review.`
  );
}

function buildQaInstruction(task) {
  return (
    `You are qa.\n` +
    `Review task #${task.id}: ${task.text}\n\n` +
    `Developer report:\n${task.report || 'нет dev report'}\n\n` +
    `Your job is to verify the task, check expected behavior, and prepare a QA result.`
  );
}

function isDeveloperRole(role) {
  return ['botdev', 'webdev', 'ops'].includes(role);
}

async function runAssignedAgent(taskId) {
  const task = await getTaskById(taskId);

  if (!task) {
    return {
      ok: false,
      message: '❌ Задача не найдена.'
    };
  }

  if (!task.assignee) {
    return {
      ok: false,
      message: '❌ У задачи нет назначенного исполнителя.'
    };
  }

  const updatedTask = await updateTaskStatus(taskId, 'in_progress');
  const instruction = buildAgentInstruction({
    ...task,
    status: updatedTask.status
  });

  const job = await createAgentJob(updatedTask.id, updatedTask.assignee, instruction);
  const runningJob = await updateAgentJobStatus(job.id, 'running');

  await addTaskEvent(
    updatedTask.id,
    'agent_job_started_auto',
    `Agent job #${runningJob.id} автоматически запущена`
  );

  await addTaskEvent(
    updatedTask.id,
    'agent_job_created',
    `Создана agent job #${job.id} для роли ${job.role}`
  );

  const runResult = await handleJobRun(runningJob.id);

  return {
    ok: true,
    message:
      `🤖 Agent job created\n\n` +
      `Job ID: ${runningJob.id}\n` +
      `Task ID: ${runningJob.task_id}\n` +
      `Role: ${runningJob.role}\n\n` +
      `🚀 Автозапуск через OpenClaw:\n\n` +
      runResult.message
  };
}

async function createQaJobForTask(taskId) {
  const task = await getTaskById(taskId);

  if (!task) {
    return {
      ok: false,
      message: '❌ Задача не найдена для QA job.'
    };
  }

  if (task.assignee !== 'qa') {
    return {
      ok: false,
      message: '❌ QA job можно создать только для задачи, назначенной на qa.'
    };
  }

  const instruction = buildQaInstruction(task);
  const job = await createAgentJob(task.id, 'qa', instruction);

  await addTaskEvent(
    task.id,
    'qa_job_created',
    `Создана QA job #${job.id}`
  );

  return {
    ok: true,
    job
  };
}

async function handleJobsList() {
  const jobs = await getAllAgentJobs();

  if (jobs.length === 0) {
    return '📦 Пока agent jobs нет.';
  }

  const lines = jobs.map((job) => {
    return `#${job.id} [${job.status}] task=${job.task_id} role=${job.role}`;
  });

  return `📦 Agent jobs\n\n${lines.join('\n')}`;
}

async function handleJobInfo(jobId) {
  const job = await getAgentJobById(jobId);

  if (!job) {
    return '❌ Agent job не найдена.';
  }

  return (
    `🧾 Agent job\n\n` +
    `Job ID: ${job.id}\n` +
    `Task ID: ${job.task_id}\n` +
    `Role: ${job.role}\n` +
    `Status: ${job.status}\n\n` +
    `Instruction:\n${job.instruction}\n\n` +
    `Result: ${job.result || 'пока нет'}`
  );
}

async function handleJobStart(jobId) {
  const job = await getAgentJobById(jobId);

  if (!job) {
    return {
      ok: false,
      message: '❌ Agent job не найдена.'
    };
  }

  const updatedJob = await updateAgentJobStatus(jobId, 'running');

  await addTaskEvent(
    updatedJob.task_id,
    'agent_job_started',
    `Agent job #${updatedJob.id} переведена в running`
  );

  return {
    ok: true,
    message:
      `▶️ Agent job started\n` +
      `Job ID: ${updatedJob.id}\n` +
      `Status: ${updatedJob.status}`
  };
}

async function handleJobResult(jobId, rawResult) {
  const resultText = rawResult.trim();

  if (!resultText) {
    return {
      ok: false,
      message: '❌ После /jobresult нужно написать текст результата.'
    };
  }

  const job = await getAgentJobById(jobId);

  if (!job) {
    return {
      ok: false,
      message: '❌ Agent job не найдена.'
    };
  }

  if (job.role === 'qa') {
    const updatedJob = await completeAgentJob(jobId, resultText);

    await addTaskEvent(
      updatedJob.task_id,
      'agent_job_completed',
      `QA job #${updatedJob.id} завершена`
    );

    const task = await saveQaReport(updatedJob.task_id, resultText);

    await addTaskEvent(
      updatedJob.task_id,
      'qa_report_saved_from_job',
      `QA report автоматически сохранён из agent job #${updatedJob.id}`
    );

    const text = resultText.toLowerCase();

    const isSuccess =
      text.includes('всё ок') ||
      text.includes('все ок') ||
      text.includes('работает') ||
      text.includes('success') ||
      text.includes('passed');

    const isFail =
      text.includes('не работает') ||
      text.includes('ошибка') ||
      text.includes('bug') ||
      text.includes('fail');

    if (isSuccess && !isFail) {
      const closedTask = await updateTaskStatus(task.id, 'done');

      await addTaskEvent(
        closedTask.id,
        'task_closed_auto',
        'Задача автоматически закрыта после успешного QA'
      );

      return {
        ok: true,
        message:
          `🧪 QA job completed\n` +
          `Job ID: ${updatedJob.id}\n` +
          `Status: ${updatedJob.status}\n` +
          `Result: ${updatedJob.result}` +
          `\n\n📄 QA report сохранён автоматически.` +
          `\n\n✅ Задача автоматически закрыта (QA passed)`
      };
    }

    if (isFail) {
      const { returnTaskToAssignee } = require('../store/taskStore');

      const returnedTask = await returnTaskToAssignee(
        task.id,
        'botdev',
        resultText
      );

      await addTaskEvent(
        returnedTask.id,
        'returned_from_qa_auto',
        'Задача автоматически возвращена в разработку'
      );

      return {
        ok: true,
        message:
          `❌ QA обнаружил проблему\n\n` +
          `📄 QA report сохранён\n` +
          `\n↩️ Задача возвращена в разработку\n` +
          `Исполнитель: ${returnedTask.assignee}`
      };
    }

    return {
      ok: true,
      message:
        `🧪 QA job completed\n` +
        `Job ID: ${updatedJob.id}\n` +
        `Status: ${updatedJob.status}\n` +
        `Result: ${updatedJob.result}` +
        `\n\n📄 QA report сохранён.` +
        `\n\n⚠️ Не удалось определить результат автоматически.` +
        `\nИспользуй:` +
        `\n/closetask ${task.id} или /returntask`
    };
  }

  if (!isDeveloperRole(job.role)) {
    const updatedJob = await completeAgentJob(jobId, resultText);

    await addTaskEvent(
      updatedJob.task_id,
      'agent_job_completed',
      `Agent job #${updatedJob.id} завершена`
    );

    return {
      ok: true,
      message:
        `✅ Agent job completed\n` +
        `Job ID: ${updatedJob.id}\n` +
        `Status: ${updatedJob.status}\n` +
        `Result: ${updatedJob.result}`
    };
  }

  const updatedJob = await completeAgentJob(jobId, resultText);

  await addTaskEvent(
    updatedJob.task_id,
    'agent_job_completed',
    `Agent job #${updatedJob.id} завершена`
  );

  const task = await saveTaskReport(updatedJob.task_id, resultText);

  await addTaskEvent(
    updatedJob.task_id,
    'dev_report_saved_from_job',
    `Dev report автоматически сохранён из agent job #${updatedJob.id}`
  );

  // 🔥 Автопередача в QA
  const qaTask = await sendTaskToQa(task.id);

  let qaJobResult = await createQaJobForTask(qaTask.id);

  let qaMessage = `\n\n🧪 Задача автоматически передана на QA.`;

  if (qaJobResult.ok) {
    qaMessage +=
      `\n\n🤖 QA job created\n` +
      `Job ID: ${qaJobResult.job.id}\n` +
      `Task ID: ${qaJobResult.job.task_id}\n` +
      `Role: ${qaJobResult.job.role}\n` +
      `Job Status: ${qaJobResult.job.status}`;

    const qaRunResult = await handleJobRun(qaJobResult.job.id);

    qaMessage +=
      `\n\n🚀 QA автозапуск:\n\n` +
      qaRunResult.message;
  } else {
    qaMessage += `\n⚠️ QA job не создана: ${qaJobResult.message}`;
  }

  return {
    ok: true,
    message:
      `✅ Agent job completed\n` +
      `Job ID: ${updatedJob.id}\n` +
      `Status: ${updatedJob.status}\n` +
      `Result: ${updatedJob.result}` +
      `\n\n📝 Dev report обновлён автоматически для задачи #${task.id}.` +
      qaMessage
  };
}

async function handleJobFail(jobId, rawResult) {
  const resultText = rawResult.trim();

  if (!resultText) {
    return {
      ok: false,
      message: '❌ После /jobfail нужно написать причину ошибки.'
    };
  }

  const job = await getAgentJobById(jobId);

  if (!job) {
    return {
      ok: false,
      message: '❌ Agent job не найдена.'
    };
  }

  const updatedJob = await failAgentJob(jobId, resultText);

  await addTaskEvent(
    updatedJob.task_id,
    'agent_job_failed',
    `Agent job #${updatedJob.id} завершилась с ошибкой`
  );

  return {
    ok: true,
    message:
      `❌ Agent job failed\n` +
      `Job ID: ${updatedJob.id}\n` +
      `Status: ${updatedJob.status}\n` +
      `Reason: ${updatedJob.result}`
  };
}

async function handleJobRun(jobId) {
  try {
    const job = await getAgentJobById(jobId);

    if (!job) {
      return {
        ok: false,
        message: '❌ Agent job не найдена.'
      };
    }

    const task = await getTaskById(job.task_id);

    if (!task) {
      return {
        ok: false,
        message: '❌ Связанная задача не найдена.'
      };
    }

    const updatedJob = await updateAgentJobStatus(jobId, 'running');

    await addTaskEvent(
      updatedJob.task_id,
      'agent_job_started_openclaw',
      `Agent job #${updatedJob.id} отправлена в OpenClaw`
    );

    const prompt =
      `Execute this job exactly.\n\n` +
      `Role: ${job.role}\n\n` +
      `Instruction:\n${job.instruction}\n\n` +
      `Rules:\n` +
      `1. Perform the job directly.\n` +
      `2. If the job asks to create or edit a file, do it exactly.\n` +
      `3. If this is a QA job, review the developer result and return a short QA conclusion.\n` +
      `4. Do not ask follow-up questions.\n` +
      `5. Reply with a very short completion summary only.\n`;

    const result = await Promise.race([
      runOpenClawPrompt(prompt),
      new Promise((_, reject) => {
        setTimeout(() => {
          reject(new Error('OpenClaw timeout after 90 seconds'));
        }, 90000);
      })
    ]);

    const stdout = (result.stdout || '').trim();
    const stderr = (result.stderr || '').trim();

    if (!stdout && stderr) {
      return await handleJobFail(jobId, stderr);
    }

    const finalText = stdout || stderr || 'OpenClaw completed with no output.';
    const completion = await handleJobResult(jobId, finalText);

    return {
      ok: completion.ok,
      message:
        `🦞 OpenClaw finished job\n\n` +
        `Job ID: ${updatedJob.id}\n\n` +
        completion.message
    };
  } catch (error) {
    console.error('handleJobRun failed:', error);

    return {
      ok: false,
      message:
        `❌ Ошибка при /jobrun\n\n` +
        `${error.message || String(error)}`
    };
  }
}

module.exports = {
  runAssignedAgent,
  createQaJobForTask,
  handleJobsList,
  handleJobInfo,
  handleJobStart,
  handleJobResult,
  handleJobFail,
  handleJobRun
};
