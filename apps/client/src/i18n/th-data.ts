export const TH_ITEMS: Record<string, { name: string }> = {
  bronzeSword: { name: 'ดาบสัมฤทธิ์' },
  knightBlade: { name: 'ดาบอัศวิน' },
  emberSaber: { name: 'ดาบถ่านแดง' },
  stoneAxe: { name: 'ขวานหิน' },
  oakStaff: { name: 'ไม้เท้าโอ๊ค' },
  starStaff: { name: 'คทาดาวตก' },
  rustyDagger: { name: 'มีดสั้นขึ้นสนิม' },
  twinFangs: { name: 'เขี้ยวคู่' },
  woodenMace: { name: 'กระบองไม้' },
  shortBow: { name: 'ธนูสั้น' },
  galeBow: { name: 'ธนูวายุ' },
  sunderblade: { name: 'ดาบผ่าฟ้า' },
  woodenShield: { name: 'โล่ไม้' },
  towerShield: { name: 'โล่หอคอย' },
  leatherVest: { name: 'เสื้อหนัง' },
  apprenticeRobe: { name: 'ชุดคลุมเด็กฝึก' },
  chainmail: { name: 'เสื้อเกราะโซ่' },
  mysticRobe: { name: 'ชุดคลุมลึกลับ' },
  plateArmor: { name: 'เกราะเหล็กเต็มตัว' },
  luckyCharm: { name: 'ใบโคลเวอร์นำโชค' },
  powerRing: { name: 'แหวนพลัง' },
  heartAmulet: { name: 'เครื่องรางหัวใจ' },
  potion: { name: 'น้ำเบอร์รี่' },
  hiPotion: { name: 'น้ำยาราชวัง' },
  elixir: { name: 'น้ำค้างฟีนิกซ์' },
  antidote: { name: 'ใบมินต์' },
  spark: { name: 'ประกายไฟ' },
  fireball: { name: 'ลูกไฟ' },
  frostLance: { name: 'หอกน้ำแข็ง' },
  ward: { name: 'ม่านพิทักษ์' },
  mirrorVeil: { name: 'ม่านกระจก' },
};

export const TH_MONSTERS: Record<string, string> = {
  jellop: 'เจลล็อป',
  magmallow: 'มาร์ชแมกม่า',
  snaggle: 'ก็อบลินฟันเหยิน',
  hobgrunt: 'หัวหน้าฮ็อบกรันต์',
  rattlebones: 'โครงกระดูกกุกกัก',
  grimwolf: 'หมาป่าเขี้ยวตะไคร่',
  frostfang: 'จ่าฝูงเขี้ยวน้ำแข็ง',
  bramblebear: 'หมีพุ่มหนาม',
  batling: 'ค้างคาวสนธยา',
  harpeek: 'ฮาร์ปีก',
  cindersprite: 'ภูตถ่านไฟ',
  glacielle: 'กลาเซียล',
  mushwizard: 'ฤๅษีเห็ด',
  mimicrate: 'หีบมิมิก',
  ironshell: 'ยามเกราะเหล็ก',
  goldhopper: 'กระต่ายทองคำ',
  cragmaw: 'แคร็กมอว์ จอมตะกละแห่งขุนเขา',
};

export const TH_SKILLS: Record<string, { name: string; description: string }> = {
  cleave: { name: 'ฟันกระหน่ำ', description: 'เหวี่ยงสุดแรง 1.6 เท่าของ AT สำเร็จ 85% ป้องกันไม่ได้' },
  arcaneBurst: { name: 'ระเบิดเวทมนตร์', description: 'เวทดิบแรง 1.8 เท่าของ MG ทะลุม่านป้องกัน สำเร็จ 90%' },
  pickpocket: { name: 'ล้วงกระเป๋า', description: 'มีโอกาส 75% ฉกทอง 25% ของเป้าหมาย' },
  sanctuary: { name: 'แดนศักดิ์สิทธิ์', description: 'ฟื้นฟู HP 35% ของค่าสูงสุด และรักษาอาการผิดปกติ' },
  pinningShot: { name: 'ศรตรึงร่าง', description: 'โอกาส 80%: ยิงแรง 1.0 เท่าของ AT และทำให้เป้าหมายเชื่องช้า' },
  bulwark: { name: 'กำแพงเหล็ก', description: 'เพิ่ม DF 50% เป็นเวลา 3 รอบปะทะ' },
  ooze: { name: 'เมือกหนึบ', description: 'มีโอกาส 75% พ่นเมือกใส่ ทำให้เป้าหมายเชื่องช้า' },
  venomBite: { name: 'กัดพิษ', description: 'โอกาส 70%: กัดแรง 0.8 เท่าของ AT และทำให้ติดพิษ' },
  lullaby: { name: 'เพลงกล่อมนอน', description: 'มีโอกาส 55% ทำให้เป้าหมายหลับ' },
  boneRattle: { name: 'เขย่ากระดูก', description: 'เพิ่ม AT ตัวเอง 50% เป็นเวลา 3 รอบปะทะ' },
  lifeLeech: { name: 'ดูดพลังชีวิต', description: 'ดูด HP แรง 1.2 เท่าของ MG' },
  sealGlare: { name: 'จ้องผนึก', description: 'มีโอกาส 70% ผนึกเป้าหมาย (ใช้เวทและสกิลไม่ได้)' },
  quake: { name: 'กระทืบธรณี', description: 'โอกาส 80%: ทุบแรง 1.5 เท่าของ AT ไม่สน DF' },
};

export const TH_CLASSES: Record<string, { name: string }> = {
  warrior: { name: 'นักรบ' },
  mage: { name: 'จอมเวท' },
  thief: { name: 'จอมโจร' },
  cleric: { name: 'นักบวช' },
  archer: { name: 'นักธนู' },
  knight: { name: 'อัศวิน' },
};

export const TH_TOWNS: Record<string, string> = {
  castle: 'ปราสาทโคลเวอร์ฮาร์ต',
  meadowbrook: 'หมู่บ้านเมโดว์บรุก',
  thornwick: 'เมืองธอร์นวิก',
  frostholm: 'เมืองฟรอสต์โฮล์ม',
  sunspire: 'ตลาดซันสไปร์',
};

export const TH_PLACES: Record<string, string> = {
  'The Cloverhart Isles': 'หมู่เกาะโคลเวอร์ฮาร์ต',
  "Cragmaw's Caldera": 'ปล่องภูเขาไฟแคร็กมอว์',
};

export const TH_RESCUERS: Record<string, string> = {
  Cherubs: 'เหล่าเทวดาน้อย',
  Demons: 'เหล่าปีศาจ',
  'the Grim Reaper': 'ยมทูต',
};

export const TH_STATUS: Record<string, string> = {
  poison: 'ติดพิษ',
  sleep: 'หลับปุ๋ย',
  seal: 'ถูกผนึก',
  stun: 'มึนงง',
  atkUp: 'AT เพิ่ม',
  defUp: 'DF เพิ่ม',
  slow: 'เชื่องช้า',
};

export const TH_REGIONS: Record<string, string> = {
  grassland: 'ทุ่งหญ้า',
  forest: 'ป่าไม้',
  mountain: 'ภูเขา',
  desert: 'ทะเลทราย',
  snow: 'ดินแดนหิมะ',
  volcano: 'ภูเขาไฟ',
};
