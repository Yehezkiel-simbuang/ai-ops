-- Catatan penjelasan per perintah (JSON: baris -> arti, dampak, cara membatalkan). Kosong bila model tak memberinya.
ALTER TABLE commands ADD COLUMN explain text NOT NULL DEFAULT '';
ALTER TABLE chat_commands ADD COLUMN explain text NOT NULL DEFAULT '';
