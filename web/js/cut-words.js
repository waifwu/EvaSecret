// What Extra's Cut Content (cut.js) shows, with its words in English, Spanish and Japanese: the scenes that never play, the movies, the
// kinds of picture and of sound, and what else is left over. The files themselves are listed by tools/cut_content.mjs in data/cut.json.
// No browser APIs, so that tool can read it too.
const KYOYA = ["Kyoya's route", 'Ruta de Kyoya', 'キョウヤ編'], HITOMI = ["Hitomi's route", 'Ruta de Hitomi', 'ヒトミ編'], BASIC = ['Basic route', 'Ruta básica', '基本ルート'];
const chapter = (route, n) => [`${route[0]}, chapter ${n}.`, `${route[1]}, capítulo ${n}.`, `${route[2]}　第${n}章。`], join = (a, b) => a.map((t, i) => t + (i < 2 ? ' ' : '') + b[i]);
const lost = [`${KYOYA[0]}, a chapter that was cut.`, `${KYOYA[1]}, un capítulo eliminado.`, `${KYOYA[2]}　削除された章。`];
const search = [1, 2, 3, 4, 5, 6].map(n => join(chapter(BASIC, 7), [`Part ${n} of 6 of a search for Rei that is on no map.`, `Parte ${n} de 6 de una búsqueda de Rei que no está en ningún mapa.`, `マップに出ないレイ捜索イベント（${n}／6）。`]));

// The scenes, in the order of the story: the script's label, or for the lost end of a scene the place `from` which it plays, the number of
// its chapter in CHAPTER_DATA (and its route, which that table lacks for the cut chapter), how many lines it has, its name and a note.
export const SCENES = [
  { label: 'STS_37', chapter: 37, route: 1, lines: 13, name: ['The SEELE council', 'El consejo de SEELE', 'ゼーレの会議'], note: join(lost, ['It opens with this scene.', 'Empieza con esta escena.', 'この場面で始まります。']) },
  { label: 'SCS16_1', chapter: 37, route: 1, lines: 43, name: ['Kaworu in the moonlight', 'Kaworu a la luz de la luna', '月夜のカヲル'], note: join(lost, ['Kyoya waits for Suruga and meets Kaworu.', 'Kyoya espera a Suruga y conoce a Kaworu.', '駿河を待つキョウヤがカヲルと出会います。']) },
  { label: 'SCS16_2', chapter: 37, route: 1, lines: 33, name: ['Misato on the Fifth', 'Misato habla del Quinto', 'ミサトとフィフス'], note: join(lost, ["In Misato's office, about the new pilot and SEELE.", 'En la oficina de Misato, sobre el nuevo piloto y SEELE.', 'ミサトの執務室で新しいパイロットとゼーレについて話します。']) },
  { label: 'SCS16_3', chapter: 37, route: 1, lines: 49, name: ['Kaworu, the Fifth', 'Kaworu, el Quinto', 'フィフス、渚カヲル'], note: join(lost, ['Kyoya meets Kaworu again, then hears about Suruga.', 'Kyoya vuelve a ver a Kaworu y recibe noticias de Suruga.', 'カヲルとの再会、そして駿河の知らせ。']) },
  { label: 'SCS16_4', chapter: 37, route: 1, lines: 28, name: ['Facing Gendo', 'Cara a cara con Gendo', 'ゲンドウとの対峙'], note: join(lost, ['Kyoya asks Gendo about the Fifth Child.', 'Kyoya le pregunta a Gendo por el Quinto Elegido.', 'フィフスチルドレンについてゲンドウを問いただします。']) },
  { label: 'STS_38', chapter: 37, route: 1, lines: 9, name: ['The second SEELE council', 'El segundo consejo de SEELE', 'ゼーレの会議、再び'], note: join(lost, ['Nothing in the script starts this scene.', 'Nada en el guion inicia esta escena.', 'スクリプトのどこからも呼ばれません。']) },
  { label: 'SCS15_2', chapter: 27, lines: 76, name: ['Kaworu, Gendo and Shinji', 'Kaworu, Gendo y Shinji', 'カヲル、ゲンドウ、シンジ'], note: join(chapter(KYOYA, 13), ['The story ends one scene too early to reach it.', 'La historia termina una escena antes de llegar a ella.', '一つ前の場面で物語が終わるため、再生されません。']) },
  { label: 'DMH04_21', from: 0x175f06, chapter: 30, lines: 2, name: ["Hitomi's empty lab", 'El laboratorio vacío de Hitomi', '無人のヒトミの研究室'], note: join(chapter(HITOMI, 4), ['The scene returns to the map before this part.', 'La escena vuelve al mapa antes de esta parte.', 'この部分の前でマップに戻ります。']) },
  { label: 'SBH07_1', from: 0x14593d, chapter: 33, lines: 31, name: ['Asuka tells Kyoya off', 'Asuka regaña a Kyoya', 'アスカの文句'], note: join(chapter(HITOMI, 7), ['The scene returns to the map before this part.', 'La escena vuelve al mapa antes de esta parte.', 'この部分の前でマップに戻ります。']) },
  { label: 'DMH08_31', from: 0x17f2d0, chapter: 34, lines: 12, name: ["Misato on Ritsuko's absence", 'Misato y la ausencia de Ritsuko', 'リツコの不在とミサト'], note: join(chapter(HITOMI, 8), ['The scene returns to the map before this part.', 'La escena vuelve al mapa antes de esta parte.', 'この部分の前でマップに戻ります。']) },
  { label: 'DMM02_41', chapter: 2, lines: 7, name: ['Hikari at school', 'Hikari en la escuela', '学校のヒカリ'], note: join(chapter(BASIC, 2), ['On no map.', 'No está en ningún mapa.', 'マップに出ません。']) },
  { label: 'DMM03_42', chapter: 3, lines: 6, name: ['Checking in at Cage 3', 'Control en la Jaula 3', '第3ケイジの確認'], note: join(chapter(BASIC, 3), ['On no map.', 'No está en ningún mapa.', 'マップに出ません。']) },
  ...[['DMM08_21', 2, ["Searching for Rei: her room", 'En busca de Rei: su cuarto', 'レイを探して：レイの部屋']], ['DMM08_22', 5, ['Searching for Rei: Maya', 'En busca de Rei: Maya', 'レイを探して：マヤ']], ['DMM08_23', 14, ['Searching for Rei: Kaji', 'En busca de Rei: Kaji', 'レイを探して：加持']],
    ['DMM08_24', 7, ['Searching for Rei: Misato', 'En busca de Rei: Misato', 'レイを探して：ミサト']], ['DMM08_25', 2, ['Searching for Rei: the lockers', 'En busca de Rei: el vestuario', 'レイを探して：ロッカールーム']], ['DMM08_25', 2, ['Searching for Rei: Cage 7', 'En busca de Rei: la Jaula 7', 'レイを探して：第7ケイジ'], 0x155ced]].map(([label, lines, name, from], i) => ({ label, from, chapter: 7, lines, name, note: search[i] })),
  { label: 'SCM16_6', chapter: 15, lines: 1, name: ['A deleted scene', 'Una escena borrada', '削除されたシーン'], note: join(BASIC.map((r, i) => r + (i < 2 ? '.' : '。')), ['One line is left, saying that the scene was deleted.', 'Queda una sola línea, que dice que la escena se borró.', '削除されたことを告げる一行だけが残っています。']) },
];

// The movies: file, seconds, what they show.
export const MOVIES = [
  ['STS121', 58, ["Ayanami Rei's room", 'El cuarto de Ayanami Rei', '綾波レイの部屋']], ['4GOUKI', 39, ['Unit-04 against Unit-01', 'La Unidad 04 contra la Unidad 01', '四号機対初号機']], ['00', 65, ['Recap: Attack', 'Resumen: Ataque', 'あらすじ：来襲']], ['01', 47, ['Recap: Sortie', 'Resumen: Salida', 'あらすじ：出撃']],
  ['01A', 59, ['Recap: Unit-00 falls silent', 'Resumen: La Unidad 00 enmudece', 'あらすじ：零号機沈黙']], ['01B', 52, ['Recap: Rejection', 'Resumen: Rechazo', 'あらすじ：拒絶']], ['03', 38, ['Recap: Unit-01 and Shinji', 'Resumen: La Unidad 01 y Shinji', 'あらすじ：初号機とシンジ']], ['05', 50, ['Recap: Asuka and the Angel in the sky', 'Resumen: Asuka y el Ángel del cielo', 'あらすじ：アスカと空の使徒']],
  ['06', 52, ['Recap: Unit-00 and Unit-01', 'Resumen: Las Unidades 00 y 01', 'あらすじ：零号機と初号機']], ['06A', 61, ['Recap: Unit-00 and Unit-01, another end', 'Resumen: Las Unidades 00 y 01, otro final', 'あらすじ：零号機と初号機（別の結末）']], ['07A', 47, ['Recap: Salvage of a soul', 'Resumen: El rescate de un alma', 'あらすじ：魂のサルベージ']], ['08', 23, ['Recap: Sync ratio 0', 'Resumen: Sincronización 0', 'あらすじ：シンクロ率ゼロ']],
  ['09', 59, ['Recap: Born of Adam', 'Resumen: Nacidos de Adán', 'あらすじ：アダムより生まれしもの']], ['10', 47, ["Recap: Shinji at Asuka's bed", 'Resumen: Shinji junto a la cama de Asuka', 'あらすじ：アスカの病室のシンジ']], ['11', 34, ['Recap: The attack on NERV', 'Resumen: El ataque a NERV', 'あらすじ：ネルフ襲撃']], ['STS00', 121, ['Long recap: Units 00 and 02 fall silent', 'Resumen largo: Las Unidades 00 y 02 enmudecen', '長いあらすじ：零号機、弐号機沈黙']],
  ['STS01', 85, ['Long recap: Tokyo-3 damaged', 'Resumen largo: Daños en Tokio-3', '長いあらすじ：第3新東京市の被害']], ['E17_00', 9, ['Toji at the First Junior High', 'Toji en la Primera Secundaria', '第壱中学校のトウジ']], ['E17_01', 9, ['Unit-03 leaves the First Branch', 'La Unidad 03 deja la Primera Rama', '第一支部を発つ参号機']], ['E18_00', 25, ['Unit-03 in the air over Japan', 'La Unidad 03 en vuelo sobre Japón', '日本上空の参号機']],
  ['BM0302', 5, ['Unit-01 on an observation screen', 'La Unidad 01 en un monitor', '観測モニターの初号機']], ['INS001', 8, ["The principal's office", 'La oficina del director', '校長室']], ['INS002', 11, ['Toji plays basketball', 'Toji juega baloncesto', 'バスケットボールをするトウジ']], ['INS003', 16, ['The test of Unit-03 at Matsushiro', 'La prueba de la Unidad 03 en Matsushiro', '松代の参号機起動試験']],
  ['INS004', 9, ['Unit-01 in the dark', 'La Unidad 01 en la oscuridad', '闇の中の初号機']], ['INS009', 10, ['An explosion at NERV', 'Una explosión en NERV', 'ネルフの爆発']], ['INS011', 3, ['The MAGI under attack', 'Las MAGI bajo ataque', '攻撃を受けるMAGI']], ['INS012', 11, ['The JSSDF attacks', 'El ataque de la JSSDF', '戦略自衛隊の攻撃']],
  ['INS014', 11, ['Unit-02 against the JSSDF', 'La Unidad 02 contra la JSSDF', '弐号機対戦略自衛隊']], ['INS019', 3, ['Unit-02 and Kaworu', 'La Unidad 02 y Kaworu', '弐号機とカヲル']], ['INS020', 1, ['Emergency signs', 'Señales de emergencia', '非常事態の表示']], ['INS021', 9, ['The Earth on the command screens', 'La Tierra en las pantallas de mando', '発令所モニターの地球']],
];

// The pictures by kind, each with what the names of its files start with; a file belongs to the first that fits.
export const PICTURES = [
  [/^(EV|E17)/, ['Event pictures', 'Ilustraciones', 'イベントCG']], [/^SEV/, ['Album thumbnails', 'Miniaturas de la galería', 'アルバムの縮小画像']], [/^(SBK|SC_K|S_END)/, ['Chapter titles', 'Títulos de capítulo', '章タイトル']], [/^(BG_|TST_BG)/, ['Backgrounds', 'Fondos', '背景']],
  [/^(PR\d|INS_P)/, ['Stills from the TV series', 'Fotogramas de la serie', 'テレビ版の場面']], [/^(CH0|ANMTEST)/, ['Characters', 'Personajes', '立ち絵']], [/^T?FC/, ['Portraits', 'Retratos', '顔グラフィック']], [/^TP/, ['Times and places', 'Horas y lugares', '時間と場所の表示']], [/^TAG_/, ['Place signs', 'Letreros de lugares', '場所の表示']],
  [/^(MAP|INF|PA_B)/, ['A dropped map', 'Un mapa descartado', '没マップ']], [/^(PA_C|CS_|CR|CT)/, ['Dropped charts and gauges', 'Diagramas e indicadores descartados', '没チャートとゲージ']], [/^(ALT_|WIN_MAIL|TEL_|ICM_)/, ['Mail, phone and intercom', 'Correo, teléfono e intercomunicador', 'メール・電話・インターホン']],
  [/^(SAVE|TITLE_DM|RSLT)/, ['Older screens', 'Pantallas antiguas', '旧画面']], [/^(TMENU|EXPLA|W_ETC|W_SAVE|NUM)/, ['From Princess Maker 4', 'De Princess Maker 4', '「プリンセスメーカー4」の残り']], [/./, ['Effects and tests', 'Efectos y pruebas', 'エフェクトとテスト']],
];

// The sounds by kind: which list of cut.json, what their names start with, and a note.
const unheard = ['No line of the script plays these.', 'Ninguna línea del guion los usa.', 'スクリプトのどの行でも使われていません。'];
export const SOUNDS = [
  ['music', /./, ['Music', 'Música', '音楽'], ['Tracks the game never plays.', 'Pistas que el juego nunca usa.', 'ゲーム中で流れない曲です。']], ['effects', /./, ['Sound effects', 'Efectos de sonido', '効果音'], ['Effects no scene plays.', 'Efectos que ninguna escena usa.', 'どの場面でも使われない効果音です。']],
  ['voices', /^pr/, ['Voices: prologue and openings', 'Voces: prólogo y aperturas', 'ボイス：プロローグと章の冒頭'], unheard], ['voices', /^ot/, ['Voices: tutorial', 'Voces: tutorial', 'ボイス：チュートリアル'], unheard],
  ['voices', /^ma/, ['Voices: main story', 'Voces: historia principal', 'ボイス：メインストーリー'], unheard], ['voices', /^ms/, ['Voices: basic route', 'Voces: ruta básica', 'ボイス：基本ルート'], unheard], ['voices', /^m[bd]/, ['Voices: basic route, side scenes', 'Voces: ruta básica, escenas secundarias', 'ボイス：基本ルート、サブイベント'], unheard],
  ['voices', /^s[sm]/, ["Voices: Kyoya's route", 'Voces: ruta de Kyoya', 'ボイス：キョウヤ編'], unheard], ['voices', /^s[bd]/, ["Voices: Kyoya's route, side scenes", 'Voces: ruta de Kyoya, escenas secundarias', 'ボイス：キョウヤ編、サブイベント'], unheard],
  ['voices', /^hs/, ["Voices: Hitomi's route", 'Voces: ruta de Hitomi', 'ボイス：ヒトミ編'], unheard], ['voices', /^hma/, ['Voices: the set hma', 'Voces: la serie hma', 'ボイス：hmaシリーズ'], ["None of this set is used. By its name it belongs to Hitomi's route.", 'Nada de esta serie se usa. Por su nombre, es de la ruta de Hitomi.', 'すべて未使用です。名前からするとヒトミ編のものです。']], ['voices', /^hb/, ["Voices: Hitomi's route, side scenes", 'Voces: ruta de Hitomi, escenas secundarias', 'ボイス：ヒトミ編、サブイベント'], unheard],
];

// What is left of the rest, which can only be told. A paragraph each.
export const NOTES = [
  ['21 scenes have a name in the story tables but were never written, among them SCS15_3 to SCS15_6, which would have gone on after "Kaworu, Gendo and Shinji".', '21 escenas tienen nombre en las tablas de la historia, pero no se escribieron. Entre ellas, SCS15_3 a SCS15_6, que habrían seguido a "Kaworu, Gendo y Shinji".', '21のシーンには名前だけがあり、中身がありません。「カヲル、ゲンドウ、シンジ」に続くはずのSCS15_3からSCS15_6もその一部です。'],
  ["The developers' menu starts any chapter and has tests for the pictures, movies and sounds.", 'El menú de los desarrolladores inicia cualquier capítulo y tiene pruebas de imágenes, videos y sonidos.', '開発者用メニューからは、どの章でも始められ、画像、ムービー、音のテストもできます。'],
  ['It also opens hidden choices that set an ending or a route in five scenes.', 'También abre opciones ocultas que fijan un final o una ruta en cinco escenas.', 'また、五つのシーンでエンディングやルートを決める隠し選択肢が現れます。'],
  ['A test script hides a joke from Wizardry: "Whisper... Chant... Pray... Invoke!"', 'Un guion de prueba esconde una broma de Wizardry: "Susurrar... Cantar... Rezar... ¡Invocar!"', 'テスト用スクリプトには「ウィザードリィ」のネタ「ささやき、詠唱、祈り、念じろ！！」があります。'],
];

export const WORDS = {
  tabs: [['Scenes', 'Escenas', 'シーン'], ['Pictures', 'Imágenes', '画像'], ['Movies', 'Videos', 'ムービー'], ['Sounds', 'Sonidos', 'サウンド'], ['Notes', 'Notas', 'メモ']],
  lines: [n => (n === 1 ? '1 line.' : `${n} lines.`), n => (n === 1 ? '1 línea.' : `${n} líneas.`), n => `全${n}行。`],
  pictures: [n => (n === 1 ? '1 picture.' : `${n} pictures.`), n => (n === 1 ? '1 imagen.' : `${n} imágenes.`), n => `全${n}枚。`],
  clips: [n => (n === 1 ? '1 sound.' : `${n} sounds.`), n => (n === 1 ? '1 sonido.' : `${n} sonidos.`), n => `全${n}個。`],
  movie: [(f, t) => `${f}.SFD, ${t}`, (f, t) => `${f}.SFD, ${t}`, (f, t) => `${f}.SFD　${t}`],
  sound: ['Select it to hear it, and again to stop.', 'Selecciónalo para oírlo y otra vez para detenerlo.', '選ぶと再生し、もう一度選ぶと止まります。'],
};
export const say = (words, tongue) => words[{ en: 0, es: 1, ja: 2 }[tongue] ?? 0];
