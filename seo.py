"""Search and discovery text: YouTube title, description and tags, reel captions and first comments."""

from catalog import load_config
from reel import CTA

TITLE_SUFFIXES = {
    "english": ["3D Nursery Rhymes & Kids Songs | {brand}", "Kids Songs | {brand}", "{brand}"],
    "hindi": ["Hindi Rhymes for Kids | बालगीत | {brand}", "Hindi Rhymes | {brand}", "{brand}"],
    "gujarati": ["Gujarati Rhymes for Kids | બાળગીત | {brand}", "Gujarati Balgeet | {brand}", "{brand}"],
    "marathi": ["Marathi Rhymes for Kids | बडबड गीते | {brand}", "Marathi Badbad Geete | {brand}", "{brand}"],
    "tamil": ["Tamil Rhymes for Kids | குழந்தைப் பாடல்கள் | {brand}", "Tamil Rhymes | {brand}", "{brand}"],
    "telugu": ["Telugu Rhymes for Kids | పిల్లల పాటలు | {brand}", "Telugu Rhymes | {brand}", "{brand}"],
    "malayalam": ["Malayalam Rhymes for Kids | കുട്ടിപ്പാട്ടുകൾ | {brand}", "Malayalam Rhymes | {brand}", "{brand}"],
    "bengali": ["Bangla Rhymes for Kids | বাংলা ছড়া | {brand}", "Bangla Rhymes | {brand}", "{brand}"],
    "punjabi": ["Punjabi Rhymes for Kids | ਬਾਲ ਗੀਤ | {brand}", "Punjabi Rhymes | {brand}", "{brand}"],
    "arabic": ["Arabic Kids Songs | أناشيد أطفال | {brand}", "أناشيد أطفال | {brand}", "{brand}"],
    "portuguese": ["Músicas Infantis em Português | {brand}", "Música Infantil | {brand}", "{brand}"],
    "spanish": ["Canciones Infantiles en Español | {brand}", "Canciones Infantiles | {brand}", "{brand}"]
}
DESCRIPTION = {
    "english": {
        "hook": "🎵 Sing, clap and learn with {title}! A bright, colourful 3D nursery rhyme from {brand}.",
        "lyrics": "📜 Lyrics",
        "parents": "👨‍👩‍👧 For parents: nursery rhymes and kids songs for toddlers, preschool and kindergarten. "
                   "Sing along together to practise new words, rhythm and listening.",
        "subscribe": "🔔 Subscribe to {brand} for a new rhyme every day",
    },
    "hindi": {
        "hook": "🎵 {title} — {brand} के साथ गाइए, ताली बजाइए और सीखिए! बच्चों के लिए रंगीन 3D बालगीत।",
        "lyrics": "📜 बोल (Lyrics)",
        "parents": "👨‍👩‍👧 माता-पिता के लिए: छोटे बच्चों और प्री-स्कूल के लिए हिंदी बालगीत (Hindi rhymes for kids)। "
                   "साथ गाने से नए शब्द, लय और ध्यान से सुनने का अभ्यास होता है।",
        "subscribe": "🔔 हर दिन नए बालगीत के लिए {brand} को Subscribe करें",
    },
    "gujarati": {
        "hook": "🎵 {title} — {brand} સાથે ગાઓ, તાળી પાડો અને શીખો! બાળકો માટે રંગીન 3D બાળગીત.",
        "lyrics": "📜 ગીતના શબ્દો (Lyrics)",
        "parents": "👨‍👩‍👧 માતા-પિતા માટે: નાનાં બાળકો માટે ગુજરાતી બાળગીત (Gujarati rhymes for kids). "
                   "સાથે ગાવાથી નવા શબ્દો અને લય શીખવાનો મહાવરો થાય છે.",
        "subscribe": "🔔 નવાં બાળગીતો માટે {brand} ને Subscribe કરો",
    },
    "marathi": {
        "hook": "🎵 {title} — {brand} सोबत गा, टाळ्या वाजवा आणि शिका! मुलांसाठी रंगीत 3D बडबड गीत.",
        "lyrics": "📜 गाण्याचे शब्द (Lyrics)",
        "parents": "👨‍👩‍👧 पालकांसाठी: लहान मुलांसाठी मराठी बडबड गीते (Marathi rhymes for kids). "
                   "सोबत गाण्याने नवे शब्द आणि लय यांचा सराव होतो.",
        "subscribe": "🔔 नव्या बडबड गीतांसाठी {brand} ला Subscribe करा",
    },
    "tamil": {
        "hook": "🎵 {title} — {brand} உடன் பாடுங்கள், கை தட்டுங்கள், கற்றுக்கொள்ளுங்கள்!",
        "lyrics": "📜 பாடல் வரிகள் (Lyrics)",
        "parents": "👨‍👩‍👧 பெற்றோருக்கு: சிறு குழந்தைகளுக்கான தமிழ்ப் பாடல்கள் (Tamil rhymes for kids).",
        "subscribe": "🔔 புதிய பாடல்களுக்கு {brand} ஐ Subscribe செய்யுங்கள்",
    },
    "telugu": {
        "hook": "🎵 {title} — {brand} తో పాడండి, చప్పట్లు కొట్టండి, నేర్చుకోండి!",
        "lyrics": "📜 పాట పదాలు (Lyrics)",
        "parents": "👨‍👩‍👧 తల్లిదండ్రులకు: చిన్న పిల్లల కోసం తెలుగు పాటలు (Telugu rhymes for kids).",
        "subscribe": "🔔 కొత్త పాటల కోసం {brand} ను Subscribe చేయండి",
    },
    "malayalam": {
        "hook": "🎵 {title} — {brand} നൊപ്പം പാടൂ, കൈ കൊട്ടൂ, പഠിക്കൂ!",
        "lyrics": "📜 വരികൾ (Lyrics)",
        "parents": "👨‍👩‍👧 രക്ഷിതാക്കൾക്ക്: കൊച്ചുകുട്ടികൾക്കുള്ള മലയാളം പാട്ടുകൾ (Malayalam rhymes for kids).",
        "subscribe": "🔔 പുതിയ പാട്ടുകൾക്കായി {brand} Subscribe ചെയ്യൂ",
    },
    "bengali": {
        "hook": "🎵 {title} — {brand} এর সাথে গাও, তালি দাও আর শেখো!",
        "lyrics": "📜 ছড়ার কথা (Lyrics)",
        "parents": "👨‍👩‍👧 অভিভাবকদের জন্য: ছোটদের বাংলা ছড়া (Bengali rhymes for kids).",
        "subscribe": "🔔 নতুন ছড়ার জন্য {brand} Subscribe করুন",
    },
    "punjabi": {
        "hook": "🎵 {title} — {brand} ਨਾਲ ਗਾਓ, ਤਾੜੀ ਮਾਰੋ ਤੇ ਸਿੱਖੋ!",
        "lyrics": "📜 ਗੀਤ ਦੇ ਬੋਲ (Lyrics)",
        "parents": "👨‍👩‍👧 ਮਾਪਿਆਂ ਲਈ: ਛੋਟੇ ਬੱਚਿਆਂ ਲਈ ਪੰਜਾਬੀ ਬਾਲ ਗੀਤ (Punjabi rhymes for kids).",
        "subscribe": "🔔 ਨਵੇਂ ਗੀਤਾਂ ਲਈ {brand} ਨੂੰ Subscribe ਕਰੋ",
    },
    "arabic": {
        "hook": "🎵 {title} — غنّوا وصفّقوا وتعلّموا مع {brand}!",
        "lyrics": "📜 كلمات الأنشودة (Lyrics)",
        "parents": "👨‍👩‍👧 للآباء والأمهات: أناشيد عربية للأطفال الصغار (Arabic songs for kids).",
        "subscribe": "🔔 اشتركوا في {brand} لأناشيد جديدة",
    },
    "portuguese": {
        "hook": "🎵 {title} — cante, bata palmas e aprenda com o {brand}!",
        "lyrics": "📜 Letra (Lyrics)",
        "parents": "👨‍👩‍👧 Para os pais: músicas infantis em português para os pequenos.",
        "subscribe": "🔔 Inscreva-se no {brand} para mais músicas",
    },
    "spanish": {
        "hook": "🎵 {title} — ¡canta, aplaude y aprende con {brand}!",
        "lyrics": "📜 Letra (Lyrics)",
        "parents": "👨‍👩‍👧 Para padres: canciones infantiles en español para los más pequeños.",
        "subscribe": "🔔 Suscríbete a {brand} para más canciones",
    }
}
DESCRIPTION_HASHTAGS = {
    "english": "#NurseryRhymes #KidsSongs #MeloPopKids",
    "hindi": "#HindiRhymes #बालगीत #MeloPopHindi",
    "gujarati": "#GujaratiRhymes #બાળગીત #MeloPopGujarati",
    "marathi": "#MarathiRhymes #बडबडगीते #MeloPopMarathi",
    "tamil": "#TamilRhymes #குழந்தைப்பாடல்கள் #MeloPopTamil",
    "telugu": "#TeluguRhymes #పిల్లలపాటలు #MeloPopTelugu",
    "malayalam": "#MalayalamRhymes #കുട്ടിപ്പാട്ടുകൾ #MeloPopMalayalam",
    "bengali": "#BanglaRhymes #বাংলাছড়া #MeloPopBengali",
    "punjabi": "#PunjabiRhymes #ਬਾਲਗੀਤ #MeloPopPunjabi",
    "arabic": "#أناشيد_أطفال #ArabicKidsSongs #MeloPopArabic",
    "portuguese": "#MusicaInfantil #CantigasDeRoda #MeloPopPortuguese",
    "spanish": "#CancionesInfantiles #RondasInfantiles #MeloPopSpanish"
}
TAGS = {
    "english": ["nursery rhymes", "kids songs", "rhymes for kids", "toddler songs", "baby songs",
                "preschool songs", "kindergarten songs", "children songs", "sing along", "3D nursery rhymes",
                "learning songs for kids", "MeloPop", "MeloPop Kids"],
    "hindi": ["hindi rhymes", "hindi rhymes for kids", "hindi balgeet", "हिंदी बालगीत", "बच्चों के गाने",
              "हिंदी कविता", "nursery rhymes in hindi", "kids songs hindi", "bal geet", "toddler songs",
              "3D hindi rhymes", "MeloPop", "MeloPop Hindi"],
    "gujarati": ["gujarati rhymes", "gujarati balgeet", "ગુજરાતી બાળગીત", "બાળગીત", "gujarati rhymes for kids",
                 "gujarati kids songs", "nursery rhymes in gujarati", "3D gujarati rhymes", "MeloPop",
                 "MeloPop Gujarati"],
    "marathi": ["marathi rhymes", "marathi badbad geete", "मराठी बडबड गीते", "बालगीत", "marathi balgeet",
                "marathi rhymes for kids", "marathi kids songs", "nursery rhymes in marathi", "3D marathi rhymes",
                "MeloPop", "MeloPop Marathi"],
    "tamil": ["tamil rhymes", "tamil rhymes for kids", "tamil kids songs", "குழந்தைப் பாடல்கள்", "chutti paadalgal", "MeloPop", "MeloPop Tamil"],
    "telugu": ["telugu rhymes", "telugu rhymes for kids", "telugu kids songs", "పిల్లల పాటలు", "bala geyalu", "MeloPop", "MeloPop Telugu"],
    "malayalam": ["malayalam rhymes", "malayalam rhymes for kids", "malayalam kids songs", "കുട്ടിപ്പാട്ടുകൾ", "nursery songs malayalam", "MeloPop", "MeloPop Malayalam"],
    "bengali": ["bangla rhymes", "bengali rhymes for kids", "bangla cartoon", "বাংলা ছড়া", "shishu chora", "MeloPop", "MeloPop Bengali"],
    "punjabi": ["punjabi rhymes", "punjabi rhymes for kids", "punjabi kids songs", "ਬਾਲ ਗੀਤ", "punjabi poem for kids", "MeloPop", "MeloPop Punjabi"],
    "arabic": ["arabic kids songs", "arabic nursery rhymes", "أناشيد أطفال", "أغاني أطفال", "arabic for kids", "MeloPop", "MeloPop Arabic"],
    "portuguese": ["música infantil", "musicas infantis", "cantigas de roda", "desenho infantil", "canções para bebê", "MeloPop", "MeloPop Portuguese"],
    "spanish": ["canciones infantiles", "rondas infantiles", "canciones para niños", "canciones para bebés", "videos infantiles", "MeloPop", "MeloPop Spanish"]
}
REEL = {
    "english": ("⭐ Can your little one sing along? {title}",
                "A bright 3D nursery rhyme from {brand}. Save it for your next sing-along "
                "and share it with another parent."),
    "hindi": ("⭐ क्या आपका बच्चा साथ गा सकता है? {title}",
              "{brand} का रंगीन 3D बालगीत। अगली बार साथ गाने के लिए Save करें "
              "और दूसरे माता-पिता के साथ Share करें।"),
    "gujarati": ("⭐ શું તમારું બાળક સાથે ગાઈ શકે છે? {title}",
                 "{brand} નું રંગીન 3D બાળગીત. ફરી સાથે ગાવા માટે Save કરો "
                 "અને બીજા માતા-પિતા સાથે Share કરો."),
    "marathi": ("⭐ तुमचं बाळ सोबत गाऊ शकतं का? {title}",
                "{brand} चं रंगीत 3D बडबड गीत. पुन्हा सोबत गाण्यासाठी Save करा "
                "आणि इतर पालकांसोबत Share करा."),
    "tamil": ("⭐ உங்கள் குழந்தை சேர்ந்து பாட முடியுமா? {title}",
        "{brand} வழங்கும் வண்ணமயமான 3D பாடல். மீண்டும் பாட Save செய்யுங்கள், Share செய்யுங்கள்."),
    "telugu": ("⭐ మీ చిన్నారి కలిసి పాడగలరా? {title}",
        "{brand} నుండి రంగుల 3D పాట. మళ్ళీ పాడటానికి Save చేయండి, Share చేయండి."),
    "malayalam": ("⭐ നിങ്ങളുടെ കുഞ്ഞിന് കൂടെ പാടാമോ? {title}",
        "{brand} ന്റെ വർണ്ണാഭമായ 3D പാട്ട്. വീണ്ടും പാടാൻ Save ചെയ്യൂ, Share ചെയ്യൂ."),
    "bengali": ("⭐ আপনার সোনামণি কি সাথে গাইতে পারে? {title}",
        "{brand} এর রঙিন 3D ছড়া. আবার গাইতে Save করুন, Share করুন."),
    "punjabi": ("⭐ ਕੀ ਤੁਹਾਡਾ ਬੱਚਾ ਨਾਲ ਗਾ ਸਕਦਾ ਹੈ? {title}",
        "{brand} ਦਾ ਰੰਗੀਨ 3D ਬਾਲ ਗੀਤ. ਦੁਬਾਰਾ ਗਾਉਣ ਲਈ Save ਕਰੋ, Share ਕਰੋ."),
    "arabic": ("⭐ هل يستطيع طفلكم الغناء معنا؟ {title}",
        "أنشودة ثلاثية الأبعاد من {brand}. احفظوها وشاركوها."),
    "portuguese": ("⭐ Seu pequeno consegue cantar junto? {title}",
        "Uma música infantil em 3D do {brand}. Salve e compartilhe."),
    "spanish": ("⭐ ¿Tu peque puede cantar con nosotros? {title}",
        "Una canción infantil en 3D de {brand}. Guárdala y compártela.")
}
REEL_HASHTAGS = {
    "english": "#NurseryRhymes #KidsSongs #RhymesForKids #ToddlerSongs #PreschoolLearning "
               "#SingAlong #KidsReels #3DAnimation #MeloPopKids",
    "hindi": "#HindiRhymes #बालगीत #HindiPoem #बच्चोंकेगाने #NurseryRhymes "
             "#KidsSongs #ToddlerLearning #KidsReels #MeloPopHindi",
    "gujarati": "#GujaratiRhymes #બાળગીત #GujaratiBalgeet #ગુજરાતી #NurseryRhymes "
                "#KidsSongs #ToddlerLearning #KidsReels #MeloPopGujarati",
    "marathi": "#MarathiRhymes #बडबडगीते #MarathiBalgeet #मराठी #NurseryRhymes "
               "#KidsSongs #ToddlerLearning #KidsReels #MeloPopMarathi",
    "tamil": "#TamilRhymes #குழந்தைப்பாடல்கள் #NurseryRhymes #KidsSongs #ToddlerLearning #PreschoolLearning #KidsReels #3DAnimation #MeloPopTamil",
    "telugu": "#TeluguRhymes #పిల్లలపాటలు #NurseryRhymes #KidsSongs #ToddlerLearning #PreschoolLearning #KidsReels #3DAnimation #MeloPopTelugu",
    "malayalam": "#MalayalamRhymes #കുട്ടിപ്പാട്ടുകൾ #NurseryRhymes #KidsSongs #ToddlerLearning #PreschoolLearning #KidsReels #3DAnimation #MeloPopMalayalam",
    "bengali": "#BanglaRhymes #বাংলাছড়া #NurseryRhymes #KidsSongs #ToddlerLearning #PreschoolLearning #KidsReels #3DAnimation #MeloPopBengali",
    "punjabi": "#PunjabiRhymes #ਬਾਲਗੀਤ #NurseryRhymes #KidsSongs #ToddlerLearning #PreschoolLearning #KidsReels #3DAnimation #MeloPopPunjabi",
    "arabic": "#أناشيد_أطفال #ArabicKidsSongs #NurseryRhymes #KidsSongs #ToddlerLearning #PreschoolLearning #KidsReels #3DAnimation #MeloPopArabic",
    "portuguese": "#MusicaInfantil #CantigasDeRoda #NurseryRhymes #KidsSongs #ToddlerLearning #PreschoolLearning #KidsReels #3DAnimation #MeloPopPortuguese",
    "spanish": "#CancionesInfantiles #RondasInfantiles #NurseryRhymes #KidsSongs #ToddlerLearning #PreschoolLearning #KidsReels #3DAnimation #MeloPopSpanish"
}
FIRST_COMMENT = {
    "english": "Which rhyme should Melo sing next? Tell us in the comments! 🎵",
    "hindi": "Melo अगली बार कौन सा बालगीत गाए? कमेंट में बताइए! 🎵",
    "gujarati": "Melo હવે કયું બાળગીત ગાય? કમેન્ટમાં જણાવો! 🎵",
    "marathi": "Melo पुढे कोणतं गाणं गाणार? कमेंटमध्ये सांगा! 🎵",
    "tamil": "Melo அடுத்து எந்தப் பாடலைப் பாட வேண்டும்? கமெண்டில் சொல்லுங்கள்! 🎵",
    "telugu": "Melo తరువాత ఏ పాట పాడాలి? కామెంట్‌లో చెప్పండి! 🎵",
    "malayalam": "Melo അടുത്തതായി ഏത് പാട്ട് പാടണം? കമന്റിൽ പറയൂ! 🎵",
    "bengali": "Melo এরপর কোন ছড়া গাইবে? কমেন্টে জানান! 🎵",
    "punjabi": "Melo ਅਗਲਾ ਕਿਹੜਾ ਗੀਤ ਗਾਵੇ? ਕਮੈਂਟ ਵਿੱਚ ਦੱਸੋ! 🎵",
    "arabic": "ما الأنشودة التالية التي تريدونها؟ أخبرونا في التعليقات! 🎵",
    "portuguese": "Qual música o Melo deve cantar agora? Conte nos comentários! 🎵",
    "spanish": "¿Qué canción quieres que cante Melo? ¡Cuéntanos en los comentarios! 🎵"
}


def ready(channel):
    return channel["channel_id"] != "PENDING"


def lyrics(rhyme, language):
    return "\n".join(" ".join(chunk if isinstance(chunk, str) else chunk[0] for chunk in line) for line in rhyme[language]["lines"])


def title(rhyme, language, brand):
    name = rhyme[language]["title"]
    for suffix in TITLE_SUFFIXES[language]:
        full = f"{name} | {suffix.format(brand=brand)}"
        if len(full) <= 100:
            return full
    return name[:100]


def tags(rhyme, language):
    """Unique tags, most specific first, within YouTube's 500 characters."""
    chosen, seen, used = [], set(), -1
    for tag in [*rhyme[language]["tags"], *TAGS[language]]:
        cost = len(tag) + 2 * (" " in tag) + 1
        if tag.casefold() not in seen and used + cost <= 500:
            chosen.append(tag)
            seen.add(tag.casefold())
            used += cost
    return chosen


def youtube(rhyme, language):
    config = load_config()
    cfg = config["languages"][language]
    text = DESCRIPTION[language]
    values = {"title": rhyme[language]["title"], "brand": cfg["brand"]}
    links = [f"🌏 {other['brand']}: https://www.youtube.com/{other['youtube']['handle']}"
             for name, other in config["languages"].items() if name != language and ready(other["youtube"])]
    links += [f"{name}: {url}" for name, url in config["links"].items()]
    parts = [text["hook"].format(**values), f"{text['lyrics']}:\n{lyrics(rhyme, language)}", text["parents"]]
    if ready(cfg["youtube"]):
        parts.append(f"{text['subscribe'].format(**values)}:\n"
                     f"https://www.youtube.com/{cfg['youtube']['handle']}?sub_confirmation=1")
    return {
        "title": title(rhyme, language, cfg["brand"]),
        "description": "\n\n".join([*parts, "\n".join(links), DESCRIPTION_HASHTAGS[language]]),
        "tags": tags(rhyme, language),
    }


def reel_caption(rhyme, language):
    cfg = load_config()["languages"][language]
    hook, copy = REEL[language]
    values = {"title": rhyme[language]["title"], "brand": cfg["brand"]}
    more = [f"{CTA[language]}: youtube.com/{cfg['youtube']['handle']}"] if ready(cfg["youtube"]) else []
    return "\n\n".join([hook.format(**values), copy.format(**values), *more, REEL_HASHTAGS[language]])
