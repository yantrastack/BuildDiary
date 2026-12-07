import data from "./te.json";

/** Telugu for the House plan page. te.json covers the drawing data (rooms, doors, windows, notes); UI is the page's own labels. */
const UI: Record<string, string> = {
  "House plan": "ఇంటి ప్లాన్", "Floors": "అంతస్తులు",
  "Ground floor: stilt parking": "కింది అంతస్తు: స్టిల్ట్ పార్కింగ్", "First floor: 2BHK (ours)": "మొదటి అంతస్తు: 2BHK (మనది)",
  "First floor: 1BHK (rent)": "మొదటి అంతస్తు: 1BHK (అద్దెకు)", "Terrace": "డాబా",
  "Ground floor": "కింది అంతస్తు", "2BHK (ours)": "2BHK (మనది)", "1BHK (rent)": "1BHK (అద్దెకు)",
  "Doors & windows": "తలుపులు & కిటికీలు", "Drawing (PDF)": "డ్రాయింగ్ (PDF)",
  "Plot": "స్థలం", "Slab / floor": "స్లాబ్ / అంతస్తు", "Built-up total": "మొత్తం కట్టడం", "Openings": "తలుపులు, కిటికీలు",
  "stilt + first + headroom": "స్టిల్ట్ + మొదటి అంతస్తు + హెడ్‌రూమ్", "doors": "తలుపులు", "windows": "కిటికీలు", "vents": "వెంటిలేటర్లు",
  "Facing": "దిక్కు", "Size not on drawing": "కొలత డ్రాయింగ్‌లో లేదు",
  "Mark": "గుర్తు", "Where": "ఎక్కడ", "Size (W × H)": "కొలత (వెడల్పు × ఎత్తు)", "Count": "ఎన్ని", "Material": "మెటీరియల్",
  "The drawing doesn't give door and window sizes. These are standard sizes for these rooms. Confirm them with the architect before ordering frames.":
    "డ్రాయింగ్‌లో తలుపు, కిటికీ కొలతలు లేవు. ఇవి ఈ గదులకు సాధారణ కొలతలు. ఫ్రేములు ఆర్డర్ చేసే ముందు ఆర్కిటెక్ట్‌తో ఖరారు చేసుకోండి.",
  "Ask the architect": "ఆర్కిటెక్ట్‌ను అడగాల్సినవి", "Assumptions": "మేము అనుకున్నవి", "Materials & cost estimate": "సామగ్రి & ఖర్చు అంచనా",
};

export const HOUSE_TE: Record<string, string> = { ...data, ...UI };

/** Telugu when the person reads Telugu and a translation exists, else the English. */
export const houseT = (locale: string) => (s: string) => (locale === "te" && HOUSE_TE[s]) || s;
