import { CLASSES, EVENTS, ITEMS, MAPS, MONSTERS, SKILLS, STATUS_LABEL, TOWNS } from '@rp/core';
import {
  TH_CLASSES,
  TH_ITEMS,
  TH_MONSTERS,
  TH_PLACES,
  TH_RESCUERS,
  TH_SKILLS,
  TH_STATUS,
  TH_TOWNS,
} from './th-data';
import { EVENT_PLAIN } from './plain';

const NAMES = new Map<string, string>();

const put = (en: string | undefined, th: string | undefined) => {
  if (en && th && !NAMES.has(en)) NAMES.set(en, th);
};

for (const [id, d] of Object.entries(ITEMS)) put(d.name, TH_ITEMS[id]?.name);
for (const [id, d] of Object.entries(MONSTERS)) put(d.name, TH_MONSTERS[id]);
for (const [id, d] of Object.entries(SKILLS)) put(d.name, TH_SKILLS[id]?.name);
for (const [id, d] of Object.entries(CLASSES)) put(d.name, TH_CLASSES[id]?.name);
for (const [id, d] of Object.entries(TOWNS)) put(d.name, TH_TOWNS[id]);
for (const [id, label] of Object.entries(STATUS_LABEL)) put(label, TH_STATUS[id]);
for (const [en, th] of Object.entries(TH_PLACES)) put(en, th);
for (const [en, th] of Object.entries(TH_RESCUERS)) put(en, th);
for (const map of Object.values(MAPS)) {
  put(map.name, TH_PLACES[map.name]);
  for (const sp of Object.values(map.spaces)) if (sp.name) put(sp.name, sp.ref && TH_TOWNS[sp.ref] ? TH_TOWNS[sp.ref] : TH_PLACES[sp.name]);
}

const EVENT_LINES = new Map<string, string>();
const EVENT_LINES_EN = new Map<string, string>();
for (const e of EVENTS) {
  const p = EVENT_PLAIN[e.id];
  if (!p) continue;
  EVENT_LINES.set(`${e.title}: ${e.text}`, `${p.title.th}: ${p.text.th}`);
  EVENT_LINES_EN.set(`${e.title}: ${e.text}`, `${p.title.en}: ${p.text.en}`);
}

export function plainEventLine(s: string): string {
  for (const [k, v] of EVENT_LINES_EN) if (s.includes(k)) return s.replace(k, v);
  return s;
}

export function thName(s: string): string {
  const hit = NAMES.get(s);
  if (hit) return hit;
  const player = /^Player (\d+)$/.exec(s);
  if (player) return `ผู้เล่น ${player[1]}`;
  return s;
}

const thList = (s: string) => s.split(', ').map(thName).join(', ');

type Rule = [RegExp, (m: RegExpMatchArray) => string];

const RULES: Rule[] = [
  [/^Welcome to (.+)! (\d+) rounds\. Richest adventurer wins\.$/, (m) => `ยินดีต้อนรับสู่${thName(m[1])}! เล่นทั้งหมด ${m[2]} รอบ นักผจญภัยที่รวยที่สุดเป็นผู้ชนะ`],
  [/^— Round (\d+) of (\d+) —$/, (m) => `— รอบที่ ${m[1]} จาก ${m[2]} —`],
  [/^The adventure is over! (.+) wins with a net worth of (\d+)G!$/, (m) => `การผจญภัยจบลงแล้ว! ${m[1].split(' & ').map(thName).join(' & ')} ชนะด้วยทรัพย์สินรวม ${m[2]}G!`],
  [/^The battle at a standstill! It continues next turn\.$/, () => 'การต่อสู้ยังไม่จบ! สู้กันต่อในเทิร์นหน้า'],
  [/^Counter only punishes a Strike: extra damage taken!$/, () => 'สวนกลับได้ผลกับฟาดแรงเท่านั้น: โดนดาเมจเพิ่ม!'],
  [/^Counter is useless against magic!$/, () => 'สวนกลับใช้กับเวทมนตร์ไม่ได้ผล!'],
  [/^\.\.\.but it failed!$/, () => '...แต่ล้มเหลว!'],
  [/^The king rewards (.+) with a (\d+)G bounty for slaying (.+)!$/, (m) => `พระราชาประทานรางวัล ${m[2]}G ให้ ${thName(m[1])} ที่ปราบ ${thName(m[3])} ได้!`],
  [/^A wild (.+) appears!$/, (m) => `${thName(m[1])} ปรากฏตัวขึ้น!`],
  [/^A (.+) jumps out of the bushes!$/, (m) => `${thName(m[1])} กระโดดออกมาจากพุ่มไม้!`],
  [/^(.+) drew the FIRST card!$/, (m) => `${thName(m[1])} จั่วได้ไพ่ใบแรก!`],
  [/^(.+) dealt (\d+) damage\.$/, (m) => `${thName(m[1])} สร้างความเสียหาย ${m[2]}!`],
  [/^(.+) took (\d+) damage\.$/, (m) => `${thName(m[1])} โดนสวนกลับ ${m[2]} ดาเมจ!`],
  [/^(.+) rolled a (\d+)\.$/, (m) => `${thName(m[1])} ทอยได้ ${m[2]}`],
  [/^(.+) challenges (.+)!$/, (m) => `${thName(m[1])} ท้าดวล ${thName(m[2])}!`],
  [/^(.+) bought (.+)\.$/, (m) => `${thName(m[1])} ซื้อ ${thName(m[2])}`],
  [/^(.+) sold (.+) for (\d+)G\.$/, (m) => `${thName(m[1])} ขาย ${thName(m[2])} ได้ ${m[3]}G`],
  [/^(.+) rested at the inn(?: for (\d+)G)?\. HP fully restored!$/, (m) => `${thName(m[1])} พักที่โรงเตี๊ยม${m[2] ? ` (${m[2]}G)` : ''} HP ฟื้นฟูจนเต็ม!`],
  [/^(.+) is still recovering and skips this turn\.$/, (m) => `${thName(m[1])} ยังพักฟื้นอยู่ ข้ามเทิร์นนี้ไปก่อน`],
  [/^(.+) takes (\d+) poison damage\.$/, (m) => `${thName(m[1])} โดนพิษเล่นงาน ${m[2]} ดาเมจ`],
  [/^(.+)'s battle against (.+) resumes!$/, (m) => `ศึกระหว่าง ${thName(m[1])} กับ ${thName(m[2])} เริ่มต่อแล้ว!`],
  [/^(.+) arrives at (.+)\.$/, (m) => `${thName(m[1])} มาถึง${thName(m[2])}`],
  [/^(.+) awakens!$/, (m) => `${thName(m[1])} ตื่นขึ้นแล้ว!`],
  [/^(.+) opened a chest: (\d+)G!$/, (m) => `${thName(m[1])} เปิดหีบสมบัติ ได้ ${m[2]}G!`],
  [/^(.+) opened a chest: (.+)!$/, (m) => `${thName(m[1])} เปิดหีบสมบัติ ได้ ${thName(m[2])}!`],
  [/^(.+) stepped on a spike trap! -(\d+) HP$/, (m) => `${thName(m[1])} เหยียบกับดักหนาม! -${m[2]} HP`],
  [/^(.+) triggered a poison dart trap!$/, (m) => `${thName(m[1])} โดนกับดักลูกดอกพิษ!`],
  [/^(.+) takes in the scenery\. Nothing happens\.$/, (m) => `${thName(m[1])} ชมวิวเพลินๆ ไม่มีอะไรเกิดขึ้น`],
  [/^(.+) lost (\d+)G\.$/, (m) => `${thName(m[1])} เสียเงิน ${m[2]}G`],
  [/^(.+) gained (\d+)G\.$/, (m) => `${thName(m[1])} ได้เงิน ${m[2]}G`],
  [/^(.+) reached level (\d+)!$/, (m) => `${thName(m[1])} เลเวลอัปเป็นเลเวล ${m[2]}!`],
  [/^(.+) and (.+) swapped places!$/, (m) => `${thName(m[1])} กับ ${thName(m[2])} สลับที่กัน!`],
  [/^(.+) defeated (.+)! \+(\d+) EXP, \+(\d+)G(?:, found (.+))?\.$/, (m) => `${thName(m[1])} ปราบ ${thName(m[2])} ได้! +${m[3]} EXP, +${m[4]}G${m[5] ? ` ได้ของ: ${thList(m[5])}` : ''}`],
  [/^(.+) was defeated by (.+)! (.+) carry them back to the castle \(-(\d+)G\)\.$/, (m) => `${thName(m[1])} พ่ายแพ้ให้ ${thName(m[2])}! ${thName(m[3])}หามกลับไปที่ปราสาท (-${m[4]}G)`],
  [/^(.+) defeated (.+)!$/, (m) => `${thName(m[1])} เอาชนะ ${thName(m[2])}!`],
  [/^(.+) gave up to (.+)!$/, (m) => `${thName(m[1])} ยอมแพ้ให้ ${thName(m[2])}!`],
  [/^(.+) gave up!$/, (m) => `${thName(m[1])} ยอมแพ้!`],
  [/^(.+) ran away(?:, dropping (.+))?\.$/, (m) => `${thName(m[1])} หนีไปแล้ว${m[2] ? ` ทำ ${thName(m[2])} หล่นไว้` : ''}`],
  [/^(.+) fled from (.+), dropping (\d+)G on the way\.$/, (m) => `${thName(m[1])} หนีจาก ${thName(m[2])} ทำเงินหล่นระหว่างทาง ${m[3]}G`],
  [/^(.+) robbed (\d+)G from (.+)!$/, (m) => `${thName(m[1])} ปล้น ${m[2]}G จาก ${thName(m[3])}!`],
  [/^(.+) took (.+) from (.+)!$/, (m) => `${thName(m[1])} ยึด ${thList(m[2])} จาก ${thName(m[3])}!`],
  [/^(.+) took (.+)'s (.+)!$/, (m) => `${thName(m[1])} ยึด ${thName(m[3])} ของ ${thName(m[2])}!`],
  [/^(.+) had no equipment to take\.$/, (m) => `${thName(m[1])} ไม่มีอุปกรณ์ให้ยึดเลย`],
  [/^(.+) had nothing in their bag\.$/, (m) => `${thName(m[1])} ไม่มีอะไรในกระเป๋าเลย`],
  [/^(.+) forgave (.+)\. How noble!$/, (m) => `${thName(m[1])} ให้อภัย ${thName(m[2])} ช่างใจกว้างจริงๆ!`],
  [/^(.+) pocketed (\d+)G!$/, (m) => `${thName(m[1])} ฉกเงินไปได้ ${m[2]}G!`],
  [/^(.+) prepared (.+)\.$/, (m) => `${thName(m[1])} เตรียม ${thName(m[2])} พร้อมใช้`],
  [/^(.+) used (.+) and recovered (\d+) HP\.$/, (m) => `${thName(m[1])} ใช้ ${thName(m[2])} ฟื้นฟู ${m[3]} HP`],
  [/^(.+) used (.+)\. Ailments cured!$/, (m) => `${thName(m[1])} ใช้ ${thName(m[2])} หายจากอาการผิดปกติแล้ว!`],
  [/^(.+) used (.+)!$/, (m) => `${thName(m[1])} ใช้ ${thName(m[2])}!`],
  [/^(.+) equipped (.+)\.$/, (m) => `${thName(m[1])} สวมใส่ ${thName(m[2])}`],
  [/^(.+) dodged! \((\d+)% to hit\)$/, (m) => `${thName(m[1])} หลบได้! (โอกาสโดน ${m[2]}%)`],
  [/^(.+) dodged the Strike! \((\d+)% to hit\)$/, (m) => `${thName(m[1])} หลบฟาดแรงได้! (โอกาสโดน ${m[2]}%)`],
  [/^(.+) COUNTERED the Strike!$/, (m) => `${thName(m[1])} สวนกลับฟาดแรง!`],
  [/^(.+)'s defensive magic softened the spell\.$/, (m) => `เวทป้องกันของ ${thName(m[1])} ช่วยลดความแรงของเวทลง`],
  [/^(.+) fumbled\.$/, (m) => `${thName(m[1])} ทำพลาดซะงั้น`],
  [/^(.+) is unable to move!$/, (m) => `${thName(m[1])} ขยับตัวไม่ได้!`],
  [/^(.+): (.+)!$/, (m) => (NAMES.has(m[2]) ? `${thName(m[1])}: ${thName(m[2])}!` : m[0])],
];

export function translateLog(text: string): string {
  const ev = EVENT_LINES.get(text);
  if (ev) return ev;
  for (const [re, fn] of RULES) {
    const m = text.match(re);
    if (m) {
      const out = fn(m);
      if (out !== text) return out;
    }
  }
  return text;
}
