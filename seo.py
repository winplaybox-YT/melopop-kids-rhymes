"""Search and discovery text: YouTube title, description and tags, reel captions and first comments."""

from catalog import load_config
from reel import CTA

TITLE_SUFFIXES = {
    "english": ["3D Nursery Rhymes & Kids Songs | {brand}", "Kids Songs | {brand}", "{brand}"],
    "hindi": ["Hindi Rhymes for Kids | बालगीत | {brand}", "Hindi Rhymes | {brand}", "{brand}"],
    "gujarati": ["Gujarati Rhymes for Kids | બાળગીત | {brand}", "Gujarati Balgeet | {brand}", "{brand}"],
    "marathi": ["Marathi Rhymes for Kids | बडबड गीते | {brand}", "Marathi Badbad Geete | {brand}", "{brand}"],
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
}
DESCRIPTION_HASHTAGS = {
    "english": "#NurseryRhymes #KidsSongs #MeloPopKids",
    "hindi": "#HindiRhymes #बालगीत #MeloPopHindi",
    "gujarati": "#GujaratiRhymes #બાળગીત #MeloPopGujarati",
    "marathi": "#MarathiRhymes #बडबडगीते #MeloPopMarathi",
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
}
FIRST_COMMENT = {
    "english": "Which rhyme should Melo sing next? Tell us in the comments! 🎵",
    "hindi": "Melo अगली बार कौन सा बालगीत गाए? कमेंट में बताइए! 🎵",
    "gujarati": "Melo હવે કયું બાળગીત ગાય? કમેન્ટમાં જણાવો! 🎵",
    "marathi": "Melo पुढे कोणतं गाणं गाणार? कमेंटमध्ये सांगा! 🎵",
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
