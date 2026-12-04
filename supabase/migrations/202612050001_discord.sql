ALTER TABLE tidalis.applications ADD COLUMN IF NOT EXISTS character_details text NOT NULL DEFAULT '';

CREATE OR REPLACE FUNCTION tidalis.on_first_payment() RETURNS trigger
LANGUAGE plpgsql SET search_path TO tidalis, pg_catalog AS $$
DECLARE kind text;
BEGIN
  kind := CASE WHEN NEW.product='pass' THEN 'pass' WHEN NEW.product IN ('skin','special') THEN 'skin' END;
  IF kind IS NOT NULL THEN
    INSERT INTO outbox(id,type,payload) VALUES ('paid-'||kind||'-'||NEW.uid,'payment-role',json_build_object('uid',NEW.uid,'kind',kind)::text)
    ON CONFLICT(id) DO NOTHING;
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION tidalis.on_character_application() RETURNS trigger
LANGUAGE plpgsql SET search_path TO tidalis, pg_catalog AS $$
BEGIN
  INSERT INTO outbox(id,type,payload) VALUES ('character-'||NEW.id,'character',json_build_object('application',NEW.id)::text)
  ON CONFLICT(id) DO NOTHING;
  RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER character_submitted AFTER INSERT ON tidalis.applications
FOR EACH ROW EXECUTE FUNCTION tidalis.on_character_application();

DELETE FROM tidalis.outbox WHERE type='role' AND status='pending';
INSERT INTO tidalis.outbox(id,type,payload)
SELECT DISTINCT 'paid-'||kind||'-'||uid, 'payment-role', json_build_object('uid',uid,'kind',kind)::text
FROM (SELECT uid, CASE product WHEN 'pass' THEN 'pass' ELSE 'skin' END AS kind
      FROM tidalis.orders WHERE paid_at IS NOT NULL AND product IN ('pass','skin','special')) AS purchases
ON CONFLICT(id) DO NOTHING;
