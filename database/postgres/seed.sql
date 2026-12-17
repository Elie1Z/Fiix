-- Local demo only. Both accounts use the password "password".
-- Change these accounts before exposing the API publicly.
INSERT INTO users (name, email, password_hash, role)
VALUES
  ('Demo Leader', 'leader@example.com', '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'leader'),
  ('Demo Worker', 'worker@example.com', '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'worker')
ON CONFLICT (email) DO UPDATE
SET name = EXCLUDED.name, password_hash = EXCLUDED.password_hash, role = EXCLUDED.role;
