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
  // Materials & cost
  "Materials & cost": "సామగ్రి & ఖర్చు", "Steel (TMT)": "స్టీల్ (TMT)", "Sand": "ఇసుక", "Red bricks": "ఎర్ర ఇటుకలు", "tons": "టన్నులు",
  "Materials, approx (labour not included)": "సామగ్రి, సుమారుగా (కూలీ కలపలేదు)", "built-up": "కట్టడం",
  "Marble lines are options, not in the total.": "మార్బుల్ లైన్లు ఆప్షన్లు మాత్రమే, మొత్తంలో కలపలేదు.",
  "New quote request": "కొత్త కొటేషన్", "Categories": "విభాగాలు", "Option": "ఆప్షన్", "Brands": "కంపెనీలు",
  "Rough thumb-rule estimate (±10–15%) to plan the budget and ask quotes. The structural engineer's BOQ decides the final steel and concrete. Change rates in the Excel: every amount there is a formula.":
    "బడ్జెట్ ప్లాన్ చేయడానికి, కొటేషన్లు అడగడానికి సుమారు లెక్క (±10–15%). చివరి స్టీల్, కాంక్రీట్ స్ట్రక్చరల్ ఇంజనీర్ BOQ ప్రకారం. రేట్లు Excel లో మార్చండి: అక్కడ ప్రతి మొత్తం ఫార్ములా.",
  // Quote request
  "Quote request": "కొటేషన్ ఫారం", "Print form": "ప్రింట్",
  "Take this to a builder or shop. For each line they write the brand and rate. Print it, or fill it here on the phone while you talk. Saving adds it to Quotes next to our estimate.":
    "దీన్ని బిల్డర్ లేదా షాపు దగ్గరికి తీసుకెళ్లండి. ప్రతి లైన్‌కు వాళ్లు కంపెనీ, రేటు రాయాలి. ప్రింట్ తీయండి, లేదా మాట్లాడుతూ ఫోన్‌లోనే నింపండి. సేవ్ చేస్తే మా అంచనా పక్కన కొటేషన్లలో కనిపిస్తుంది.",
  "Stilt + first floor (2BHK + 1BHK)": "స్టిల్ట్ + మొదటి అంతస్తు (2BHK + 1BHK)", "plot": "స్థలం", "facing": "దిక్కు",
  "Builder / shop": "బిల్డర్ / షాపు", "Phone": "ఫోన్", "Date": "తేదీ", "Quote type": "కొటేషన్ రకం",
  "Material + labour": "సామగ్రి + కూలీ", "Material only / rates": "సామగ్రి మాత్రమే / రేట్లు",
  "Qty": "పరిమాణం", "e.g.": "ఉదా.", "Brand": "కంపెనీ", "Rate": "రేటు",
  "Total quoted (₹, if they give one)": "మొత్తం కొటేషన్ (₹, వాళ్లు ఇస్తే)",
  "Left empty: rate × qty is added up. Our estimate": "ఖాళీగా ఉంటే: రేటు × పరిమాణం కలుపుతాం. మా అంచనా",
  "Notes (labour rate/sft, payment terms, delivery…)": "నోట్స్ (కూలీ రేటు/sft, చెల్లింపు నిబంధనలు, డెలివరీ…)",
  "Save quote": "కొటేషన్ సేవ్ చేయండి", "Saving…": "సేవ్ అవుతోంది…",
  "Only family can save quotes. You can still print this form.": "కొటేషన్లు కుటుంబ సభ్యులు మాత్రమే సేవ్ చేయగలరు. ఈ ఫారం ప్రింట్ తీయవచ్చు.",
};

export const HOUSE_TE: Record<string, string> = { ...data, ...UI };

/** t: Telugu when the person reads Telugu and a translation exists, else English.
 *  both: Telugu with the English after it (masons and builders know many English site words). */
export function houseText(locale: string) {
  const t = (s: string) => (locale === "te" && HOUSE_TE[s]) || s;
  const both = (s: string, block = false) => t(s) === s ? s : <>{t(s)}<span className={block ? "en blk" : "en"}>{block ? s : `(${s})`}</span></>;
  return { t, both };
}
