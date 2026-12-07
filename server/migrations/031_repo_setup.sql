-- Setup dari repositori GitHub: token baca-saja untuk repo privat (tersegel, satu per repo) dan repo asal tiap run.
CREATE TABLE repo_tokens (
  id bigserial PRIMARY KEY, owner text NOT NULL, repo text NOT NULL, token_enc text NOT NULL, created bigint NOT NULL,
  UNIQUE (owner, repo)
);
ALTER TABLE runs ADD COLUMN repo text NOT NULL DEFAULT '';
