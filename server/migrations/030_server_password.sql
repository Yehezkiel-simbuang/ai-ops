-- Login password (opsional) untuk server yang belum memakai kunci SSH. Tersegel seperti ssh_key_enc; kunci SSH tetap didahulukan bila ada.
ALTER TABLE servers ADD COLUMN ssh_password_enc text NOT NULL DEFAULT '';
