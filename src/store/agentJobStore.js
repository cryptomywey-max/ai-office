const { client } = require('../db/client');

async function createAgentJob(taskId, role, instruction) {
  const result = await client.query(
    `
    INSERT INTO agent_jobs (task_id, role, instruction)
    VALUES ($1, $2, $3)
    RETURNING id, task_id, role, instruction, status, result, created_at
    `,
    [taskId, role, instruction]
  );

  return result.rows[0];
}

async function getAllAgentJobs() {
  const result = await client.query(
    `
    SELECT id, task_id, role, instruction, status, result, created_at
    FROM agent_jobs
    ORDER BY id ASC
    `
  );

  return result.rows;
}

async function getAgentJobById(id) {
  const result = await client.query(
    `
    SELECT id, task_id, role, instruction, status, result, created_at
    FROM agent_jobs
    WHERE id = $1
    `,
    [id]
  );

  return result.rows[0];
}

async function updateAgentJobStatus(id, status) {
  const result = await client.query(
    `
    UPDATE agent_jobs
    SET status = $1
    WHERE id = $2
    RETURNING id, task_id, role, instruction, status, result, created_at
    `,
    [status, id]
  );

  return result.rows[0];
}

async function completeAgentJob(id, resultText) {
  const result = await client.query(
    `
    UPDATE agent_jobs
    SET status = 'done',
        result = $1
    WHERE id = $2
    RETURNING id, task_id, role, instruction, status, result, created_at
    `,
    [resultText, id]
  );

  return result.rows[0];
}

async function failAgentJob(id, resultText) {
  const result = await client.query(
    `
    UPDATE agent_jobs
    SET status = 'failed',
        result = $1
    WHERE id = $2
    RETURNING id, task_id, role, instruction, status, result, created_at
    `,
    [resultText, id]
  );

  return result.rows[0];
}

module.exports = {
  createAgentJob,
  getAllAgentJobs,
  getAgentJobById,
  updateAgentJobStatus,
  completeAgentJob,
  failAgentJob
};
