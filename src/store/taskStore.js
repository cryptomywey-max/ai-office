const { client } = require('../db/client');

async function createTask(text) {
  const result = await client.query(
    `
    INSERT INTO tasks (text)
    VALUES ($1)
    RETURNING id, text, status, assignee, report, qa_report, qa_feedback, created_at
    `,
    [text]
  );

  return result.rows[0];
}

async function getAllTasks() {
  const result = await client.query(
    `
    SELECT id, text, status, assignee, report, qa_report, qa_feedback, created_at
    FROM tasks
    ORDER BY id ASC
    `
  );

  return result.rows;
}

async function getTaskById(id) {
  const result = await client.query(
    `
    SELECT id, text, status, assignee, report, qa_report, qa_feedback, created_at
    FROM tasks
    WHERE id = $1
    `,
    [id]
  );

  return result.rows[0];
}

async function assignTask(id, assignee) {
  const result = await client.query(
    `
    UPDATE tasks
    SET assignee = $1,
        status = 'assigned'
    WHERE id = $2
    RETURNING id, text, status, assignee, report, qa_report, qa_feedback
    `,
    [assignee, id]
  );

  return result.rows[0];
}

async function updateTaskStatus(id, status) {
  const result = await client.query(
    `
    UPDATE tasks
    SET status = $1
    WHERE id = $2
    RETURNING id, text, status, assignee, report, qa_report, qa_feedback
    `,
    [status, id]
  );

  return result.rows[0];
}

async function saveTaskReport(id, report) {
  const result = await client.query(
    `
    UPDATE tasks
    SET report = $1
    WHERE id = $2
    RETURNING id, text, status, assignee, report, qa_report, qa_feedback
    `,
    [report, id]
  );

  return result.rows[0];
}

async function saveQaReport(id, qaReport) {
  const result = await client.query(
    `
    UPDATE tasks
    SET qa_report = $1
    WHERE id = $2
    RETURNING id, text, status, assignee, report, qa_report, qa_feedback
    `,
    [qaReport, id]
  );

  return result.rows[0];
}

async function sendTaskToQa(id) {
  const result = await client.query(
    `
    UPDATE tasks
    SET assignee = 'qa',
        status = 'review'
    WHERE id = $1
    RETURNING id, text, status, assignee, report, qa_report, qa_feedback
    `,
    [id]
  );

  return result.rows[0];
}

async function returnTaskToAssignee(id, assignee, feedback) {
  const result = await client.query(
    `
    UPDATE tasks
    SET assignee = $1,
        status = 'assigned',
        qa_feedback = $2
    WHERE id = $3
    RETURNING id, text, status, assignee, report, qa_report, qa_feedback
    `,
    [assignee, feedback, id]
  );

  return result.rows[0];
}

module.exports = {
  createTask,
  getAllTasks,
  getTaskById,
  assignTask,
  updateTaskStatus,
  saveTaskReport,
  saveQaReport,
  sendTaskToQa,
  returnTaskToAssignee
};
