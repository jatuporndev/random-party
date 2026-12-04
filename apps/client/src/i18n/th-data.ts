export const TH_ITEMS: Record<string, { name: string; description: string }> = {
  bronzeSword: { name: 'ดาบสัมฤทธิ์', description: 'ไว้ใจได้ ทื่อนิดๆ และออกเขียวหน่อยๆ' },
  knightBlade: { name: 'ดาบอัศวิน', description: 'ขัดเงาทุกเช้า ไม่ว่าจะจำเป็นหรือไม่ก็ตาม' },
  emberSaber: { name: 'ดาบถ่านแดง', description: 'จับแล้วอุ่นๆ อุ่นมาก... โอ๊ย!' },
  stoneAxe: { name: 'ขวานหิน', description: 'ก้อนหินที่กลัวการผูกมัด เลยโดนมัดติดไม้ซะเลย' },
  oakStaff: { name: 'ไม้เท้าโอ๊ค', description: 'ยังมีใบไม้ติดอยู่ อาจจะยังโตไม่เสร็จ' },
  starStaff: { name: 'คทาดาวตก', description: 'ส่งเสียงฮัมเบาๆ ตอนกลางคืน' },
  rustyDagger: { name: 'มีดสั้นขึ้นสนิม', description: 'บาดทะยักก็นับเป็นสถานะผิดปกตินะ' },
  twinFangs: { name: 'เขี้ยวคู่', description: 'มีดสองเล่ม ข้อแก้ตัวสองเท่า' },
  woodenMace: { name: 'กระบองไม้', description: 'ไว้โน้มน้าวใจอย่างนุ่มนวลด้วยพลังศรัทธา' },
  shortBow: { name: 'ธนูสั้น', description: 'ธนูสั้น ยิงไกล ความมั่นใจปานกลาง' },
  galeBow: { name: 'ธนูวายุ', description: 'ลูกธนูไปถึงก่อนถูกยิงนิดนึง' },
  sunderblade: { name: 'ดาบผ่าฟ้า', description: 'หลอมจากดาวตกหนึ่งดวงกับบิลค่าเหล้าที่ยังไม่จ่าย' },
  woodenShield: { name: 'โล่ไม้', description: 'แถมเสี้ยนไม้ฟรี' },
  towerShield: { name: 'โล่หอคอย', description: 'ว่ากันตามจริงก็คือประตูบานนึง' },
  leatherVest: { name: 'เสื้อหนัง', description: 'กลิ่นการผจญภัย (และกลิ่นวัว)' },
  apprenticeRobe: { name: 'ชุดคลุมเด็กฝึก', description: 'มาพร้อมหมวกแหลม (ขายแยก)' },
  chainmail: { name: 'เสื้อเกราะโซ่', description: 'ดังกรุ๊งกริ๊งอย่างน่าเกรงขาม' },
  mysticRobe: { name: 'ชุดคลุมลึกลับ', description: 'ปักอักษรรูนที่ส่วนใหญ่แปลว่า "ชุดสวยจัง"' },
  plateArmor: { name: 'เกราะเหล็กเต็มตัว', description: 'ใส่แล้วจะเกาจมูกไม่ได้อีกเลย' },
  luckyCharm: { name: 'ใบโคลเวอร์นำโชค', description: 'มีสี่แฉก แต่แฉกนึงแปะกาวเอา' },
  powerRing: { name: 'แหวนพลัง', description: 'ทำให้กำปั้นรู้สึกว่าตัวเองสำคัญ' },
  heartAmulet: { name: 'เครื่องรางหัวใจ', description: 'เต้นไปพร้อมหัวใจคุณ น่าขนลุกแต่ดีต่อสุขภาพ' },
  potion: { name: 'น้ำเบอร์รี่', description: 'ฟื้นฟู 25 HP รสชาติเหมือนแยม' },
  hiPotion: { name: 'น้ำยาราชวัง', description: 'ฟื้นฟู 80 HP ดื่มแล้วต้องกระดกนิ้วก้อย' },
  elixir: { name: 'น้ำค้างฟีนิกซ์', description: 'ฟื้นฟู HP จนเต็ม' },
  antidote: { name: 'ใบมินต์', description: 'รักษาอาการผิดปกติ และกลิ่นปากด้วย' },
  spark: { name: 'ประกายไฟ', description: 'เวทโจมตี พลังเวท 0.85' },
  fireball: { name: 'ลูกไฟ', description: 'เวทโจมตี พลังเวท 1.4 ระวังคิ้วไหม้' },
  frostLance: { name: 'หอกน้ำแข็ง', description: 'เวทโจมตี พลังเวท 1.8 มีโอกาส 30% ทำให้เชื่องช้า' },
  ward: { name: 'ม่านพิทักษ์', description: 'เวทป้องกัน: ลดความเสียหายจากเวท 30% เสมอ' },
  mirrorVeil: { name: 'ม่านกระจก', description: 'เวทป้องกัน: ลดความเสียหายจากเวท 50% เสมอ' },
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

export const TH_CLASSES: Record<string, { name: string; tagline: string }> = {
  warrior: { name: 'นักรบ', tagline: 'ตีแรง และรับแรงได้มากกว่า' },
  mage: { name: 'จอมเวท', tagline: 'บอบบาง ปราดเปรื่อง และไฟลุกนิดหน่อย' },
  thief: { name: 'จอมโจร', tagline: 'มือไว เท้าไวกว่า ไม่เสียใจอะไรทั้งนั้น' },
  cleric: { name: 'นักบวช', tagline: 'รักษาเพื่อนได้ แต่บนกระดานนี้ไม่มีเพื่อนเลย' },
  archer: { name: 'นักธนู', tagline: 'ไม่เคยยิงพลาด... เอ่อ แทบไม่เคย' },
  knight: { name: 'อัศวิน', tagline: 'ป้อมปราการเดินได้ ผู้ถือเกียรติเป็นที่ตั้ง' },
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

export const TH_EVENTS: Record<string, { title: string; text: string }> = {
  coinPurse: { title: 'กระเป๋าเงินหล่นหาย', text: 'คุณเจอกระเป๋าเงินติดป้ายว่า "ไม่ใช่ของคุณแน่นอน" ใครเจอก่อนได้ก่อน!' },
  fairySpring: { title: 'น้ำพุนางฟ้า', text: 'นางฟ้าตัวจิ๋วสาดน้ำวิบวับใส่คุณ รู้สึกสดชื่นสุดๆ!' },
  wanderingTrainer: { title: 'ครูฝึกพเนจร', text: 'ฤๅษีกล้ามโตสั่งให้คุณวิดพื้น 400 ครั้ง' },
  peddler: { title: 'พ่อค้าใจบุญ', text: 'พ่อค้าเร่ยัดน้ำยาใส่มือคุณแล้ววิ่งหนีไป น่าสงสัย แต่ฟรีนะ' },
  battleHymn: { title: 'บทเพลงแห่งศึก', text: 'กวีร้องเพลงยกย่องวีรกรรมของคุณ ซึ่งส่วนใหญ่แต่งขึ้นเอง AT เพิ่ม!' },
  taxCollector: { title: 'คนเก็บภาษี', text: 'ก็อบลินใส่หมวกจิ๋วมาเก็บ "ค่าผ่านทาง" มีตราประทับด้วย คงถูกกฎหมายแหละ' },
  beeHive: { title: 'วิกฤตผึ้ง', text: 'คุณเหยียบรังผึ้งเข้า เหล่าผึ้งยื่นเรื่องร้องเรียนแล้ว' },
  mudSlide: { title: 'โคลนถล่ม', text: 'คุณลื่นลงไปในโคลนลึกถึงเข่า รองเท้าคู่นี้จะไม่มีวันเหมือนเดิม' },
  chickenRain: { title: 'ฝนตกเป็นไก่', text: 'ไก่ร่วงลงมาจากฟ้า ทุกคนงงไปหมด มีคนเก็บไข่ไปขาย' },
  portalMixup: { title: 'ประตูมิติเบี้ยว', text: 'พ่อมดจามกลางคาถาวาร์ป คุณสลับที่กับคู่แข่งแบบสุ่ม!' },
  dancingMushroom: { title: 'ดิสโก้เห็ด', text: 'เห็ดเรืองแสงจัดปาร์ตี้เต้นรำ คุณเต้นยันเช้า คุ้มสุดๆ' },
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
