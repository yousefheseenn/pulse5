/* كتالوج الألعاب — كل لعبة هنا ليها ترخيص مكتوب من المصدر الأصلي بيسمح بإعادة توزيع الملف التنفيذي */
const SYSTEMS = {
  web:  { name: 'OPEN WORLD', core: 'web',    label: 'عالم مفتوح',               color: '#ff3df2' },
  nes:  { name: 'NES',        core: 'nes',    label: 'نينتندو إنترتينمنت سيستم', color: '#e60012' },
  snes: { name: 'SNES',       core: 'snes',   label: 'سوبر نينتندو',              color: '#8b5cf6' },
  gen:  { name: 'MEGA DRIVE', core: 'segaMD', label: 'سيجا ميجا درايف',           color: '#1f6feb' },
  gba:  { name: 'GBA',        core: 'gba',    label: 'جيم بوي أدفانس',            color: '#7c3aed' }
};

const GAMES = [
  { id: 'neonbay', title: 'Neon Bay', ar: 'خليج النيون', sys: 'web',
    rom: '', genre: 'عالم مفتوح / سواقة', year: 2026, players: 'لاعب واحد',
    by: 'Darshan Chabbi (DarshanC27)', lic: 'MIT', licUrl: 'https://github.com/DarshanC27/neon-bay/blob/main/LICENSE',
    basis: 'المطوّر نشر اللعبة كاملة (HTML + JS + Three.js) على GitHub تحت ترخيص MIT، و الترخيص بيسمح بالاستخدام و التعديل و التوزيع. إحنا شايلين نسخة في المجلد neon/ مع ملف الترخيص و الكريدت زي ما الترخيص بيطلب.',
    src: 'https://github.com/DarshanC27/neon-bay',
    g1: '#ff3df2', g2: '#0a0524', glyph: '🌴' },

  { id: 'nova', title: 'Nova the Squirrel', ar: 'نوفا السنجاب', sys: 'nes',
    rom: 'nova.nes', genre: 'منصات ومغامرة', year: 2021, players: 'لاعب واحد',
    by: 'NovaSquirrel', lic: 'GPL-3.0', licUrl: 'https://www.gnu.org/licenses/gpl-3.0.html',
    basis: 'المطوّر نشر اللعبة و الكود المصدري تحت GPL-3.0، و الترخيص بيسمح بنسخ و توزيع الملف التنفيذي مع توفير الكود.',
    src: 'https://github.com/NovaSquirrel/NovaTheSquirrel',
    g1: '#1c7a4a', g2: '#0b3a25', glyph: '🐿️' },

  { id: 'tankbattle', title: 'Tank Battle', ar: 'معركة الدبابات', sys: 'gen',
    rom: 'tank-battle.bin', genre: 'أكشن', year: 2026, players: 'لاعب واحد',
    by: 'Luis Montes (monteslu)', lic: 'MIT', licUrl: 'https://github.com/monteslu/retro-homebrew-games/blob/main/LICENSE',
    basis: 'الريبو مرخّص MIT: بيسمح بالاستخدام و النسخ و التوزيع مع إرفاق نص الترخيص و حقوق النشر.',
    src: 'https://github.com/monteslu/retro-homebrew-games',
    g1: '#4b5563', g2: '#111827', glyph: '🛡️' },

  { id: 'breakout', title: 'Breakout', ar: 'بريك أوت', sys: 'gen',
    rom: 'breakout.bin', genre: 'أركيد', year: 2026, players: 'لاعب واحد',
    by: 'Luis Montes (monteslu)', lic: 'MIT', licUrl: 'https://github.com/monteslu/retro-homebrew-games/blob/main/LICENSE',
    basis: 'الريبو مرخّص MIT: بيسمح بالاستخدام و النسخ و التوزيع مع إرفاق نص الترخيص و حقوق النشر.',
    src: 'https://github.com/monteslu/retro-homebrew-games',
    g1: '#0ea5e9', g2: '#0c2340', glyph: '🧱' },

  { id: 'snake', title: 'Snake Arena', ar: 'الثعبان', sys: 'gen',
    rom: 'snake.bin', genre: 'أركيد', year: 2026, players: 'لاعب واحد',
    by: 'Luis Montes (monteslu)', lic: 'MIT', licUrl: 'https://github.com/monteslu/retro-homebrew-games/blob/main/LICENSE',
    basis: 'الريبو مرخّص MIT: بيسمح بالاستخدام و النسخ و التوزيع مع إرفاق نص الترخيص و حقوق النشر.',
    src: 'https://github.com/monteslu/retro-homebrew-games',
    g1: '#65a30d', g2: '#1a2e05', glyph: '🐍' },

  { id: 'spaceshooter', title: 'Space Shooter', ar: 'مطلق النار الفضائي', sys: 'gen',
    rom: 'space-shooter.bin', genre: 'شوتم أب', year: 2026, players: 'لاعب واحد',
    by: 'Luis Montes (monteslu)', lic: 'MIT', licUrl: 'https://github.com/monteslu/retro-homebrew-games/blob/main/LICENSE',
    basis: 'الريبو مرخّص MIT: بيسمح بالاستخدام و النسخ و التوزيع مع إرفاق نص الترخيص و حقوق النشر.',
    src: 'https://github.com/monteslu/retro-homebrew-games',
    g1: '#6d28d9', g2: '#1e1b4b', glyph: '🚀' },

  { id: 'pong', title: 'Pong', ar: 'بونج', sys: 'gen',
    rom: 'pong.bin', genre: 'أركيد', year: 2026, players: 'لاعب واحد',
    by: 'Luis Montes (monteslu)', lic: 'MIT', licUrl: 'https://github.com/monteslu/retro-homebrew-games/blob/main/LICENSE',
    basis: 'الريبو مرخّص MIT: بيسمح بالاستخدام و النسخ و التوزيع مع إرفاق نص الترخيص و حقوق النشر.',
    src: 'https://github.com/monteslu/retro-homebrew-games',
    g1: '#0f766e', g2: '#062a26', glyph: '🏓' },

  { id: 'battle4tris', title: 'Battle 4Tris', ar: 'معركة التتريس', sys: 'gen',
    rom: 'battle-4tris.bin', genre: 'ألغاز', year: 2026, players: 'لاعب واحد',
    by: 'Luis Montes (monteslu)', lic: 'MIT', licUrl: 'https://github.com/monteslu/retro-homebrew-games/blob/main/LICENSE',
    basis: 'الريبو مرخّص MIT: بيسمح بالاستخدام و النسخ و التوزيع مع إرفاق نص الترخيص و حقوق النشر.',
    src: 'https://github.com/monteslu/retro-homebrew-games',
    g1: '#b91c1c', g2: '#1f2937', glyph: '🧩' }
];
