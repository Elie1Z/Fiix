USE fixedforreal;

-- Local demo only. Both demo accounts use the password "password".
-- Change these accounts before sharing the API outside your local machine.
INSERT INTO users (name, email, password_hash, role)
VALUES
  ('Demo Leader', 'leader@example.com', '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'leader'),
  ('Demo Worker', 'worker@example.com', '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'worker')
ON DUPLICATE KEY UPDATE email = VALUES(email);
