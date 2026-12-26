/**
 * @module i18n/index
 * @purpose Cung cấp tra cứu bản dịch an toàn cho hai locale vi/en.
 * @owns t, TRANSLATIONS.
 * @depends i18n/types, i18n/vi, i18n/en, core/assert
 *
 * @invariants Hai bảng dịch có tập khóa bằng nhau.
 * @failureModes Khóa dịch bị thiếu sẽ ném lỗi trong dev và dùng tiếng Anh dự phòng ở production.
 * @pre key thuộc TranslationKey.
 * @post Trả về chuỗi của locale được chọn.
 * @expectedState Mọi key được khai báo có bản dịch ở cả hai locale.
 */
import { assertInvariant } from '../core/assert';
import { en } from './en';
import { vi } from './vi';
import type { Locale, TranslationKey, TranslationTable } from './types';

export type { Locale, TranslationKey } from './types';
export const TRANSLATIONS: Readonly<Record<Locale, TranslationTable>> = { vi, en };
let activeLocale: Locale = 'vi';
const vietnameseCopy: Readonly<Record<string, string>> = {
  'Missions and difficulty': 'Nhiệm vụ và độ khó', 'Previous plane': 'Máy bay trước', 'Next plane': 'Máy bay tiếp',
  'Choose a special weapon': 'Chọn vũ khí đặc biệt', 'Mission board': 'Bảng nhiệm vụ', 'Select a mission': 'Chọn nhiệm vụ',
  'FLIGHT ORDERS': 'LỆNH XUẤT KÍCH', 'DIFFICULTY': 'ĐỘ KHÓ', 'FLIGHT KIT': 'BỘ TRANG BỊ BAY',
  'BACK TO HANGAR': 'VỀ CĂN CỨ', 'Back to hangar': 'Về căn cứ', 'Try gun upgrades (U)': 'Thử nâng cấp súng (U)',
  'Cycle sky and lighting (V)': 'Đổi bầu trời và ánh sáng (V)', 'Cycle sky and lighting': 'Đổi bầu trời và ánh sáng',
  'Toggle audio (M)': 'Bật/tắt âm thanh (M)', 'Mute': 'Tắt tiếng', 'Enable sound': 'Bật âm thanh', 'Fullscreen': 'Toàn màn hình',
  'Fly': 'Bay', 'Special': 'Đặc biệt', 'Switch': 'Đổi vũ khí', 'Pursue': 'Bám đuổi', 'Roll': 'Lộn cánh', 'Boost': 'Tăng tốc',
  'Pause': 'Tạm dừng', 'Drag to fly': 'Kéo để điều khiển bay', 'Test fire': 'Bắn thử', 'Fire': 'Bắn',
  'FIRE': 'BẮN', 'ROCKET': 'TÊN LỬA', 'SWAP': 'ĐỔI', 'PURSUE': 'BÁM ĐUỔI', 'ROLL': 'LỘN CÁNH', 'BOOST': 'TĂNG TỐC',
  'Sensitivity': 'Độ nhạy', 'Soft': 'Nhẹ', 'Balanced': 'Cân bằng', 'Quick': 'Nhanh',
  'GUN RANGE': 'TRƯỜNG BẮN', 'TEST FIRE': 'BẮN THỬ', 'INSTALL & FLY': 'LẮP VÀ BAY', 'CHOOSE AMMO': 'CHỌN ĐẠN',
  'UPGRADE YOUR GUN': 'NÂNG CẤP SÚNG', 'Time': 'Thời gian', 'Kills': 'Hạ gục',
  'Score': 'Điểm', 'Best': 'Kỷ lục', 'BEST': 'KỶ LỤC', 'NO WINS YET': 'CHƯA CÓ CHIẾN THẮNG', 'WINS': 'TRẬN THẮNG',
  'NEXT': 'TIẾP THEO', 'ALL KITS OPEN': 'ĐÃ MỞ MỌI BỘ TRANG BỊ', 'SESSION ONLY': 'CHỈ LƯU PHIÊN NÀY',
  'RELEASE': 'NHẢ', 'TAKE OFF': 'CẤT CÁNH', 'MISSIONS': 'NHIỆM VỤ', 'MISSION': 'NHIỆM VỤ', 'RETURN TO HANGAR': 'VỀ CĂN CỨ', 'Choose a gun mod after sector one and an ammo mod after sector two.': 'Chọn nâng cấp súng sau khu vực đầu và nâng cấp đạn sau khu vực thứ hai.',
  'Twin rattlers': 'Súng đôi liên thanh', 'Six-barrel gatling': 'Súng Gatling sáu nòng', 'Twin cannons': 'Pháo đôi',
  'FIGHTER': 'TIÊM KÍCH', 'INTERCEPTOR': 'ĐÁNH CHẶN', 'HEAVY': 'HẠNG NẶNG',
  'LEFT WING DAMAGED': 'CÁNH TRÁI BỊ HƯ HẠI', 'RIGHT WING DAMAGED': 'CÁNH PHẢI BỊ HƯ HẠI',
  'FUEL TANK DOWN': 'BÌNH NHIÊN LIỆU BỊ PHÁ', 'OUTPOST WRECKED': 'TIỀN ĐỒN BỊ PHÁ HỦY',
  '6 GUIDED ROCKETS': '6 TÊN LỬA DẪN ĐƯỜNG', 'CHAIN STUN  /  340 M': 'CHOÁNG DÂY CHUYỀN  /  340 M',
  'BURN CONE  /  130 M': 'NÓN LỬA  /  130 M', 'REEL IN  /  360 M': 'KÉO MỤC TIÊU  /  360 M',
  'CHAIN HIT': 'ĐÁNH TRÚNG LIÊN HOÀN', 'REELED IN  /  FIRE!': 'KÉO ĐÃ TRÚNG  /  BẮN!',
  'MAGNETIC OVERLOAD': 'QUÁ TẢI TỪ TRƯỜNG', 'AIM WITHIN': 'NGẮM TRONG PHẠM VI',
  'LOCKS': 'MỤC TIÊU KHÓA', 'BACK IN THE FIGHT': 'QUAY LẠI CHIẾN ĐẤU',
  'COOLING GUNS': 'ĐANG LÀM MÁT SÚNG', 'LEFT': 'TRÁI', 'RIGHT': 'PHẢI',
  'CHAIN LIGHTNING': 'SÉT LIÊN HOÀN', '4TH VOLLEY BLAST': 'ĐẠN NỔ MỖI LOẠT THỨ 4',
  'FULL PURSUIT': 'BÁM ĐUỔI LIÊN TỤC', 'LIGHT FIRE': 'HỎA LỰC NHẸ', 'STANDARD FLIGHT KIT': 'BỘ BAY TIÊU CHUẨN',
  'Boost recharges 40% faster': 'Tăng tốc hồi nhanh hơn 40%', 'Roll cooldown reduced by 25%': 'Giảm hồi chiêu lộn cánh 25%',
  'Special weapons reload 18% faster': 'Vũ khí đặc biệt nạp nhanh hơn 18%',
  'Break the patrol, silence the flak and tear Dreadjaw apart.': 'Đánh tan đội tuần tra, phá ổ phòng không và hạ gục Dreadjaw.',
  'Fly through 12 gold gates. Each gate adds time. Boost on the straights.': 'Bay xuyên 12 cổng vàng. Mỗi cổng cộng thêm thời gian. Tăng tốc trên đoạn thẳng.',
  'Protect the blue freighter. Shoot the bombers marked with a red diamond.': 'Bảo vệ tàu hàng xanh. Bắn hạ oanh tạc cơ được đánh dấu hình thoi đỏ.',
  'Shoot the linked escorts to drop each ace’s shield, then hunt the leader.': 'Hạ các máy bay hộ tống liên kết để phá khiên từng át chủ bài, rồi truy đuổi thủ lĩnh.',
  'Full pursuit  /  Light fire  /  ×0.75': 'Bám đuổi liên tục  /  Hỏa lực nhẹ  /  ×0,75',
  '4s pursuit  /  3 planes  /  ×1.0': 'Bám đuổi 4 giây  /  3 máy bay  /  ×1,0',
  '2.5s pursuit  /  2 planes  /  ×1.5': 'Bám đuổi 2,5 giây  /  2 máy bay  /  ×1,5',
  'Standard flight kit': 'Bộ trang bị bay tiêu chuẩn',
  '25% faster bullets': 'Đạn bay nhanh hơn 25%', '18% slower fire rate': 'Tốc độ bắn chậm hơn 18%',
  '20% less heat per shot': 'Mỗi phát bắn giảm 20% nhiệt', 'Best in short bursts': 'Hiệu quả khi bắn loạt ngắn',
  'Half damage per pellet': 'Mỗi viên gây nửa sát thương', 'Side shots reach 210 m': 'Đạn bên đạt tầm 210 m',
  '65% to a second target': '65% lan sang mục tiêu thứ hai', 'Arcs up to 165 m': 'Lan sét tối đa 165 m',
  '2.6× direct hit damage': 'Sát thương trúng trực tiếp ×2,6', 'Splash within 88 m': 'Sát thương lan trong 88 m',
  '15% more damage': 'Tăng 15% sát thương', 'Longer bursts': 'Bắn loạt lâu hơn',
  'BRASS BAY  /  TEST ONLY': 'BRASS BAY  /  CHỈ THỬ NGHIỆM',
  'Choose a special weapon  /  Drag to fly': 'Chọn vũ khí đặc biệt  /  Kéo để bay',
  'PURSUE tracks the target  /  SWAP changes weapons': 'BÁM ĐUỔI theo mục tiêu  /  ĐỔI để đổi vũ khí',
  'Roll to dodge fire': 'Lộn cánh để né đạn', 'Wheel click to roll   /   Hold wheel to boost': 'Nhấn con lăn để lộn cánh  /  Giữ con lăn để tăng tốc',
  'CHAIN HIT   ×': 'ĐÁNH TRÚNG LIÊN HOÀN   ×', 'AIM WITHIN ': 'NGẮM TRONG PHẠM VI ',
  'GATE  /  +': 'CỔNG  /  +', 'CARGO HIT  /  ': 'TÀU HÀNG TRÚNG ĐẠN  /  ',
  'BOMBERS INBOUND': 'OANH TẠC CƠ ĐANG TỚI', 'SHIELD DOWN  /  ': 'KHIÊN ĐÃ HẠ  /  ',
  'BACKUP ESCORT  /  SHIELD UP': 'CHI VIỆN HỘ TỐNG  /  KHIÊN ĐÃ BẬT',
  'FLAK REINFORCEMENTS': 'CHI VIỆN PHÒNG KHÔNG', 'SECTOR CLEAR': 'KHU VỰC ĐÃ DỌN SẠCH',
  'TAKE CONTROL': 'GIÀNH QUYỀN ĐIỀU KHIỂN', 'FLARES  /  SWITCH TO GUNS': 'MỒI BẪY NHIỆT  /  ĐỔI SANG SÚNG',
  'WAVE ': 'ĐỢT ', ' INBOUND': ' ĐANG TỚI', 'GATE  /  ': 'CỔNG  /  ',
  'FIRE RATE': 'TỐC ĐỘ BẮN', 'DAMAGE': 'SÁT THƯƠNG',
  'AUTO SKY': 'BẦU TRỜI TỰ ĐỘNG', 'SUNSET': 'HOÀNG HÔN', 'STORM': 'BÃO', 'NIGHT': 'ĐÊM', 'DAY': 'NGÀY',
  'SWARM  /  ': 'BẦY TÊN LỬA  /  ', 'RAID COMPLETE': 'HOÀN THÀNH ĐỘT KÍCH', 'COURSE CLEAR': 'VƯỢT QUA ĐƯỜNG BAY',
  'CARGO SAFE': 'TÀU HÀNG AN TOÀN', 'ACES DOWN': 'ĐÃ HẠ CÁC ÁT CHỦ BÀI', 'No planes left': 'Không còn máy bay',
  'SECTOR': 'KHU VỰC', 'CLEAR': 'ĐÃ DỌN SẠCH', 'UPGRADE': 'NÂNG CẤP',
  'RAID': 'ĐỘT KÍCH', 'TIME TRIAL': 'THỬ THÁCH TỐC ĐỘ', 'ESCORT': 'HỘ TỐNG', 'BOUNTY': 'TRUY NÃ',
  'BREAK THE PATROL': 'ĐÁNH TAN TUẦN TRA', 'Clear all three patrol waves': 'Dọn sạch cả ba đợt tuần tra',
  'SILENCE THE FLAK': 'PHÁ Ổ PHÒNG KHÔNG', 'Knock out three gun batteries': 'Phá hủy ba ổ súng phòng không',
  'DREADJAW ENGINES': 'ĐỘNG CƠ DREADJAW', 'Destroy four airship engines': 'Phá hủy bốn động cơ khí hạm',
  'DREADJAW CORE': 'LÕI DREADJAW', 'Destroy the exposed reactor': 'Phá hủy lò phản ứng đang lộ ra',
  'Fly through the gold gates': 'Bay xuyên qua các cổng vàng', 'GATE CRASH': 'PHÁ CỔNG',
  'BANK & BURN': 'NGHIÊNG CÁNH TĂNG TỐC', 'Follow the gates over the islands': 'Theo các cổng bay qua quần đảo',
  'FINAL SPRINT': 'NƯỚC RÚT CUỐI', 'Boost through the last four gates': 'Tăng tốc xuyên qua bốn cổng cuối',
  'LIFT OFF': 'CẤT CÁNH', 'Defend the freighter from bombers': 'Bảo vệ tàu hàng trước oanh tạc cơ',
  'CROSSFIRE': 'HỎA LỰC CHÉO', 'Stop the pincer attack': 'Chặn đợt tấn công gọng kìm',
  'HOME STRETCH': 'VỀ ĐÍCH', 'Protect the cargo until docking': 'Bảo vệ hàng hóa đến khi cập bến',
  'RED FANG': 'NANH ĐỎ', 'Break the shield by shooting the escort': 'Phá khiên bằng cách bắn máy bay hộ tống',
  'IRON MAW': 'HÀM SẮT', 'Destroy both shield escorts': 'Phá hủy cả hai máy bay hộ tống có khiên',
  'VOLT VIPER': 'RẮN ĐIỆN', 'Watch for reserve escorts': 'Cẩn thận máy bay hộ tống dự bị',
  ' WIN': ' CHIẾN THẮNG', 'WIN  /  ': 'CHIẾN THẮNG  /  ',
  'G  /  RETURN TO HANGAR': 'G  /  VỀ CĂN CỨ',
  'Choose a mission': 'Chọn nhiệm vụ', 'Select an upgrade': 'Chọn nâng cấp', 'Difficulty': 'Độ khó',
  'Flight kit': 'Bộ trang bị bay', 'Flight sensitivity': 'Độ nhạy điều khiển bay', 'Next special weapon': 'Vũ khí đặc biệt tiếp theo',
  'Victory': 'Chiến thắng', 'No planes lost': 'Không mất máy bay nào', 'Finish in ': 'Hoàn thành trong ',
  'Dreadjaw is down. Brass Bay is clear.': 'Dreadjaw đã bị hạ. Brass Bay an toàn.',
  'All 12 gates cleared.': 'Đã vượt qua cả 12 cổng.', 'Freighter docked with ': 'Tàu hàng cập bến với ', '% hull.': '% giáp thân.',
  'All three squad leaders eliminated.': 'Đã tiêu diệt cả ba thủ lĩnh phi đội.',
  'MISSION FAILED': 'NHIỆM VỤ THẤT BẠI', 'KIT UNLOCKED  /  ': 'ĐÃ MỞ BỘ TRANG BỊ  /  ',
  ' NEW  /  ': ' MỚI  /  ', ' OF 36 STARS': ' TRÊN 36 SAO', 'NEW HIGH SCORE': 'KỶ LỤC ĐIỂM MỚI',
  'BEST  /  ': 'KỶ LỤC  /  ', 'Fight ': 'Đánh hạ ', ' planes in three waves, silence the flak and destroy Dreadjaw.': ' máy bay qua ba đợt, phá ổ phòng không và hạ Dreadjaw.',
  'Up next  /  ': 'Tiếp theo  /  ', 'NEXT  /  ': 'MỞ KHÓA TIẾP  /  ', ' AT ': ' CẦN ', 'WIN': 'THẮNG', 'FIGHT': 'CHIẾN ĐẤU',
  'PLANE': 'MÁY BAY', 'TOUCH TIPS': 'HƯỚNG DẪN CẢM ỨNG',
  'GUN': 'SÚNG', 'AMMO': 'ĐẠN', 'MECHANISM': 'CƠ CẤU', 'CARTRIDGE': 'HỘP ĐẠN',
  'BRASS BAY  /  FLIGHT ORDERS': 'BRASS BAY  /  LỆNH XUẤT KÍCH',
  'Sector clear': 'Đã dọn sạch khu vực',
  'PAR': 'MỤC TIÊU', 'COURSE': 'ĐƯỜNG BAY', 'CARGO': 'HÀNG HÓA', 'ACE': 'ÁT CHỦ BÀI',
  'ESCORTS': 'HỘ TỐNG', 'BOMBERS': 'OANH TẠC CƠ', 'GATES': 'CỔNG', 'WAVE': 'ĐỢT',
  'Perfect': 'Hoàn hảo', 'BULLSEYE   /   ': 'CHÍNH TÂM  /  ', 'GATE   /   ': 'CỔNG  /  ',
  'Rocket swarm': 'Bầy tên lửa', 'Tesla cannon': 'Pháo Tesla',
  'Flamethrower': 'Súng phun lửa', 'Magnetic harpoon': 'Móc kéo từ tính',
  'Unable to start SKYFIRE. Please check that WebGL is enabled. ': 'Không thể khởi chạy SKYFIRE. Hãy kiểm tra WebGL đã được bật chưa. ',
};
const sortedVietnameseCopy = Object.entries(vietnameseCopy).sort((a, b) => b[0].length - a[0].length);
const sourceText = new WeakMap<Text, string>();
const renderedText = new WeakMap<Text, string>();
const sourceAttrs = new WeakMap<Element, Map<string, string>>();
let domObserver: MutationObserver | undefined;

function localizeDomText(node: Text): void {
  if (!node.parentElement || node.parentElement.closest('script,style')) return;
  const previous = renderedText.get(node);
  if (sourceText.has(node) && node.data !== previous) sourceText.set(node, node.data);
  const source = sourceText.get(node) ?? node.data;
  sourceText.set(node, source);
  const translated = translateText(source, activeLocale);
  if (node.data !== translated) node.data = translated;
  renderedText.set(node, translated);
}

export function translateText(value: string, locale: Locale): string {
  if (locale === 'en') return value;
  return sortedVietnameseCopy.reduce((text, [enText, viText]) => {
    const escaped = enText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const leftBoundary = /^[A-Za-z0-9]/.test(enText) ? '(^|[^A-Za-z0-9])' : '()';
    const rightBoundary = /[A-Za-z0-9]$/.test(enText) ? '(?=$|[^A-Za-z0-9])' : '';
    const pattern = new RegExp(`${leftBoundary}(${escaped})${rightBoundary}`, 'g');
    return text.replace(pattern, (_match, prefix: string, _phrase: string) => `${prefix}${viText}`);
  }, value);
}

function localizeDom(root: ParentNode = document): void {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) localizeDomText(walker.currentNode as Text);
  root.querySelectorAll?.('[aria-label],[title]').forEach((element) => {
    const saved = sourceAttrs.get(element) ?? new Map<string, string>();
    for (const attr of ['aria-label','title']) {
      const value = element.getAttribute(attr);
      if (value === null) continue;
      if (!saved.has(attr) || value !== element.getAttribute(`data-i18n-${attr}`)) saved.set(attr, value);
      const source = saved.get(attr) ?? value;
      const translated = activeLocale === 'vi' ? vietnameseCopy[source] ?? source : source;
      element.setAttribute(attr, translated);
      element.setAttribute(`data-i18n-${attr}`, translated);
    }
    sourceAttrs.set(element, saved);
  });
  if (!domObserver && typeof MutationObserver !== 'undefined' && document.body) {
    domObserver = new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === 'characterData') localizeDomText(record.target as Text);
        for (const added of record.addedNodes) {
          if (added.nodeType === Node.TEXT_NODE) localizeDomText(added as Text);
          else if (added instanceof Element) localizeDom(added);
        }
      }
    });
    domObserver.observe(document.body, { childList: true, subtree: true, characterData: true });
  }
}

const viKeys = Object.keys(vi).sort();
const enKeys = Object.keys(en).sort();
assertInvariant(viKeys.join('|') === enKeys.join('|'), 'i18n', 'vi and en keys must match');

export function setLocale(locale: Locale): void {
  activeLocale = locale;
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale;
    localizeDom();
  }
}

export function getLocale(): Locale {
  return activeLocale;
}

export function t(key: TranslationKey, params: Record<string, string | number> = {}): string {
  const template = TRANSLATIONS[activeLocale][key] ?? TRANSLATIONS.en[key];
  return template.replace(/\{([\w]+)\}/g, (token, name: string) =>
    Object.hasOwn(params, name) ? String(params[name]) : token,
  );
}
