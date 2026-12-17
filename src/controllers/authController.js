const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');

async function register(req, res, next) {
  try {
    const { name, email, password } = req.body;
    const passwordHash = await bcrypt.hash(password, 12);
    const [result] = await pool.execute(
      'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
      [name, email.toLowerCase(), passwordHash, 'resident'],
    );
    return res.status(201).json({
      success: true,
      data: { id: result.insertId, name, email: email.toLowerCase(), role: 'resident' },
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY' || error.code === '23505') {
      return res.status(409).json({ success: false, message: 'Email already used' });
    }
    return next(error);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const [users] = await pool.execute(
      'SELECT id, name, email, password_hash, role FROM users WHERE email = ?',
      [email.toLowerCase()],
    );
    if (!users.length || !(await bcrypt.compare(password, users[0].password_hash))) {
      return res.status(401).json({ success: false, message: 'Email or password is incorrect' });
    }

    const user = users[0];
    const token = jwt.sign({ sub: String(user.id) }, process.env.JWT_SECRET, { expiresIn: '1d' });
    return res.json({
      success: true,
      data: {
        token,
        expiresIn: '1d',
        user: { id: user.id, name: user.name, email: user.email, role: user.role },
      },
    });
  } catch (error) {
    return next(error);
  }
}

async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body;
    const [users] = await pool.execute(
      'SELECT password_hash FROM users WHERE id = ?',
      [req.user.id],
    );
    if (!users.length || !(await bcrypt.compare(currentPassword, users[0].password_hash))) {
      return res.status(401).json({ success: false, message: 'Current password is incorrect' });
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await pool.execute('UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, req.user.id]);
    return res.json({ success: true, message: 'Password updated' });
  } catch (error) {
    return next(error);
  }
}

module.exports = { register, login, changePassword };
