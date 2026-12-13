const prefixes: Record<string, [string, string]> = {
  en: ["New product from {store}", "New collection from {store}"],
  ar: ["منتج جديد من {store}", "مجموعة جديدة من {store}"],
  bn: ["{store} থেকে নতুন পণ্য", "{store} থেকে নতুন সংগ্রহ"],
  de: ["Neues Produkt von {store}", "Neue Kollektion von {store}"],
  es: ["Nuevo producto de {store}", "Nueva colección de {store}"],
  fr: ["Nouveau produit de {store}", "Nouvelle collection de {store}"],
  gu: ["{store} તરફથી નવું ઉત્પાદન", "{store} તરફથી નવું કલેક્શન"],
  hi: ["{store} का नया उत्पाद", "{store} का नया कलेक्शन"],
  id: ["Produk baru dari {store}", "Koleksi baru dari {store}"],
  ja: ["{store}の新商品", "{store}の新コレクション"],
  kn: ["{store} ನಿಂದ ಹೊಸ ಉತ್ಪನ್ನ", "{store} ನಿಂದ ಹೊಸ ಸಂಗ್ರಹ"],
  ko: ["{store}의 신상품", "{store}의 새 컬렉션"],
  ml: ["{store}-ൽ നിന്ന് പുതിയ ഉൽപ്പന്നം", "{store}-ൽ നിന്ന് പുതിയ ശേഖരം"],
  mr: ["{store} चे नवीन उत्पादन", "{store} चे नवीन कलेक्शन"],
  pt: ["Novo produto de {store}", "Nova coleção de {store}"],
  ru: ["Новый товар от {store}", "Новая коллекция от {store}"],
  ta: ["{store} வழங்கும் புதிய தயாரிப்பு", "{store} வழங்கும் புதிய தொகுப்பு"],
  te: ["{store} నుండి కొత్త ఉత్పత్తి", "{store} నుండి కొత్త కలెక్షన్"],
  ur: ["{store} کی نئی پروڈکٹ", "{store} کا نیا کلیکشن"],
  zh: ["{store}上新商品", "{store}发布新系列"],
};
export function customerLaunchCopy(
  language: string | undefined,
  launch: { kind: string; title: string; store: { name: string } },
) {
  const templates = prefixes[language ?? "en"] ?? prefixes.en!;
  const title = templates[launch.kind === "COLLECTION" ? 1 : 0].replace(
    "{store}",
    launch.store.name,
  );
  return { title, body: launch.title, pushBody: launch.title };
}
