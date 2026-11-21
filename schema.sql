-- StoryShare schema (PostgreSQL)
-- Users sign up with email, share stories, and others can like and comment.

CREATE EXTENSION IF NOT EXISTS pgcrypto;  -- for gen_random_uuid()

-- ---------------------------------------------------------------
-- Users
-- ---------------------------------------------------------------
CREATE TABLE users (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email          TEXT NOT NULL UNIQUE,
    username       TEXT NOT NULL UNIQUE,
    password_hash  TEXT NOT NULL,              -- bcrypt/argon2 hash, never plain text
    display_name   TEXT,
    bio            TEXT,
    avatar_url     TEXT,
    email_verified BOOLEAN NOT NULL DEFAULT FALSE,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT email_lowercase CHECK (email = lower(email)),
    CONSTRAINT username_format CHECK (username ~ '^[a-z0-9_]{3,30}$')
);

-- ---------------------------------------------------------------
-- Posts (stories)
-- ---------------------------------------------------------------
CREATE TABLE posts (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    author_id   UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title       TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
    body        TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 4000),
    mood        TEXT NOT NULL DEFAULT 'Inspired',
    is_public   BOOLEAN NOT NULL DEFAULT TRUE,  -- FALSE = visible only to the author
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_posts_created_at ON posts (created_at DESC);
CREATE INDEX idx_posts_author     ON posts (author_id, created_at DESC);

-- ---------------------------------------------------------------
-- Likes (one per user per post)
-- ---------------------------------------------------------------
CREATE TABLE likes (
    post_id    UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (post_id, user_id)
);

CREATE INDEX idx_likes_user ON likes (user_id);

-- ---------------------------------------------------------------
-- Comments
-- ---------------------------------------------------------------
CREATE TABLE comments (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id    UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    author_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    body       TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_comments_post ON comments (post_id, created_at);

-- ---------------------------------------------------------------
-- Keep posts.updated_at current
-- ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_posts_updated_at
BEFORE UPDATE ON posts
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------
-- Feed view: posts with author name and like/comment counts
-- ---------------------------------------------------------------
CREATE VIEW feed AS
SELECT
    p.id,
    p.title,
    p.body,
    p.mood,
    p.created_at,
    u.id                                   AS author_id,
    COALESCE(u.display_name, u.username)   AS author_name,
    (SELECT COUNT(*) FROM likes    l WHERE l.post_id = p.id) AS like_count,
    (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id) AS comment_count
FROM posts p
JOIN users u ON u.id = p.author_id
WHERE p.is_public;

-- ---------------------------------------------------------------
-- Example queries
-- ---------------------------------------------------------------
-- Latest stories:
--   SELECT * FROM feed ORDER BY created_at DESC LIMIT 20;
-- Like a post (idempotent):
--   INSERT INTO likes (post_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING;
-- Comments on a post:
--   SELECT c.*, u.username FROM comments c JOIN users u ON u.id = c.author_id
--   WHERE c.post_id = $1 ORDER BY c.created_at;