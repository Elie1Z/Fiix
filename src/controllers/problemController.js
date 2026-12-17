const pool = require('../config/db');

const editableFields = ['title', 'description', 'category', 'location'];

async function recordUpdate(connection, problemId, userId, action, note = null) {
  await connection.execute(
    'INSERT INTO updates (problem_id, user_id, action, note) VALUES (?, ?, ?, ?)',
    [problemId, userId, action, note || null],
  );
}

async function withTransaction(work) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function listProblems(req, res, next) {
  try {
    const conditions = [];
    const values = [];
    if (req.query.status) {
      conditions.push('p.status = ?');
      values.push(req.query.status);
    }
    if (req.query.category) {
      conditions.push('p.category = ?');
      values.push(req.query.category);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const [problems] = await pool.execute(
      `SELECT p.id, p.title, p.description, p.category, p.location, p.status,
              p.reporter_id AS reporterId, reporter.name AS reporterName,
              p.worker_id AS workerId, worker.name AS workerName,
              p.created_at AS createdAt, p.updated_at AS updatedAt
       FROM problems p
       JOIN users reporter ON reporter.id = p.reporter_id
       LEFT JOIN users worker ON worker.id = p.worker_id
       ${where}
       ORDER BY p.created_at DESC`,
      values,
    );
    return res.json({ success: true, data: problems });
  } catch (error) {
    return next(error);
  }
}

async function getProblem(req, res, next) {
  try {
    const [problems] = await pool.execute(
      `SELECT p.id, p.title, p.description, p.category, p.location, p.status,
              p.reporter_id AS reporterId, reporter.name AS reporterName,
              p.worker_id AS workerId, worker.name AS workerName,
              p.created_at AS createdAt, p.updated_at AS updatedAt
       FROM problems p
       JOIN users reporter ON reporter.id = p.reporter_id
       LEFT JOIN users worker ON worker.id = p.worker_id
       WHERE p.id = ?`,
      [req.params.id],
    );
    if (!problems.length) return res.status(404).json({ success: false, message: 'Problem not found' });

    const [updates] = await pool.execute(
      `SELECT u.id, u.action, u.note, u.created_at AS createdAt,
              u.user_id AS userId, users.name AS userName
       FROM updates u JOIN users ON users.id = u.user_id
       WHERE u.problem_id = ? ORDER BY u.created_at, u.id`,
      [req.params.id],
    );
    return res.json({ success: true, data: { ...problems[0], updates } });
  } catch (error) {
    return next(error);
  }
}

async function createProblem(req, res, next) {
  try {
    const { title, description, category, location } = req.body;
    const id = await withTransaction(async (connection) => {
      const [result] = await connection.execute(
        `INSERT INTO problems (title, description, category, location, reporter_id)
         VALUES (?, ?, ?, ?, ?)`,
        [title, description, category, location, req.user.id],
      );
      await recordUpdate(connection, result.insertId, req.user.id, 'reported');
      return result.insertId;
    });
    return res.status(201).json({ success: true, data: { id, title, status: 'open' } });
  } catch (error) {
    return next(error);
  }
}

async function editProblem(req, res, next) {
  try {
    const fields = editableFields.filter((field) => req.body[field] !== undefined);
    if (!fields.length) return res.status(400).json({ success: false, message: 'Provide at least one editable field' });

    const result = await withTransaction(async (connection) => {
      const [rows] = await connection.execute('SELECT * FROM problems WHERE id = ? FOR UPDATE', [req.params.id]);
      if (!rows.length) return { kind: 'missing' };
      const problem = rows[0];
      if (Number(problem.reporter_id) !== Number(req.user.id) || req.user.role !== 'resident') return { kind: 'forbidden' };
      if (problem.status !== 'open') return { kind: 'conflict' };
      const assignments = fields.map((field) => `${field} = ?`).join(', ');
      await connection.execute(`UPDATE problems SET ${assignments} WHERE id = ?`, [...fields.map((field) => req.body[field]), req.params.id]);
      await recordUpdate(connection, req.params.id, req.user.id, 'edited');
      return { kind: 'ok' };
    });
    if (result.kind === 'missing') return res.status(404).json({ success: false, message: 'Problem not found' });
    if (result.kind === 'forbidden') return res.status(403).json({ success: false, message: 'Only the reporter can edit this problem' });
    if (result.kind === 'conflict') return res.status(409).json({ success: false, message: 'Only open problems can be edited' });
    return res.json({ success: true, data: { id: Number(req.params.id), updated: fields } });
  } catch (error) {
    return next(error);
  }
}

async function deleteProblem(req, res, next) {
  try {
    const result = await withTransaction(async (connection) => {
      const [rows] = await connection.execute('SELECT id, reporter_id, status FROM problems WHERE id = ? FOR UPDATE', [req.params.id]);
      if (!rows.length) return { kind: 'missing' };
      const problem = rows[0];
      const isLeader = req.user.role === 'leader';
      const isReporter = req.user.role === 'resident' && Number(problem.reporter_id) === Number(req.user.id);
      if (!isLeader && !isReporter) return { kind: 'forbidden' };
      if (!isLeader && problem.status !== 'open') return { kind: 'conflict' };
      await connection.execute('DELETE FROM problems WHERE id = ?', [req.params.id]);
      return { kind: 'ok' };
    });
    if (result.kind === 'missing') return res.status(404).json({ success: false, message: 'Problem not found' });
    if (result.kind === 'forbidden') return res.status(403).json({ success: false, message: 'You cannot delete this problem' });
    if (result.kind === 'conflict') return res.status(409).json({ success: false, message: 'Only open problems can be deleted by the reporter' });
    return res.status(204).send();
  } catch (error) {
    return next(error);
  }
}

async function assignWorker(req, res, next) {
  try {
    const result = await withTransaction(async (connection) => {
      const [problems] = await connection.execute('SELECT id, status FROM problems WHERE id = ? FOR UPDATE', [req.params.id]);
      if (!problems.length) return { kind: 'missing' };
      if (!['open', 'assigned'].includes(problems[0].status)) return { kind: 'conflict' };
      const [workers] = await connection.execute('SELECT id FROM users WHERE id = ? AND role = \'worker\'', [req.body.workerId]);
      if (!workers.length) return { kind: 'worker_missing' };
      await connection.execute("UPDATE problems SET worker_id = ?, status = 'assigned' WHERE id = ?", [req.body.workerId, req.params.id]);
      await recordUpdate(connection, req.params.id, req.user.id, 'assigned', req.body.note);
      return { kind: 'ok' };
    });
    if (result.kind === 'missing') return res.status(404).json({ success: false, message: 'Problem not found' });
    if (result.kind === 'worker_missing') return res.status(404).json({ success: false, message: 'Worker not found' });
    if (result.kind === 'conflict') return res.status(409).json({ success: false, message: 'This problem cannot be assigned in its current status' });
    return res.json({ success: true, data: { id: Number(req.params.id), workerId: Number(req.body.workerId), status: 'assigned' } });
  } catch (error) {
    return next(error);
  }
}

async function markRepaired(req, res, next) {
  try {
    const result = await withTransaction(async (connection) => {
      const [problems] = await connection.execute('SELECT id, status, worker_id FROM problems WHERE id = ? FOR UPDATE', [req.params.id]);
      if (!problems.length) return { kind: 'missing' };
      const problem = problems[0];
      if (Number(problem.worker_id) !== Number(req.user.id) || req.user.role !== 'worker') return { kind: 'forbidden' };
      if (problem.status !== 'assigned') return { kind: 'conflict' };
      await connection.execute("UPDATE problems SET status = 'repaired' WHERE id = ?", [req.params.id]);
      await recordUpdate(connection, req.params.id, req.user.id, 'repaired', req.body.note);
      return { kind: 'ok' };
    });
    if (result.kind === 'missing') return res.status(404).json({ success: false, message: 'Problem not found' });
    if (result.kind === 'forbidden') return res.status(403).json({ success: false, message: 'Only the assigned worker can mark this repaired' });
    if (result.kind === 'conflict') return res.status(409).json({ success: false, message: 'Only assigned problems can be marked repaired' });
    return res.json({ success: true, data: { id: Number(req.params.id), status: 'repaired' } });
  } catch (error) {
    return next(error);
  }
}

async function confirmRepair(req, res, next) {
  try {
    const result = await withTransaction(async (connection) => {
      const [problems] = await connection.execute('SELECT id, reporter_id, status FROM problems WHERE id = ? FOR UPDATE', [req.params.id]);
      if (!problems.length) return { kind: 'missing' };
      const problem = problems[0];
      if (Number(problem.reporter_id) !== Number(req.user.id) || req.user.role !== 'resident') return { kind: 'forbidden' };
      if (problem.status !== 'repaired') return { kind: 'conflict' };
      const status = req.body.works ? 'closed' : 'assigned';
      await connection.execute('UPDATE problems SET status = ? WHERE id = ?', [status, req.params.id]);
      await recordUpdate(connection, req.params.id, req.user.id, req.body.works ? 'confirmed' : 'rejected', req.body.note);
      return { kind: 'ok', status };
    });
    if (result.kind === 'missing') return res.status(404).json({ success: false, message: 'Problem not found' });
    if (result.kind === 'forbidden') return res.status(403).json({ success: false, message: 'Only the reporter can confirm this repair' });
    if (result.kind === 'conflict') return res.status(409).json({ success: false, message: 'Only repaired problems can be confirmed' });
    return res.json({ success: true, data: { id: Number(req.params.id), status: result.status } });
  } catch (error) {
    return next(error);
  }
}

async function listWorkers(req, res, next) {
  try {
    const [workers] = await pool.execute(
      "SELECT id, name, email FROM users WHERE role = 'worker' ORDER BY name",
    );
    return res.json({ success: true, data: workers });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  listProblems, getProblem, createProblem, editProblem, deleteProblem,
  assignWorker, markRepaired, confirmRepair, listWorkers,
};
