// Her gün 5 İngilizce kelime: Türkçe anlamı, türü ve örnek cümlesiyle.
const WORDS = [
  ["resilient", "a", "dayanıklı", "Kids are tougher than we think."],
  ["abandon", "v", "terk etmek", "They abandoned the car in the snow."],
  ["thrive", "v", "gelişmek, serpilmek", "Plants thrive in warm weather."],
  ["reluctant", "a", "isteksiz", "She was reluctant to leave."],
  ["negotiate", "v", "pazarlık etmek", "We negotiated a better price."],
  ["obvious", "a", "belli, açık", "The answer seems obvious now."],
  ["accomplish", "v", "başarmak", "We accomplished a lot today."],
  ["curious", "a", "meraklı", "Cats are curious animals."],
  ["delay", "n", "gecikme", "The flight had a long delay."],
  ["genuine", "a", "gerçek, samimi", "He showed genuine interest."],
  ["approach", "v", "yaklaşmak", "Winter is approaching fast."],
  ["brief", "a", "kısa", "She gave a brief speech."],
  ["consider", "v", "göz önüne almak", "Consider all the options."],
  ["essential", "a", "temel, gerekli", "Water is essential for life."],
  ["grateful", "a", "minnettar", "I'm grateful for your help."],
  ["hesitate", "v", "tereddüt etmek", "Don't hesitate to call me."],
  ["improve", "v", "geliştirmek", "I want to improve my English."],
  ["journey", "n", "yolculuk", "The journey took six hours."],
  ["knowledge", "n", "bilgi", "Knowledge is power."],
  ["likely", "a", "muhtemel", "It's likely to rain later."],
  ["maintain", "v", "sürdürmek, korumak", "Maintain a steady speed."],
  ["neighbor", "n", "komşu", "Our neighbor has a big dog."],
  ["opportunity", "n", "fırsat", "This is a great opportunity."],
  ["purpose", "n", "amaç", "What is the purpose of this?"],
  ["quality", "n", "kalite", "They sell high-quality shoes."],
  ["realize", "v", "fark etmek, anlamak", "I didn't realize it was late."],
  ["suggest", "v", "önermek", "I suggest we leave early."],
  ["tough", "a", "zor, çetin", "It was a tough decision."],
  ["urgent", "a", "acil", "This message is urgent."],
  ["valuable", "a", "değerli", "Your time is valuable."],
  ["wander", "v", "dolaşmak, gezinmek", "We wandered around the town."],
  ["achieve", "v", "ulaşmak, başarmak", "She achieved her goal."],
  ["borrow", "v", "ödünç almak", "Can I borrow your pen?"],
  ["cautious", "a", "temkinli", "Be cautious on icy roads."],
  ["decline", "v", "reddetmek; azalmak", "He declined the offer."],
  ["eager", "a", "hevesli, istekli", "The kids are eager to start."],
  ["familiar", "a", "tanıdık", "Your face looks familiar."],
  ["gather", "v", "toplamak, toplanmak", "We gathered around the fire."],
  ["habit", "n", "alışkanlık", "Reading is a good habit."],
  ["ignore", "v", "görmezden gelmek", "Just ignore the noise."],
  ["justify", "v", "haklı çıkarmak", "Can you justify the cost?"],
  ["keen", "a", "istekli, meraklı", "He is keen on football."],
  ["launch", "v", "başlatmak", "They launched a new app."],
  ["mention", "v", "bahsetmek", "She mentioned your name."],
  ["notice", "v", "fark etmek", "Did you notice the new sign?"],
  ["obtain", "v", "elde etmek", "You must obtain a visa."],
  ["persuade", "v", "ikna etmek", "I persuaded him to come."],
  ["quarrel", "n", "tartışma, kavga", "They had a quarrel about money."],
  ["rely", "v", "güvenmek, dayanmak", "You can rely on me."],
  ["struggle", "v", "mücadele etmek", "He struggled to stay awake."],
  ["tidy", "a", "düzenli, derli toplu", "Keep your room tidy."],
  ["unique", "a", "eşsiz, benzersiz", "Every person is unique."],
  ["vague", "a", "belirsiz, muğlak", "His answer was vague."],
  ["worth", "a", "değer, değmek", "The film is worth watching."],
  ["afford", "v", "(parası) yetmek", "I can't afford a new car."],
  ["benefit", "n", "fayda", "Exercise has many benefits."],
  ["challenge", "n", "zorluk", "A new language is a challenge."],
  ["deserve", "v", "hak etmek", "You deserve a break."],
  ["efficient", "a", "verimli", "This heater is very efficient."],
  ["frequent", "a", "sık", "He makes frequent trips."],
  ["guilty", "a", "suçlu", "I feel guilty about it."],
  ["humble", "a", "alçakgönüllü", "She stayed humble after winning."],
  ["inevitable", "a", "kaçınılmaz", "Change is inevitable."],
  ["jealous", "a", "kıskanç", "He was jealous of his brother."],
  ["lack", "n", "eksiklik", "Lack of sleep makes me tired."],
  ["mature", "a", "olgun", "She is mature for her age."],
  ["narrow", "a", "dar", "The street is too narrow."],
  ["offend", "v", "gücendirmek", "I didn't mean to offend you."],
  ["patient", "a", "sabırlı", "Be patient, it takes time."],
  ["rare", "a", "nadir, seyrek", "Snow is rare here."],
  ["reveal", "v", "ortaya çıkarmak", "He revealed the secret."],
  ["scared", "a", "korkmuş", "The child was scared of the dark."],
  ["temporary", "a", "geçici", "This is only a temporary job."],
  ["upset", "a", "üzgün", "She was upset about the news."],
  ["vivid", "a", "canlı, parlak", "I have vivid memories of it."],
  ["wealthy", "a", "zengin, varlıklı", "He comes from a wealthy family."],
  ["yield", "v", "sonuç vermek", "The study yielded good results."],
  ["ambitious", "a", "hırslı, iddialı", "She is ambitious and hardworking."],
  ["blame", "v", "suçlamak", "Don't blame yourself."],
  ["cancel", "v", "iptal etmek", "They canceled the meeting."],
  ["deny", "v", "inkâr etmek", "He denied taking the money."],
  ["encourage", "v", "cesaretlendirmek", "My parents encouraged me."],
  ["fragile", "a", "kırılgan", "Be careful, it's fragile."],
  ["generous", "a", "cömert", "Thanks for the generous gift."],
  ["honest", "a", "dürüst", "Please be honest with me."],
  ["increase", "v", "artmak, artırmak", "Prices increased last year."],
  ["judge", "v", "yargılamak", "Don't judge a book by its cover."],
  ["loyal", "a", "sadık", "Dogs are loyal animals."],
  ["mess", "n", "dağınıklık", "Sorry about the mess."],
  ["nervous", "a", "gergin, sinirli", "I get nervous before exams."],
  ["overcome", "v", "üstesinden gelmek", "She overcame her fear."],
  ["proud", "a", "gururlu", "I'm proud of you."],
  ["recover", "v", "iyileşmek", "He recovered quickly."],
  ["satisfied", "a", "memnun", "Are you satisfied with it?"],
  ["threat", "n", "tehdit", "Pollution is a threat to nature."],
  ["attempt", "n", "deneme, girişim", "It was his first attempt."],
  ["bother", "v", "rahatsız etmek", "Sorry to bother you."],
  ["confident", "a", "kendinden emin", "She feels confident today."],
  ["distract", "v", "dikkat dağıtmak", "Music distracts me."],
  ["exhausted", "a", "bitkin, çok yorgun", "I'm exhausted after work."],
];
const SETS = Math.floor(WORDS.length / 5), KIND = { n: "isim", v: "fiil", a: "sıfat" };

const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, args, o = {}) => Button({ action, args }, pill(label, ground, { height: 40, padding: { horizontal: 16 }, background: ink, ...o })),
    quiet: (label, action, args, o = {}) => Button({ action, args }, pill(label, ink, { height: 32, padding: { horizontal: 12 }, border: { color: { color: ink, opacity: 0.2 }, width: 1 }, ...o })),
    round: (icon, label, action, args, o = {}) => Button({ action, args }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o })),
    tile: (name, o = {}) => Icon(name, { font: 20, color: accent, width: 36, height: 36, background: well, cornerRadius: 12, ...o }),
    hero: (label, value, font = 34, o = {}) => VStack({ align: "leading", spacing: 2 }, t(label, 15, "regular", { color: gray }), t(value, font, "bold", { contentTransition: "numericText", accentable: true, ...o })),
    pair: (title, line, font = 15, o = {}) => VStack({ align: "leading", spacing: font > 13 ? 6 : 4, maxWidth: "infinity", frameAlign: "leading" }, t(title, font, "semibold", o), line ? t(line, font, "regular", { color: gray, ...o }) : null),
    chip: (value, font = 15, o = {}) => t(value, font, "bold", { color: ground, background: accent, cornerRadius: 10, height: 36, padding: { horizontal: 8 }, ...o }),
    box: (o, ...kids) => VStack({ align: "leading", spacing: 6, padding: 12, background: well, cornerRadius: 16, ...o }, kids),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };

const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });

const P = (light, dark) => ({ light, dark });
const { t, second, main, quiet, box, root, accent, gray, ink } = system({ ground: P("#121214", "#121214"), well: P("#232326", "#232326"), ink: P("#FFFFFF", "#FFFFFF"), gray: P("#FFFFFFB3", "#FFFFFFB3"), accent: P("#F4CE23", "#F4CE23"), muted: P("#FFFFFF8C", "#FFFFFF8C") });
const HERO = 108, LEFT = { maxWidth: "infinity", frameAlign: "leading" }, WIDE = { maxWidth: "infinity" }, LOW = { horizontal: -4, bottom: -4 };

const setOf = day => { const s = ((day % SETS) + SETS) % SETS; return WORDS.slice(s * 5, s * 5 + 5); };
const view = ctx => {
  const d = dayOf(ctx.now, ctx.timeZone), words = setOf(d), pos = ctx.state.day === d ? ctx.state.pos : 0;
  const marks = (ctx.state.log || {})[d] || [0, 0, 0, 0, 0];
  return { d, words, pos, w: words[pos], marks, done: marks.filter(Boolean).length };
};
const fit = (s, width, sizes) => sizes.find(z => s.length * 0.6 * z <= width * 0.97) ?? sizes[sizes.length - 1];

// parts shared by all families
const word = (w, size, o = {}) => t(w[0], size, "bold", { color: accent, accentable: true, ...LEFT, ...o });
const tick = (v, i) => Button({ action: "learn", args: { i } },
  Icon(v.marks[i] ? "check-circle" : "circle", { font: 20, ...(v.marks[i] ? { style: "fill" } : {}), color: v.marks[i] ? accent : gray, width: 32, height: 32, label: (v.marks[i] ? "Öğrenildi, " : "Öğrenilmedi, ") + v.words[i][0] }));
const dots = v => Dots({ data: v.marks.map(m => (m ? 1 : 0)), columns: 5, gap: 0.6, color: accent, empty: { color: ink, opacity: 0.2 }, today: v.pos, width: 62, height: 10, label: v.done + " / 5 öğrenildi" });
const hero = (v, width, sizes) => VStack({ align: "leading", spacing: 4, height: HERO, ...LEFT, frameAlign: "topLeading" },
  word(v.w, fit(v.w[0], width, sizes), { height: 41 }),
  t(KIND[v.w[1]] + " · " + v.w[2], 17, "semibold", { lineLimit: 1, ...LEFT }),
  second(v.w[3], 15, { lineLimit: 2, ...LEFT, padding: { top: 2 } }));
const list = (v, rh) => List({ id: "words", spacing: 0 },
  Header({ height: 32 }, t(v.done ? "Bugün " + v.done + " kelime öğrenildi" : "Bugünün 5 kelimesi", 17, "semibold", { lineLimit: 1, minScale: 0.8, ...LEFT, padding: { bottom: 10 } })),
  v.words.map((x, i) => HStack({ spacing: 8, height: rh, maxWidth: "infinity" },
    Button({ action: "show", args: { i }, maxWidth: "infinity" }, HStack({ spacing: 8, height: rh, ...LEFT, label: (i === v.pos ? "Seçili, " : "Göster, ") + x[0] },
      t(x[0], 15, "semibold", { color: i === v.pos ? accent : ink, fixedSize: true }),
      second(x[2], 15, { ...LEFT }))),
    tick(v, i))));
const yesterday = v => box({ spacing: 4, ...LEFT, margin: { horizontal: -4 }, padding: { horizontal: 16, vertical: 12 } },
  t("Tekrar: dünün kelimeleri", 15, "semibold", { padding: { bottom: 4 } }),
  setOf(v.d - 1).map(x => HStack({ spacing: 8, ...LEFT }, t(x[0], 13, "semibold", { width: 96, frameAlign: "leading" }), second(x[2], 13, LEFT), second(KIND[x[1]], 13, { fixedSize: true }))));

widget = {
  layout: 2,
  initialState: { day: null, pos: 0, log: {} },
  refreshMinutes: 720,
  timeline(ctx) { return midnights(ctx.now); },
  actions: {
    next(ctx) { const v = view(ctx); ctx.state.day = v.d; ctx.state.pos = (v.pos + 1) % 5; },
    show(ctx, args) { const v = view(ctx); ctx.state.day = v.d; ctx.state.pos = args.i; },
    learn(ctx, args) {
      const v = view(ctx), log = { ...(ctx.state.log || {}) }, m = [...v.marks];
      m[args.i] = m[args.i] ? 0 : 1; log[v.d] = m;
      for (const k of Object.keys(log)) if (+k < v.d - 40) delete log[k];
      ctx.state.log = log; ctx.state.day = v.d; ctx.state.pos = v.pos;
    },
  },
  leftOut: { small: ["learn", "show"], medium: ["show"], large: ["next"], extraLarge: ["next"] },
  render(ctx) {
    const v = view(ctx), f = ctx.family, W = ctx.width - 40, col = { ...root, align: "leading", spacing: 0 };
    if (f === "small") return VStack(col,
      second("İngilizce · " + (v.pos + 1) + "/5", 15),
      word(v.w, fit(v.w[0], W, [20, 17]), { padding: { top: 2 } }),
      t(v.w[2], 15, "regular", { lineLimit: 2, ...LEFT, padding: { top: 6 } }),
      Spacer({ minLength: 4 }),
      VStack({ margin: LOW }, quiet("Sonraki", "next", undefined, { icon: "arrow-right", ...WIDE })));
    if (f === "medium") return VStack(col,
      HStack({ spacing: 8 }, word(v.w, fit(v.w[0], W - 40, [28, 20]), { height: 34 }), VStack({ margin: { top: -4, trailing: -4 } }, tick(v, v.pos))),
      t(KIND[v.w[1]] + " · " + v.w[2], 15, "semibold", { lineLimit: 1, ...LEFT, padding: { top: 2 } }),
      second(v.w[3], 13, { ...LEFT, padding: { top: 8 } }),
      Spacer({ minLength: 8 }),
      HStack({ spacing: 8, margin: { trailing: -4, bottom: -4 } }, dots(v), second((v.pos + 1) + "/5", 15, LEFT), quiet("Sonraki", "next", undefined, { icon: "arrow-right" })));
    if (f === "extraWide") return HStack({ ...root, spacing: 32, align: "top" },
      VStack({ align: "leading", spacing: 0, ...FULL }, hero(v, (ctx.width - 72) / 2, [34, 28, 20]), Spacer({ minLength: 12 }), dots(v), Spacer({ minLength: 12 }),
        VStack({ margin: LOW }, main("Sonraki kelime", "next", undefined, { icon: "arrow-right", ...WIDE }))),
      VStack({ align: "leading", spacing: 0, ...FULL }, list(v, Math.floor((ctx.height - 40 - 32) / 5))));
    const xl = f === "extraLarge", top = HERO + 16, extra = xl ? 160 : 0;
    const rh = Math.max(32, Math.min(56, Math.floor((ctx.height - 40 - top - extra - 32) / 5)));
    return VStack(col, hero(v, W, [34, 28, 20]), Spacer({ minLength: 16, maxHeight: 16 }),
      xl ? yesterday(v) : null, xl ? Spacer({ minLength: 16, maxHeight: 16 }) : null,
      list(v, rh));
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const v = view(ctx); return Gauge({ value: v.done, min: 0, max: 5, valueLabel: v.done + "/5", label: "Kelime", style: "circularCapacity" }); },
    rectangular: ctx => { const v = view(ctx); return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
      Text(v.w[0], { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 }),
      Text(v.w[2], { font: 15, lineLimit: 1, minScale: 0.6 }),
      Text("İngilizce · " + (v.pos + 1) + "/5", { font: 15, color: "secondary", lineLimit: 1 })); },
    inline: ctx => { const v = view(ctx); return Text(v.w[0] + ": " + v.w[2], { lineLimit: 1 }); },
  },
};
