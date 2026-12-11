CREATE TABLE IF NOT EXISTS tidalis.homepage_sections (
  id text PRIMARY KEY CHECK (id IN ('hero','project')),
  title text NOT NULL,
  body text NOT NULL,
  revision integer NOT NULL DEFAULT 1
);
INSERT INTO tidalis.homepage_sections(id,title,body) VALUES
  ('hero','คณะบุคคลไทดาลิส','เราสร้างโลกให้ผู้เล่นได้สวมบทเป็นตัวละคร และเขียนเรื่องราวของตัวเองใน Minecraft'),
  ('project','Tidalis RP','สร้างตัวละคร เข้าร่วมชุมชน และใช้ชีวิตผ่านเรื่องราวของแต่ละซีซัน')
ON CONFLICT(id) DO NOTHING;
