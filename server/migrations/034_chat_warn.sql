-- Penilaian "warn": penjaga audit (model) menilai perintah ubah berbahaya, tetapi sesi tidak dikunci; pengguna memutuskan dengan konfirmasi tegas.
ALTER TABLE chat_commands DROP CONSTRAINT IF EXISTS chat_commands_audit_verdict_check;
ALTER TABLE chat_commands ADD CONSTRAINT chat_commands_audit_verdict_check CHECK (audit_verdict IN ('','allow','deny','halt','warn'));
