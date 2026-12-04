import { ITEMS } from '@rp/core';

type Pair = { en: string; th: string };

export const CLASS_ROLE: Record<string, Pair> = {
  warrior: { en: 'High HP and attack. Good at close fights.', th: 'HP และพลังโจมตีสูง เหมาะกับการปะทะ' },
  mage: { en: 'Strong magic, low HP.', th: 'เวทแรง แต่ HP น้อย' },
  thief: { en: 'High speed. Can steal gold.', th: 'ความเร็วสูง ขโมยทองได้' },
  cleric: { en: 'Heals in battle. Balanced stats.', th: 'ฟื้น HP ระหว่างต่อสู้ ค่าสถานะสมดุล' },
  archer: { en: 'Accurate attacks. Can slow the enemy.', th: 'โจมตีแม่น ทำให้ศัตรูช้าลงได้' },
  knight: { en: 'Highest defence. Slow.', th: 'ป้องกันสูงสุด แต่ช้า' },
};

export const EVENT_PLAIN: Record<string, { title: Pair; text: Pair }> = {
  coinPurse: { title: { en: 'Lost Coin Purse', th: 'กระเป๋าเงินตกหล่น' }, text: { en: '+150G', th: 'ได้ 150G' } },
  fairySpring: { title: { en: 'Fairy Spring', th: 'น้ำพุนางฟ้า' }, text: { en: '+40 HP', th: 'ฟื้น 40 HP' } },
  wanderingTrainer: { title: { en: 'Wandering Trainer', th: 'ครูฝึกพเนจร' }, text: { en: '+25 EXP', th: 'ได้ 25 EXP' } },
  peddler: { title: { en: 'Peddler', th: 'พ่อค้าเร่' }, text: { en: 'Got a Berry Tonic', th: 'ได้น้ำเบอร์รี่ 1 ขวด' } },
  battleHymn: { title: { en: 'Battle Hymn', th: 'เพลงปลุกใจ' }, text: { en: 'AT up for 3 turns', th: 'AT เพิ่ม 3 เทิร์น' } },
  taxCollector: { title: { en: 'Tax Collector', th: 'คนเก็บภาษี' }, text: { en: 'Lost 15% of your gold', th: 'เสียทอง 15%' } },
  beeHive: { title: { en: 'Beehive', th: 'รังผึ้ง' }, text: { en: '-12 HP and poisoned for 2 turns', th: 'HP -12 และติดพิษ 2 เทิร์น' } },
  mudSlide: { title: { en: 'Mudslide', th: 'โคลนถล่ม' }, text: { en: 'Slowed for 2 turns', th: 'เชื่องช้า 2 เทิร์น' } },
  chickenRain: { title: { en: 'Chicken Rain', th: 'ไก่ตกจากฟ้า' }, text: { en: 'Everyone gets 50G', th: 'ทุกคนได้ 50G' } },
  portalMixup: { title: { en: 'Wonky Portal', th: 'ประตูมิติเพี้ยน' }, text: { en: 'Swapped places with a random rival', th: 'สลับที่กับคู่แข่งแบบสุ่ม' } },
  dancingMushroom: { title: { en: 'Glowing Mushrooms', th: 'เห็ดเรืองแสง' }, text: { en: '+15 HP, -20G', th: 'ฟื้น 15 HP เสีย 20G' } },
};

const STAT = { hp: 'HP', at: 'AT', df: 'DF', mg: 'MG', sp: 'SP' } as const;
const STATUS: Record<string, Pair> = { slow: { en: 'Slow', th: 'เชื่องช้า' }, poison: { en: 'Poison', th: 'ติดพิษ' } };

export function plainItem(id: string, th: boolean): string {
  const it = ITEMS[id];
  if (!it) return '';
  const L = (en: string, t: string) => (th ? t : en);
  const fx = it.effect as { type: string; amount?: number; status?: string; chance?: number } | undefined;
  if (it.kind === 'consumable') {
    if (fx?.type === 'heal') return L(`Restores ${fx.amount} HP`, `ฟื้น ${fx.amount} HP`);
    if (fx?.type === 'healFull') return L('Fully restores HP', 'ฟื้น HP จนเต็ม');
    if (fx?.type === 'cureStatus') return L('Cures ailments', 'รักษาอาการผิดปกติ');
  }
  const power = (it as { power?: number }).power;
  if (it.kind === 'offenseMagic') {
    const extra = fx?.type === 'status' && fx.status ? L(`, ${fx.chance}% ${STATUS[fx.status]?.en ?? fx.status}`, ` โอกาส ${fx.chance}% ${STATUS[fx.status]?.th ?? fx.status}`) : '';
    return L(`Attack spell, power ${power}`, `เวทโจมตี พลัง ${power}`) + extra;
  }
  if (it.kind === 'defenseMagic') return L(`Cuts magic damage by ${Math.round((power ?? 0) * 100)}%`, `ลดความเสียหายจากเวท ${Math.round((power ?? 0) * 100)}%`);
  const mods = (it as { mods?: Partial<Record<keyof typeof STAT, number>> }).mods ?? {};
  return (Object.keys(STAT) as (keyof typeof STAT)[])
    .filter((k) => mods[k])
    .map((k) => `${STAT[k]} ${mods[k]! > 0 ? '+' : ''}${mods[k]}`)
    .join(' · ');
}
