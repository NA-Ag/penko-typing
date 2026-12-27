import { toKeystrokes } from './constants.ts';
import type { LanguageConfig, WordObject } from './types.ts';

// Short readings double as a source of everyday vocabulary for the word drills.
export const readings = {
  ENGLISH:'The sun is up. I see a small boat.|We saw 3 birds on the ice!|Bring a warm coat and a blue scarf.|Where is my cup of tea?|A little fox runs across the snow.|The night sky is full of stars.',
  SPANISH:'Sale el sol. El mar es azul.|Veo 3 barcos en el puerto.|La nieve cubre el camino.|¿Vamos a la playa?|El zorro duerme bajo la luna.|Tengo una taza de leche.',
  FRENCH:'Le soleil se lève. La mer est bleue.|Je vois 3 petits bateaux.|La neige tombe sur la ville.|Tu veux du thé ?|Le renard joue dans le jardin.|La lune brille dans le ciel.',
  GERMAN:'Die Sonne scheint. Das Meer ist blau.|Ich sehe 3 kleine Boote.|Der Schnee liegt auf dem Weg.|Wo ist mein warmer Mantel?|Ein Fuchs läuft durch den Wald.|Die Sterne leuchten in der Nacht.',
  ITALIAN:'Il sole splende. Il mare è blu.|Vedo 3 barche nel porto.|La neve copre la strada.|Vuoi una tazza di tè?|Una volpe corre nel bosco.|La luna brilla nel cielo.',
  PORTUGUESE:'O sol nasceu. O mar é azul.|Vejo 3 barcos no porto.|A neve cobre a estrada.|Eu gosto de chá quente.|Uma raposa corre pela floresta.|A lua brilha no céu.',
  TURKISH:'Güneş doğdu. Deniz mavi.|Limanda 3 küçük tekne var.|Kar yolu kapladı.|Bir bardak çay içiyorum.|Tilki ormanda koşuyor.|Ay gece parlıyor.',
  RUSSIAN:'солнце встало и море блестит|в порту три лодки|на землю падает снег|я люблю горячий чай|лиса бежит по лесу|ночью на небе видны звезды',
  UKRAINIAN:'сонце сходить над морем|у порту три човни|на землю падає сніг|я люблю гарячий чай|лисиця біжить через ліс|вночі на небі видно зорі',
  ARABIC:'تشرق الشمس فوق البحر|في الميناء ثلاثة قوارب|الثلج يغطي الطريق|الشاي ساخن|يركض الثعلب في الغابة|تلمع النجوم في السماء',
  HEBREW:'השמש זורחת מעל הים|יש שלוש סירות בנמל|שלג מכסה את הדרך|אני אוהב תה חם|שועל רץ ביער|הכוכבים מאירים בלילה',
  KOREAN:'아침에 해가 떠요|바다에 배가 세 척 있어요|하얀 눈이 내려요|따뜻한 차를 마셔요|여우가 숲에서 달려요|밤하늘에 별이 빛나요',
  JAPANESE_KANA:'あさひがのぼる|うみにふねがみえる|ゆきがふる|あたたかいおちゃをのむ|きつねがもりをはしる|そらにほしがひかる',
  CHINESE_BOPOMOFO:'ㄊㄞˋ ㄧㄤˊ ㄕㄥ ㄑㄧˇ ㄌㄜ˙|ㄏㄞˇ ㄕㄤˋ ㄧㄡˇ ㄔㄨㄢˊ|ㄒㄧㄚˋ ㄒㄩㄝˇ ㄌㄜ˙|ㄨㄛˇ ㄒㄧˇ ㄏㄨㄢ ㄏㄜ ㄔㄚˊ|ㄏㄨˊ ㄌㄧˊ ㄗㄞˋ ㄆㄠˇ|ㄊㄧㄢ ㄕㄤˋ ㄧㄡˇ ㄒㄧㄥ ㄒㄧㄥ',
};

export function passage(lang:LanguageConfig, source:string) {
  const allowed = new Set([' ', ...lang.mappings.flatMap(m=>[m.char,m.shiftChar])]);
  const text = source.normalize('NFC').trim().replace(/\s+/gu,' ');
  const keys = toKeystrokes(lang.id,text);
  const unsupported = [...new Set([...keys].filter(c=>!allowed.has(c)))];
  const words:WordObject[] = [];
  let display = '', strokes = '';
  function flush() {
    if (strokes) words.push({display,text:strokes,id:String(words.length),typed:'',isCompleted:false});
    display = strokes = '';
  }
  for (const token of text.match(/\S+ */gu) ?? []) {
    if (strokes.length + toKeystrokes(lang.id,token).length>18) flush();
    for (const c of token) {
      const next = toKeystrokes(lang.id,c);
      if (strokes.length + next.length>18) flush();
      display += c;
      strokes += next;
    }
  }
  flush();
  return {words,unsupported};
}
