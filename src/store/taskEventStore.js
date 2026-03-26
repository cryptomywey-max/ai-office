const { client } = require('../db/client');

async function addTaskEvent(taskId, eventType, details = '') {
  const result = await client.query(
    `
    INSERT INTO task_events (task_id, event_type, details)
    VALUES ($1, $2, $3)
    RETURNING id, task_id, event_type, details, created_at
    `,
    [taskId, eventType, details]
  );

  return result.rows[0];
}

async function getTaskEvents(taskId) {
  const result = await client.query(
    `
    SELECT id, task_id, event_type, details, created_at
    FROM task_events
    WHERE task_id = $1
    ORDER BY id ASC
    `,
    [taskId]
  );

  return result.rows;
}

module.exports = {
  addTaskEvent,
  getTaskEvents
};
