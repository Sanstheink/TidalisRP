export const triggers = ["CREATE TRIGGER IF NOT EXISTS password_changed AFTER UPDATE OF password ON users BEGIN DELETE FROM sessions WHERE uid=NEW.id; DELETE FROM tokens WHERE uid=NEW.id AND purpose='reset'; END", "CREATE TRIGGER IF NOT EXISTS application_result AFTER UPDATE OF status ON applications WHEN NEW.status<>OLD.status AND NEW.status IN ('approved','rejected') BEGIN INSERT INTO outbox(id,type,payload) SELECT lower(hex(randomblob(16))),'mail',json_object('to',email,'subject','ผลการสมัคร Tidalis Group','text',CASE NEW.status WHEN 'approved' THEN 'ใบสมัครผ่านการพิจารณาแล้ว เข้าสู่ระบบเพื่อชำระค่าเข้าเล่น' ELSE 'ใบสมัครยังไม่ผ่านการพิจารณา' END || char(10) || NEW.note) FROM users WHERE id=NEW.uid; END"];
export const discordMigration = `
ALTER TABLE applications ADD COLUMN character_details TEXT NOT NULL DEFAULT '';
DROP TRIGGER IF EXISTS role_on_paid;
CREATE TRIGGER role_on_paid AFTER UPDATE OF status ON orders
WHEN NEW.paid_at IS NOT NULL AND OLD.paid_at IS NULL AND NEW.product IN ('pass','skin','special')
BEGIN
  INSERT OR IGNORE INTO outbox(id,type,payload) VALUES(
    'paid-'||CASE NEW.product WHEN 'pass' THEN 'pass' ELSE 'skin' END||'-'||NEW.uid,'payment-role',
    json_object('uid',NEW.uid,'kind',CASE NEW.product WHEN 'pass' THEN 'pass' ELSE 'skin' END));
END;
CREATE TRIGGER character_submitted AFTER INSERT ON applications BEGIN
  INSERT INTO outbox(id,type,payload) VALUES('character-'||NEW.id,'character',json_object('application',NEW.id));
END;
DELETE FROM outbox WHERE type='role' AND status='pending';
INSERT OR IGNORE INTO outbox(id,type,payload)
SELECT 'paid-'||kind||'-'||uid,'payment-role',json_object('uid',uid,'kind',kind) FROM
(SELECT DISTINCT uid, CASE product WHEN 'pass' THEN 'pass' ELSE 'skin' END AS kind FROM orders
 WHERE paid_at IS NOT NULL AND product IN ('pass','skin','special'));
`;
