-- v0.2.2: Keep visibility separate from the underlying online/offline value.
ALTER TABLE staff ADD COLUMN presence_hidden INTEGER NOT NULL DEFAULT 0;
UPDATE staff SET presence_hidden = CASE WHEN presence_status = 'hidden' THEN 1 ELSE 0 END;
UPDATE staff SET presence_status = 'offline' WHERE presence_status = 'hidden';
