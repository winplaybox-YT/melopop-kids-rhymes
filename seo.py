"""Search and discovery text: YouTube title, description and tags, reel captions and first comments."""

from catalog import load_config
from reel import CTA

TITLE_SUFFIXES = {
    "english": ["3D Nursery Rhymes & Kids Songs | {brand}", "Kids Songs | {brand}", "{brand}"],
    "hindi": ["Hindi Rhymes for Kids | बालगीत | {brand}", "Hindi Rhymes | {brand}", "{brand}"],
}
DESCRIPTION = {
    "english": {
        "hook": "🎵 Sing, clap and learn with {title}! A bright, colourful 3D nursery rhyme from {brand}.",
        "lyrics": "📜 Lyrics",
        "parents": "👨‍👩‍👧 For parents: nursery rhymes and kids songs for toddlers, preschool and kindergarten. "
                   "Sing along together to practise new words, rhythm and listening.",
        "subscribe": "🔔 Subscribe to {brand} for a new rhyme every day",
        "sister": "🌏 Rhymes in Hindi",
    },
    "hindi": {
        "hook": "🎵 {title} — {brand} के साथ गाइए, ताली बजाइए और सीखिए! बच्चों के लिए रंगीन 3D बालगीत।",
        "lyrics": "📜 बोल (Lyrics)",
        "parents": "👨‍👩‍👧 माता-पिता के लिए: छोटे बच्चों और प्री-स्कूल के लिए हिंदी बालगीत (Hindi rhymes for kids)। "
                   "साथ गाने से नए शब्द, लय और ध्यान से सुनने का अभ्यास होता है।",
        "subscribe": "🔔 हर दिन नए बालगीत के लिए {brand} को Subscribe करें",
        "sister": "🌏 English rhymes",
    },
}
DESCRIPTION_HASHTAGS = {
    "english": "#NurseryRhymes #KidsSongs #MeloPopKids",
    "hindi": "#HindiRhymes #बालगीत #MeloPopHindi",
}
TAGS = {
    "english": ["nursery rhymes", "kids songs", "rhymes for kids", "toddler songs", "baby songs",
                "preschool songs", "kindergarten songs", "children songs", "sing along", "3D nursery rhymes",
                "learning songs for kids", "MeloPop", "MeloPop Kids"],
    "hindi": ["hindi rhymes", "hindi rhymes for kids", "hindi balgeet", "हिंदी बालगीत", "बच्चों के गाने",
              "हिंदी कविता", "nursery rhymes in hindi", "kids songs hindi", "bal geet", "toddler songs",
              "3D hindi rhymes", "MeloPop", "MeloPop Hindi"],
}
REEL = {
    "english": ("⭐ Can your little one sing along? {title}",
                "A bright 3D nursery rhyme from {brand}. Save it for your next sing-along "
                "and share it with another parent."),
    "hindi": ("⭐ क्या आपका बच्चा साथ गा सकता है? {title}",
              "{brand} का रंगीन 3D बालगीत। अगली बार साथ गाने के लिए Save करें "
              "और दूसरे माता-पिता के साथ Share करें।"),
}
REEL_HASHTAGS = {
    "english": "#NurseryRhymes #KidsSongs #RhymesForKids #ToddlerSongs #PreschoolLearning "
               "#SingAlong #KidsReels #3DAnimation #MeloPopKids",
    "hindi": "#HindiRhymes #बालगीत #HindiPoem #बच्चोंकेगाने #NurseryRhymes "
             "#KidsSongs #ToddlerLearning #KidsReels #MeloPopHindi",
}
FIRST_COMMENT = {
    "english": "Which rhyme should Melo sing next? Tell us in the comments! 🎵",
    "hindi": "Melo अगली बार कौन सा बालगीत गाए? कमेंट में बताइए! 🎵",
}


def lyrics(rhyme, language):
    return "\n".join(" ".join(chunk[0] for chunk in line) for line in rhyme[language]["lines"])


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
    sister = next(c for name, c in config["languages"].items() if name != language)
    text = DESCRIPTION[language]
    values = {"title": rhyme[language]["title"], "brand": cfg["brand"]}
    links = [f"{text['sister']}: https://www.youtube.com/{sister['youtube']['handle']}"]
    links += [f"{name}: {url}" for name, url in config["links"].items()]
    return {
        "title": title(rhyme, language, cfg["brand"]),
        "description": "\n\n".join([
            text["hook"].format(**values),
            f"{text['lyrics']}:\n{lyrics(rhyme, language)}",
            text["parents"],
            f"{text['subscribe'].format(**values)}:\n"
            f"https://www.youtube.com/{cfg['youtube']['handle']}?sub_confirmation=1",
            "\n".join(links),
            DESCRIPTION_HASHTAGS[language],
        ]),
        "tags": tags(rhyme, language),
    }


def reel_caption(rhyme, language):
    cfg = load_config()["languages"][language]
    hook, copy = REEL[language]
    values = {"title": rhyme[language]["title"], "brand": cfg["brand"]}
    return "\n\n".join([hook.format(**values), copy.format(**values),
                        f"{CTA[language]}: youtube.com/{cfg['youtube']['handle']}", REEL_HASHTAGS[language]])
